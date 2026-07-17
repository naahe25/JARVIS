// ── TradingView live MARKET READER (CDP :9222 → jarvis.market.quote/live) ────
// Reads the REAL chart the operator is looking at in TradingView Desktop and
// derives genuine market structure so JARVIS-MARKET analyses true levels (not the
// daemon's seeded model). Primary instrument: XAUUSD (gold).
//
// Publishes two subjects every TV_QUOTE_MS:
//   jarvis.market.quote { symbol, price, source }         — the last price
//   jarvis.market.live  { symbol, price, bias, emaFast,   — real structure:
//       emaSlow, rsi, liquidity:[swingLow,swingHigh],        EMA-stack bias,
//       orderBlock:[lo,hi]|null, fvg:[lo,hi]|null, source }   RSI, swings, FVG/OB
//
// Indicators are computed IN NODE from real OHLCV bars pulled over CDP, so they're
// deterministic and independent of what studies happen to be on the chart.
//
// Connects directly to Chrome DevTools Protocol on localhost:9222 (same port the
// tradingview-mcp-jackson server uses), independent of Claude Code, so it runs
// unattended under start.mjs. Requires TradingView Desktop launched with
// --remote-debugging-port=9222 (tradingview-mcp-jackson/launch-tv-cdp.ps1).
//
// DORMANT-SAFE: if CDP isn't up it retries quietly and publishes nothing.
//
//   node server/tradingview/cdp-quote.mjs
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'

const CDP_HOST = process.env.TV_CDP_HOST || 'localhost'
const CDP_PORT = Number(process.env.TV_CDP_PORT || 9222)
const POLL_MS = Number(process.env.TV_QUOTE_MS || 5000)
const EMA_FAST = Number(process.env.TV_EMA_FAST || 20)
const EMA_SLOW = Number(process.env.TV_EMA_SLOW || 50)
const RSI_LEN = Number(process.env.TV_RSI_LEN || 14)
const SWING_LOOKBACK = Number(process.env.TV_SWING_BARS || 40)
const BARS_WANTED = 220

const bus = await makeBus()

// The proven page expressions (mirrored from tradingview-mcp-jackson/src/core).
const CHART_API = 'window.TradingViewApi._activeChartWidgetWV.value()'
const BARS_PATH = `${CHART_API}._chartWidget.model().mainSeries().bars()`
// Return the last N bars as [t,o,h,l,c,v] plus the resolved symbol.
const READ_EXPR = `
  (function () {
    try {
      var api = ${CHART_API};
      var sym = '';
      try { sym = api.symbol(); } catch (e) {}
      if (!sym) { try { sym = api.symbolExt().symbol; } catch (e) {} }
      var bars = ${BARS_PATH};
      var out = [];
      if (bars && typeof bars.lastIndex === 'function' && typeof bars.firstIndex === 'function') {
        var last = bars.lastIndex(), first = bars.firstIndex();
        var start = Math.max(first, last - ${BARS_WANTED} + 1);
        for (var i = start; i <= last; i++) {
          var b = bars.valueAt(i);
          if (b) out.push([b[0], b[1], b[2], b[3], b[4], b[5] || 0]);
        }
      }
      return JSON.stringify({ symbol: sym, bars: out });
    } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); }
  })()
`

function normalizeSymbol(s) {
  if (!s) return ''
  const t = String(s).includes(':') ? String(s).split(':').pop() : String(s)
  return t.toUpperCase().trim()
}

// ── indicator math (real, computed from OHLCV) ───────────────────────────────
function ema(values, period) {
  if (values.length < period) return null
  const k = 2 / (period + 1)
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period
  for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k)
  return e
}
function rsi(closes, period) {
  if (closes.length < period + 1) return null
  let gain = 0, loss = 0
  for (let i = 1; i <= period; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) gain += d; else loss -= d }
  gain /= period; loss /= period
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1]
    gain = (gain * (period - 1) + Math.max(d, 0)) / period
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period
  }
  if (loss === 0) return 100
  const rs = gain / loss
  return 100 - 100 / (1 + rs)
}
// Most recent 3-candle Fair Value Gap (ICT): bullish if bar[i-2].high < bar[i].low.
function findFVG(bars) {
  for (let i = bars.length - 1; i >= 2; i--) {
    const h2 = bars[i - 2][2], l2 = bars[i - 2][3], hi = bars[i][2], lo = bars[i][3]
    if (h2 < lo) return { fvg: [h2, lo], dir: 'bull', i }      // bullish gap
    if (l2 > hi) return { fvg: [hi, l2], dir: 'bear', i }      // bearish gap
  }
  return null
}

