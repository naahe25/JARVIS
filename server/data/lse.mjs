// ── LSE market-data vault client (Directive F.7) ─────────────────────────────
// A SECOND real historical-data source alongside Vibe-Trading, so the F.5
// strategy pipeline can run rounds 2-3 on genuine market history sooner.
//
//   repo  https://github.com/londonstrategicedge/lse-data
//   site  https://www.londonstrategicedge.com/   key  https://londonstrategicedge.com/data
//
// Coverage: US stocks->2003, FX->2009, crypto->2017, options prints->2014, 14,000+
// economics series, 14 candle resolutions, plus reference sets (economic
// calendar, insider trades, dividends/splits, COT, statements, bond yields).
//
// THE REAL-DATA LAW STILL HOLDS. This module NEVER fabricates a bar. With no
// LSE_API_KEY it reports { ok:false, reason } and the pipeline keeps HALTING
// candidates honestly rather than scoring them on invented history. Adding a data
// source must never become a backdoor around that rule.
//
// Implemented by shelling out to the official Python client (pip install lse-data)
// rather than re-implementing their REST auth in JS - one dependency, one source
// of truth, and their client already handles retries/pagination.
import { spawn } from 'node:child_process'
import 'dotenv/config'

const KEY = (process.env.LSE_API_KEY || '').trim()
const ENABLED = process.env.LSE_ENABLED === '1' && Boolean(KEY)
const PY = process.env.PYTHON_BIN || 'python'
const TIMEOUT_MS = Number(process.env.LSE_TIMEOUT_MS || 60000)

/** True when a key is present AND the operator armed it. */
export function lseEnabled() { return ENABLED }

/** True when the client library is importable (install check, no key needed). */
export async function lseInstalled() {
  const r = await runPy('import lse; print("1")')
  return r.ok && r.out.trim() === '1'
}

// Run a short Python snippet against the installed client. Never throws.
function runPy(code) {
  return new Promise((resolve) => {
    let out = '', err = ''
    let proc
    try {
      proc = spawn(PY, ['-c', code], {
        env: { ...process.env, LSE_API_KEY: KEY, PYTHONIOENCODING: 'utf-8' },
        windowsHide: true,
      })
    } catch (e) {
      return resolve({ ok: false, error: String(e.message), out: '' })
    }
    const timer = setTimeout(() => { try { proc.kill() } catch {} ; resolve({ ok: false, error: 'timeout', out }) }, TIMEOUT_MS)
    proc.stdout.on('data', (d) => (out += d))
    proc.stderr.on('data', (d) => (err += d))
    proc.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, error: String(e.message), out: '' }) })
    proc.on('close', (code) => {
      clearTimeout(timer)
      resolve(code === 0 ? { ok: true, out } : { ok: false, error: err.slice(-400) || `exit ${code}`, out })
    })
  })
}

function parse(r, what) {
  if (!r.ok) return { ok: false, reason: `LSE ${what} failed: ${r.error}` }
  try {
    return { ok: true, ...JSON.parse(r.out) }
  } catch {
    return { ok: false, reason: `LSE ${what}: unparseable response` }
  }
}

// LSE uses slashed FX/metal pairs ("XAU/USD"), while JARVIS + TradingView use the
// compact form ("XAUUSD"). Without this map every lookup 404s with
// "'XAUUSD' has no candle data" - verified against their live catalog, session 14.
const SYMBOL_MAP = {
  XAUUSD: 'XAU/USD', XAGUSD: 'XAG/USD', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD',
  USDJPY: 'USD/JPY', GBPJPY: 'GBP/JPY', AUDUSD: 'AUD/USD', USDCAD: 'USD/CAD',
  USDCHF: 'USD/CHF', NZDUSD: 'NZD/USD', BTCUSD: 'BTC/USD', ETHUSD: 'ETH/USD',
}
/** Translate a JARVIS symbol into LSE's catalog form (pass through if unknown). */
export function lseSymbol(sym) {
  const s = String(sym || '').toUpperCase().trim()
  if (SYMBOL_MAP[s]) return SYMBOL_MAP[s]
  // generic 6-letter FX/metal pair -> slashed form
  if (/^[A-Z]{6}$/.test(s)) return `${s.slice(0, 3)}/${s.slice(3)}`
  return sym
}

