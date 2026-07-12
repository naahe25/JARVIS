// ── TradingView live-quote relay (CDP :9222 → jarvis.market.quote) ───────────
// Reads the REAL price of the chart the operator is looking at in TradingView
// Desktop and publishes it onto the bus so JARVIS-MARKET scans use true levels
// (not the daemon's seeded per-symbol model). This is the "producer" side of the
// daemon's `jarvis.market.quote` hook.
//
// It connects DIRECTLY to Chrome DevTools Protocol on localhost:9222 (the same
// port the tradingview-mcp-jackson server uses), independent of Claude Code, so
// it runs unattended under start.mjs. Requires TradingView Desktop launched with
// --remote-debugging-port=9222 (see tradingview-mcp-jackson/launch-tv-cdp.ps1).
//
// DORMANT-SAFE: if CDP isn't up (TradingView not launched with the flag) it retries
// quietly on an interval and publishes nothing — never crashes, never blocks boot.
//
//   node server/tradingview/cdp-quote.mjs
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'

const CDP_HOST = process.env.TV_CDP_HOST || 'localhost'
const CDP_PORT = Number(process.env.TV_CDP_PORT || 9222)
const POLL_MS = Number(process.env.TV_QUOTE_MS || 5000)

const bus = await makeBus()

// The proven page expressions (mirrored from tradingview-mcp-jackson/src/core).
const CHART_API = 'window.TradingViewApi._activeChartWidgetWV.value()'
const BARS_PATH = `${CHART_API}._chartWidget.model().mainSeries().bars()`
const QUOTE_EXPR = `
  (function () {
    try {
      var api = ${CHART_API};
      var sym = '';
      try { sym = api.symbol(); } catch (e) {}
      if (!sym) { try { sym = api.symbolExt().symbol; } catch (e) {} }
      var bars = ${BARS_PATH};
      var price = null, time = null;
      if (bars && typeof bars.lastIndex === 'function') {
        var last = bars.valueAt(bars.lastIndex());
        if (last) { time = last[0]; price = last[4]; }
      }
      return JSON.stringify({ symbol: sym, price: price, time: time });
    } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); }
  })()
`

// Strip the exchange prefix TradingView uses (e.g. "BLACKBULL:XAUUSD" → "XAUUSD"),
// so it matches the daemon's internal ticker keys.
function normalizeSymbol(s) {
  if (!s) return ''
  const t = String(s).includes(':') ? String(s).split(':').pop() : String(s)
  return t.toUpperCase().trim()
}

let CDP = null
let client = null
let warnedOffline = false
let lastPublished = null

async function loadCdp() {
  if (CDP) return CDP
  try { CDP = (await import('chrome-remote-interface')).default; return CDP }
  catch { console.log('[tv-quote] chrome-remote-interface not installed — run `cd server && npm install`'); return null }
}

async function findChartTarget(cdp) {
  const targets = await cdp.List({ host: CDP_HOST, port: CDP_PORT })
  // prefer an actual chart page; fall back to any tradingview page
  return targets.find((t) => t.type === 'page' && /tradingview\.com\/chart/i.test(t.url))
    || targets.find((t) => t.type === 'page' && /tradingview\.com/i.test(t.url))
    || null
}

async function ensureClient() {
  if (client) {
    try { await client.Runtime.evaluate({ expression: '1', returnByValue: true }); return client }
    catch { try { await client.close() } catch {} client = null }
  }
  const cdp = await loadCdp()
  if (!cdp) return null
  const target = await findChartTarget(cdp)
  if (!target) throw new Error('no TradingView chart target (is a chart open?)')
  client = await cdp({ host: CDP_HOST, port: CDP_PORT, target: target.id })
  await client.Runtime.enable()
  return client
}

async function tick() {
  try {
    const c = await ensureClient()
    if (!c) return
    const { result } = await c.Runtime.evaluate({ expression: QUOTE_EXPR, returnByValue: true })
    const q = JSON.parse(result.value || '{}')
    if (q.error || q.price == null) return
    const symbol = normalizeSymbol(q.symbol)
    const price = Number(q.price)
    if (!symbol || !Number.isFinite(price)) return
    if (warnedOffline) { console.log('[tv-quote] CDP connected — publishing live quotes'); warnedOffline = false }
    // only publish on a meaningful change to keep the bus quiet
    if (!lastPublished || lastPublished.symbol !== symbol || Math.abs(lastPublished.price - price) / price > 1e-5) {
      bus.publish('jarvis.market.quote', { symbol, price, source: 'tradingview-cdp', at: Date.now() })
      lastPublished = { symbol, price }
    }
  } catch (e) {
    if (!warnedOffline) {
      console.log(`[tv-quote] waiting for TradingView CDP on :${CDP_PORT} (${e.message}). Launch it with launch-tv-cdp.ps1`)
      warnedOffline = true
    }
    try { if (client) await client.close() } catch {}
    client = null
  }
}

console.log(`[tv-quote] relay armed · CDP ${CDP_HOST}:${CDP_PORT} · every ${POLL_MS}ms → jarvis.market.quote`)
setInterval(() => { tick().catch(() => {}) }, POLL_MS)
tick().catch(() => {})