async function analyse(bars) {
  const closes = bars.map((b) => b[4])
  const price = closes[closes.length - 1]
  const emaF = ema(closes, EMA_FAST)
  const emaS = ema(closes, EMA_SLOW)
  const r = rsi(closes, RSI_LEN)
  let bias = 'NEUTRAL'
  if (emaF != null && emaS != null) {
    if (price > emaF && emaF > emaS) bias = 'BULLISH'
    else if (price < emaF && emaF < emaS) bias = 'BEARISH'
  }
  const recent = bars.slice(-SWING_LOOKBACK)
  const swingHigh = Math.max(...recent.map((b) => b[2]))
  const swingLow = Math.min(...recent.map((b) => b[3]))
  const g = findFVG(bars)
  // order block = the candle that originated the most recent FVG (body range)
  let orderBlock = null
  if (g) { const ob = bars[g.i - 2]; orderBlock = [Math.min(ob[1], ob[4]), Math.max(ob[1], ob[4])] }
  const dp = (n) => (n == null ? null : Number(n.toFixed(price < 10 ? 5 : price < 1000 ? 3 : 2)))
  return {
    price: dp(price), bias,
    emaFast: dp(emaF), emaSlow: dp(emaS), rsi: r == null ? null : Number(r.toFixed(1)),
    liquidity: [dp(swingLow), dp(swingHigh)],
    orderBlock: orderBlock ? [dp(orderBlock[0]), dp(orderBlock[1])] : null,
    fvg: g ? [dp(g.fvg[0]), dp(g.fvg[1])] : null,
  }
}

let CDP = null, client = null, warnedOffline = false, lastPrice = null

async function loadCdp() {
  if (CDP) return CDP
  try { CDP = (await import('chrome-remote-interface')).default; return CDP }
  catch { console.log('[tv-quote] chrome-remote-interface not installed — run `cd server && npm install`'); return null }
}
async function findChartTarget(cdp) {
  const targets = await cdp.List({ host: CDP_HOST, port: CDP_PORT })
  return targets.find((t) => t.type === 'page' && /tradingview\.com\/chart/i.test(t.url))
    || targets.find((t) => t.type === 'page' && /tradingview\.com/i.test(t.url)) || null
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
    const { result } = await c.Runtime.evaluate({ expression: READ_EXPR, returnByValue: true })
    const data = JSON.parse(result.value || '{}')
    if (data.error || !Array.isArray(data.bars) || data.bars.length < EMA_SLOW + 2) return
    const symbol = normalizeSymbol(data.symbol)
    if (!symbol) return
    const s = await analyse(data.bars)
    if (!Number.isFinite(s.price)) return
    if (warnedOffline) { console.log('[tv-quote] CDP connected — publishing live gold structure'); warnedOffline = false }
    // price tick (fast, only on meaningful change)
    if (lastPrice == null || Math.abs(lastPrice - s.price) / s.price > 1e-5) {
      bus.publish('jarvis.market.quote', { symbol, price: s.price, source: 'tradingview-cdp', at: Date.now() })
      lastPrice = s.price
    }
    // full real structure snapshot
    bus.publish('jarvis.market.live', { symbol, ...s, source: 'tradingview-cdp', at: Date.now() })
  } catch (e) {
    if (!warnedOffline) {
      console.log(`[tv-quote] waiting for TradingView CDP on :${CDP_PORT} (${e.message}). Launch it with launch-tv-cdp.ps1`)
      warnedOffline = true
    }
    try { if (client) await client.close() } catch {}
    client = null
  }
}

console.log(`[tv-quote] live market reader armed · CDP ${CDP_HOST}:${CDP_PORT} · every ${POLL_MS}ms → jarvis.market.quote/live`)
setInterval(() => { tick().catch(() => {}) }, POLL_MS)
tick().catch(() => {})