const guard = (what) => ({
  ok: false,
  reason: KEY
    ? `LSE disabled - set LSE_ENABLED=1 to use it for ${what}`
    : `LSE key missing - set LSE_API_KEY in the .env CREDENTIALS block (get one free at ` +
      `https://londonstrategicedge.com/data). Refusing to substitute simulated ${what}.`,
})

/**
 * REAL OHLCV history. `timeframe` is any of LSE's 14 resolutions (e.g. '1m',
 * '5m', '1h', '1d'). Returns { ok, symbol, timeframe, count, bars:[{t,o,h,l,c,v}] }.
 */
export async function history(symbol, { timeframe = '1h', start, end, limit = 5000 } = {}) {
  if (!ENABLED) return guard('price history')
  symbol = lseSymbol(symbol)
  const code = `
import json, os
from lse import LSE
c = LSE(api_key=os.environ["LSE_API_KEY"])
# candles() is the paged OHLCV reader (takes limit, returns a list). history() is
# the BULK export path and does NOT accept limit - verified against the installed
# client signature, session 14.
rows = c.candles(${JSON.stringify(symbol)}, timeframe=${JSON.stringify(timeframe)},
                 ${start ? `start=${JSON.stringify(start)},` : ''}
                 ${end ? `end=${JSON.stringify(end)},` : ''} limit=${Number(limit)})
bars = []
for r in (rows or []):
    d = r if isinstance(r, dict) else getattr(r, "__dict__", {})
    bars.append({"t": d.get("time") or d.get("t") or d.get("timestamp"),
                 "o": d.get("open") or d.get("o"), "h": d.get("high") or d.get("h"),
                 "l": d.get("low") or d.get("l"),  "c": d.get("close") or d.get("c"),
                 "v": d.get("volume") or d.get("v")})
print(json.dumps({"symbol": ${JSON.stringify(symbol)}, "timeframe": ${JSON.stringify(timeframe)},
                  "count": len(bars), "bars": bars}, default=str))
`
  return parse(await runPy(code), 'history')
}

/** REAL macro/economics series (14,000+ available, some 100+ years deep). */
export async function economics(symbol, { start, end, limit = 5000 } = {}) {
  if (!ENABLED) return guard('economics series')
  const code = `
import json, os
from lse import LSE
c = LSE(api_key=os.environ["LSE_API_KEY"])
rows = c.economics(${JSON.stringify(symbol)},
                   ${start ? `start=${JSON.stringify(start)},` : ''}
                   ${end ? `end=${JSON.stringify(end)},` : ''} limit=${Number(limit)})
print(json.dumps({"symbol": ${JSON.stringify(symbol)}, "count": len(rows or []),
                  "series": rows}, default=str))
`
  return parse(await runPy(code), 'economics')
}

/** Economic calendar -> JARVIS-NEWS (blocks signals near high-impact events, 2.4.8). */
export async function economicCalendar() {
  if (!ENABLED) return guard('economic calendar')
  const code = `
import json, os
from lse import LSE
c = LSE(api_key=os.environ["LSE_API_KEY"])
rows = c.economic_calendar()
print(json.dumps({"count": len(rows or []), "events": rows}, default=str))
`
  return parse(await runPy(code), 'economic calendar')
}

/** Vault metadata + remaining allowance - the health/usage check. */
export async function vaultMeta() {
  if (!ENABLED) return guard('vault metadata')
  const code = `
import json, os
from lse import LSE
c = LSE(api_key=os.environ["LSE_API_KEY"])
print(json.dumps({"meta": c.vault_meta(), "authenticated": bool(c.authenticated)}, default=str))
`
  return parse(await runPy(code), 'vault meta')
}

// ── CLI check: node server/data/lse.mjs ─────────────────────────────────────
if (process.argv[1] && process.argv[1].endsWith('lse.mjs')) {
  const installed = await lseInstalled()
  console.log(`[lse] client installed: ${installed ? 'yes' : 'no (pip install lse-data)'}`)
  console.log(`[lse] key present: ${KEY ? 'yes' : 'no'} - armed (LSE_ENABLED=1): ${process.env.LSE_ENABLED === '1' ? 'yes' : 'no'}`)
  if (!ENABLED) {
    console.log('[lse] DORMANT - ' + guard('data').reason)
  } else {
    const m = await vaultMeta()
    console.log('[lse] vault:', JSON.stringify(m).slice(0, 300))
  }
}
