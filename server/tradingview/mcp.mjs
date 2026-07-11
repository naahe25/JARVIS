// ── TradingView MCP Bridge (:3001) ──────────────────────────────────────────
// Gives J.A.R.V.I.S. read/write access to the TradingView Desktop app installed
// on this machine (UWP package TradingView.Desktop_n534cwy3pjxzj). Because the
// desktop app exposes no public API, chart writes (drawing entry/TP/SL lines,
// applying PineScript) are performed by:
//   1. launching / focusing the app  (explorer shell:AppsFolder\<AUMID>)
//   2. the Hermes `computer_use` toolset (vision + input) executing the steps
//
// It subscribes to jarvis.tv.draw / jarvis.tv.apply on the bus and turns them
// into concrete desktop actions, and serves a small HTTP API for the dashboard
// TRADING screen.
import http from 'node:http'
import { exec } from 'node:child_process'
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'
import { INTEG } from '../integrations.mjs'
import { runHermes } from '../hermes/hermesCli.mjs'

const PORT = Number(process.env.TV_MCP_PORT || 3001)
const USE_CU = process.env.TV_COMPUTER_USE === '1' // drive the real app via computer_use
const bus = await makeBus()

let lastChart = { symbol: process.env.SYMBOL || 'XAUUSD', drawings: [] }

function launchTradingView() {
  return new Promise((resolve) => {
    exec(`explorer.exe "shell:AppsFolder\\${INTEG.tradingViewAppId}"`, (err) => resolve(!err))
  })
}

async function drawOnChart({ entry, tp, sl, dir }) {
  lastChart.drawings = [
    { type: 'entry', price: entry, color: 'gold' },
    { type: 'tp', price: tp, color: 'green' },
    { type: 'sl', price: sl, color: 'red' },
  ]
  bus.publish('jarvis.output', { kind: 'agent', text: `JARVIS-TRADEREPORT · drew ${dir} entry/TP/SL on ${lastChart.symbol}` })
  if (USE_CU) {
    await launchTradingView()
    // Hand the precise drawing task to the real desktop-driving agent.
    const prompt = `Using the computer_use toolset, in the focused TradingView Desktop window draw three horizontal ` +
      `lines on the active chart: a GOLD line at ${entry} labelled ENTRY, a GREEN line at ${tp} labelled TP, ` +
      `and a RED line at ${sl} labelled SL. Then return the word DONE.`
    const r = await runHermes({ prompt, toolsets: 'computer_use', yolo: true, timeout: 180000 })
    bus.publish('jarvis.output', { kind: 'agent', text: `TV computer_use · ${r.ok ? 'applied' : r.content.slice(0, 80)}` })
  }
}

async function applyPineScript({ symbol, script }) {
  bus.publish('jarvis.output', { kind: 'agent', text: `JARVIS-PINESCRIPT · apply script to ${symbol}` })
  if (USE_CU) {
    await launchTradingView()
    const prompt = `Using computer_use, open the Pine Editor in the focused TradingView Desktop window, replace its ` +
      `contents with this script, then click "Add to chart":\n\n${script}\n\nReturn DONE when applied.`
    const r = await runHermes({ prompt, toolsets: 'computer_use', yolo: true, timeout: 180000 })
    bus.publish('jarvis.output', { kind: 'agent', text: `TV pine apply · ${r.ok ? 'applied' : r.content.slice(0, 80)}` })
  }
}

bus.subscribe('jarvis.tv.draw', (m) => drawOnChart(m))
bus.subscribe('jarvis.tv.apply', (m) => applyPineScript(m))
// The dashboard changed the focused instrument — retarget the mirror and, when
// computer_use is on, switch the real desktop app's symbol too.
bus.subscribe('jarvis.tv.symbol', async (m) => {
  if (!m?.symbol) return
  lastChart = { symbol: m.symbol, drawings: [] }
  bus.publish('jarvis.output', { kind: 'agent', text: `JARVIS-MARKET · chart focus → ${m.symbol}` })
  if (USE_CU) {
    await launchTradingView()
    const prompt = `Using computer_use, in the focused TradingView Desktop window change the active chart symbol to ${m.symbol}. Return DONE when the chart shows it.`
    runHermes({ prompt, toolsets: 'computer_use', yolo: true, timeout: 120000 }).catch(() => {})
  }
})

http.createServer(async (req, res) => {
  if (req.url === '/launch') { const ok = await launchTradingView(); res.end(JSON.stringify({ ok })); return }
  res.writeHead(200, { 'content-type': 'application/json' })
  res.end(JSON.stringify({
    ok: true, service: 'tradingview-mcp', port: PORT,
    app: INTEG.tradingViewAppId, computerUse: USE_CU, chart: lastChart,
  }))
}).listen(PORT, () => {
  console.log(`[tv-mcp] on :${PORT} · app ${INTEG.tradingViewAppId} · computer_use ${USE_CU ? 'ON' : 'OFF (dry-run)'}`)
})
