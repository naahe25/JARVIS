// ── Vibe-Trading MCP Bridge (:3004) ──────────────────────────────────────────
// Registers the Vibe-Trading engine (github.com/HKUDS/Vibe-Trading) as an MCP
// service inside the J.A.R.V.I.S. runtime, mirroring the TradingView MCP bridge
// (server/tradingview/mcp.mjs). JARVIS-MARKET, JARVIS-BACKTEST and
// JARVIS-VALIDATOR call its 22 tools through the bus (jarvis.vibe.call) or the
// small HTTP API the TRADING screen's VIBE RESEARCH panel reads.
//
// SAFETY (Directive 2.3.5 / 2.4.7 / 3.12): the broker connector layer is held
// disabled behind the LIVE BROKER TRADING toggle in SETTINGS, defaulting OFF.
// This bridge is a FAIL-CLOSED gate: any `trading_place_order`-class request is
// refused unless LIVE_BROKER_TRADING=1 AND the filesystem kill switch is absent.
// This is the first of the two independent protection layers (the second is
// Vibe-Trading's own committed mandate + kill switch + audit ledger).
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'
import { callVibeTool, vibeEnabled, vibeInstalled, VIBE_TOOLS } from './client.mjs'
import { appendBehaviorProfile } from '../obsidian/client.mjs'
import { recordVibeRun, recordBehaviorProfile } from '../db.mjs'
import { INTEG } from '../integrations.mjs'

const PORT = Number(process.env.VIBE_MCP_PORT || 3004)
const KILL_SWITCH = process.env.VIBE_KILL_SWITCH_FILE || path.join(process.cwd(), '.vibe_kill_switch')
const bus = await makeBus()

// live snapshot the VIBE RESEARCH panel + HUD pill read from
let vibe = {
  installed: vibeInstalled(),
  enabled: vibeEnabled(),
  liveBrokerTrading: process.env.LIVE_BROKER_TRADING === '1', // reflects SETTINGS toggle
  broker: process.env.VIBE_BROKER || 'none',
  activeFactors: [],       // alpha factors currently under consideration
  lastRun: null,           // { tool, ok, at }
  behaviorProfile: null,   // analyze_trade_journal summary
  runs: [],                // recent run cards
}

function out(text) { bus.publish('jarvis.output', { kind: 'agent', text }) }

/** Kill switch is engaged if the sentinel file exists (checked before every order). */
function killEngaged() {
  try { return fs.existsSync(KILL_SWITCH) } catch { return true /* fail closed */ }
}

/** Is any real broker order permitted right now? Two independent gates. */
function orderPermitted() {
  return vibe.liveBrokerTrading === true && !killEngaged()
}

// Tool names that place real orders — always gated.
const ORDER_TOOLS = new Set(['trading_place_order', 'place_order', 'submit_order'])

async function handleCall({ tool, args = {}, reqId }) {
  // fail-closed pre-trade gate
  if (ORDER_TOOLS.has(tool) && !orderPermitted()) {
    const why = !vibe.liveBrokerTrading ? 'LIVE BROKER TRADING is OFF' : 'kill switch engaged'
    out(`JARVIS-TRADEREPORT · order REFUSED · ${why}`)
    const res = { ok: false, tool, blocked: true, error: `order blocked: ${why}` }
    if (reqId) bus.publish('jarvis.vibe.result', { reqId, ...res })
    return res
  }
  const res = await callVibeTool(tool, args)
  const at = Date.now()
  vibe.lastRun = { tool, ok: res.ok, at }
  vibe.runs = [{ tool, ok: res.ok, at }, ...vibe.runs].slice(0, 20)
  // Directive 2.8 — persist every run to Mongo `vibe_runs` (no-op if no MONGODB_URI)
  recordVibeRun({ tool, ok: res.ok, args, result: res.ok ? res.result : null, at }).catch(() => {})

  // opportunistically enrich the panel snapshot from well-known tool results
  if (res.ok && tool === 'factor_analysis' && res.result?.factors) {
    vibe.activeFactors = (res.result.factors || []).map((f) => f.name || f).slice(0, 12)
    // cache the full factor list where the GLE seeder reads it (Directive 2.3.4)
    try {
      const dir = path.join(INTEG.hddPath, 'gle')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'vibe_factors.json'), JSON.stringify({ factors: res.result.factors }, null, 2))
    } catch { /* HDD not present — seeder falls back to random */ }
  }
  if (res.ok && tool === 'analyze_trade_journal' && res.result) {
    const r = res.result
    vibe.behaviorProfile = {
      disposition: r.disposition_effect ?? r.disposition ?? null,
      overtrading: r.overtrading ?? null,
      momentumChasing: r.momentum_chasing ?? null,
      anchoring: r.anchoring ?? null,
      winRate: r.win_rate ?? null,
      holdingDays: r.holding_days ?? null,
    }
    bus.publish('jarvis.vibe.behavior', vibe.behaviorProfile)
    appendBehaviorProfile(vibe.behaviorProfile).catch(() => {}) // → Obsidian JARVIS/BehaviorProfile
    recordBehaviorProfile(vibe.behaviorProfile).catch(() => {}) // → Mongo behavior_profiles
  }
  out(`vibe · ${tool} · ${res.ok ? 'ok' : (res.stub ? 'stub' : 'err')}`)
  if (reqId) bus.publish('jarvis.vibe.result', { reqId, ...res })
  return res
}

// profiles request tool calls over the bus
bus.subscribe('jarvis.vibe.call', (m) => { handleCall(m).catch(() => {}) })

// SETTINGS toggle + kill switch changes arrive over the bus (persisted elsewhere)
bus.subscribe('jarvis.settings.vibe', (m) => {
  if (typeof m.liveBrokerTrading === 'boolean') vibe.liveBrokerTrading = m.liveBrokerTrading
  if (typeof m.broker === 'string') vibe.broker = m.broker
  out(`vibe · LIVE BROKER TRADING ${vibe.liveBrokerTrading ? 'ON' : 'OFF'} · broker ${vibe.broker}`)
  bus.publish('jarvis.vibe.state', vibe)
})
// manual kill switch button → write/remove the sentinel file
bus.subscribe('jarvis.vibe.killswitch', (m) => {
  try {
    if (m.engage) fs.writeFileSync(KILL_SWITCH, `engaged ${new Date().toISOString()}\n`)
    else if (fs.existsSync(KILL_SWITCH)) fs.unlinkSync(KILL_SWITCH)
  } catch (e) { out(`vibe · kill switch error · ${e.message}`) }
  out(`vibe · KILL SWITCH ${m.engage ? 'ENGAGED — all broker activity halted' : 'released'}`)
  bus.publish('jarvis.vibe.state', { ...vibe, killEngaged: killEngaged() })
})

http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('access-control-allow-headers', 'content-type')
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }

  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/status'))) {
    return json(200, {
      ok: true, service: 'vibe-trading-mcp', port: PORT,
      installed: vibeInstalled(), enabled: vibeEnabled(),
      killEngaged: killEngaged(), orderPermitted: orderPermitted(),
      tools: VIBE_TOOLS, ...vibe,
    })
  }
  if (req.method === 'POST' && req.url.startsWith('/call')) {
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', async () => {
      try { return json(200, await handleCall(JSON.parse(body || '{}'))) }
      catch (e) { return json(500, { ok: false, error: String(e.message) }) }
    })
    return
  }
  json(404, { ok: false, error: 'not found' })
}).listen(PORT, () => {
  const st = vibeInstalled() ? (vibeEnabled() ? 'ENABLED' : 'installed·disabled') : 'not installed'
  console.log(`[vibe-mcp] on :${PORT} · engine ${st} · 22 tools · broker gate ${vibe.liveBrokerTrading ? 'ON' : 'OFF (default)'}`)
  console.log(`[vibe-mcp] kill switch file: ${KILL_SWITCH} ${killEngaged() ? '(ENGAGED)' : ''}`)
})
