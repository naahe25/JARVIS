#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// J.A.R.V.I.S. — single startup launcher.  `node start.mjs`
// Boots every available process and supervises it. Missing optional pieces
// (NATS broker, Python voice deps) are skipped with a clear note — the system
// still runs. Fully operational target: < 2 minutes from cold.
// ═══════════════════════════════════════════════════════════════════════════
import 'dotenv/config' // load .env into process.env BEFORE any child is spawned — every
// process below inherits `env: process.env`, and the Python brain has no dotenv of its own,
// so without this line JARVIS_BRAIN_SCALE/MONGODB_URI/etc. from .env never reach it at all.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const NODE = process.execPath

// pick a Python interpreter that actually has numpy (the brain needs it).
// Order: $PYTHON → common system installs → `py -3` → bare `python`.
function detectPython() {
  const candidates = [
    process.env.PYTHON,
    'C:/Python313/python.exe', 'C:/Python312/python.exe', 'C:/Python311/python.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs/Python/Python313/python.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs/Python/Python312/python.exe'),
    'python', 'python3',
  ].filter(Boolean)
  for (const c of candidates) {
    try {
      // no shell → args pass through cleanly (shell:true mangles `-c import numpy`)
      const r = spawnSync(c, ['-c', 'import numpy'], { shell: false })
      if (r.status === 0) return c
    } catch {}
  }
  // fall back to `py -3` if present
  try { if (spawnSync('py', ['-3', '-c', 'import numpy'], { shell: false }).status === 0) return 'py -3' } catch {}
  return 'python' // last resort; brain will print the pip hint
}
const PY_RAW = detectPython()
const [PY, ...PY_PREFIX] = PY_RAW.split(' ') // handles "py -3"
console.log(`\x1b[2m[jarvis] python → ${PY_RAW}\x1b[0m`)

const c = { gold: '\x1b[33m', dim: '\x1b[2m', green: '\x1b[32m', red: '\x1b[31m', reset: '\x1b[0m', cyan: '\x1b[36m' }
const log = (name, msg, col = c.gold) => console.log(`${col}[${name}]${c.reset} ${msg}`)

// process definitions (order = boot order). optional ones never block startup.
const procs = [
  { name: 'nats',      cmd: 'nats-server', args: ['-p', '4222'], optional: true, cwd: ROOT,
    hint: 'install nats-server for the real bus; system falls back to file/in-proc bus' },
  { name: 'bus',       cmd: NODE, args: ['server/bus.mjs'], cwd: ROOT },
  { name: 'brain',     cmd: PY,   args: [...PY_PREFIX, '-u', '-m', 'brain.run'], cwd: ROOT, optional: true,
    hint: 'pip install -r requirements.txt (numpy) to run the real spiking brain' },
  { name: 'hermes',    cmd: NODE, args: ['server/hermes/daemon.mjs'], cwd: ROOT },
  { name: 'pc',        cmd: NODE, args: ['server/pc/server.mjs'], cwd: ROOT },
  { name: 'pc-scan',   cmd: NODE, args: ['server/pc/scan.mjs', '--watch'], cwd: ROOT, optional: true,
    hint: 'Directive 1.7 — scans SSD+HDD → text-only knowledge graph in the vault + SNN sensory overlay (set PC_SCAN_ROOTS to override)' },
  { name: 'vault-size',cmd: NODE, args: ['server/pc/vault-size.mjs', '--watch'], cwd: ROOT, optional: true,
    hint: 'Directive 2.7 — weekly/500-note vault audit vs the OneDrive 5GB tier; verbal alert past the 200MB soft limit or if a note embeds binary' },
  { name: 'zero',      cmd: PY,   args: [...PY_PREFIX, '-u', 'server/agent-zero/jarvis_bridge.py'], cwd: ROOT, optional: true,
    hint: 'JARVIS-ZERO (11th profile) — Agent Zero as the autonomous EXECUTOR behind the bus. Hermes plans, Zero executes, outcomes feed the brain reward loop. FAIL-CLOSED: set AGENT_ZERO_ENABLED=1 to arm' },
  { name: 'tv-mcp',    cmd: NODE, args: ['server/tradingview/mcp.mjs'], cwd: ROOT },
  { name: 'tv-quote',  cmd: NODE, args: ['server/tradingview/cdp-quote.mjs'], cwd: ROOT, optional: true,
    hint: 'live chart price relay — launch TradingView with tradingview-mcp-jackson/launch-tv-cdp.ps1 (CDP :9222)' },
  { name: 'vibe-mcp',  cmd: NODE, args: ['server/vibe/mcp.mjs'], cwd: ROOT, optional: true,
    hint: 'pip install -U vibe-trading-ai && vibe-trading init, then set VIBE_ENABLED=1' },
  { name: 'slack',     cmd: NODE, args: ['server/slack/bridge.mjs'], cwd: ROOT, optional: true,
    hint: 'set SLACK_BOT_TOKEN=xoxb-… + SLACK_CHANNEL to post agent reasoning to Slack' },
  { name: 'chatterbox',cmd: PY,   args: [...PY_PREFIX, '-u', 'servers/voice/chatterbox_server.py'], cwd: ROOT, optional: true,
    hint: 'pip install fastapi uvicorn (+ chatterbox-tts) for the cloned voice' },
  { name: 'whisper',   cmd: PY,   args: [...PY_PREFIX, '-u', 'servers/voice/whisper_server.py'], cwd: ROOT, optional: true,
    hint: 'pip install faster-whisper for wake-word STT' },
  // run Vite directly via its JS bin — avoids npm.cmd shim quoting issues on Windows
  { name: 'frontend',  cmd: NODE, args: ['node_modules/vite/bin/vite.js'], cwd: ROOT },
]

// generate the 10 Hermes profiles first (idempotent)
try {
  spawn(NODE, ['server/hermes/gen_profiles.mjs'], { cwd: ROOT, stdio: 'inherit' })
} catch {}

const children = []
function boot(p) {
  let child
  try {
    // Do NOT use shell:true — paths with spaces (C:\Program Files\nodejs\node.exe)
    // break under cmd. spawn() invokes the exe directly. `.cmd` shims (npm) need
    // shell on Windows, so quote the command in that one case.
    const isCmdShim = /\.cmd$/i.test(p.cmd)
    child = isCmdShim
      ? spawn(`"${p.cmd}"`, p.args, { cwd: p.cwd, env: process.env, shell: true })
      : spawn(p.cmd, p.args, { cwd: p.cwd, env: process.env, shell: false })
  } catch (e) {
    log(p.name, `failed to start (${e.message})`, c.red)
    if (p.hint) log(p.name, p.hint, c.dim)
    return
  }
  children.push({ p, child })
  child.stdout?.on('data', (d) => process.stdout.write(`${c.cyan}[${p.name}]${c.reset} ${d}`))
  child.stderr?.on('data', (d) => process.stderr.write(`${c.dim}[${p.name}]${c.reset} ${d}`))
  child.on('error', (e) => {
    log(p.name, p.optional ? `not available — skipped (${e.code || e.message})` : `error: ${e.message}`, p.optional ? c.dim : c.red)
    if (p.optional && p.hint) log(p.name, p.hint, c.dim)
  })
  child.on('exit', (code) => { if (code) log(p.name, `exited (${code})`, p.optional ? c.dim : c.red) })
}

console.log(`${c.gold}
    ╔══════════════════════════════════════════════════════════╗
    ║   J.A.R.V.I.S.  ·  Just A Rather Very Intelligent System  ║
    ║   Operator: MD Naahe Uddin Laskar   ·   localhost         ║
    ╚══════════════════════════════════════════════════════════╝${c.reset}`)

procs.forEach((p, i) => setTimeout(() => boot(p), i * 600))

setTimeout(() => {
  console.log(`\n${c.green}  Dashboard →  http://localhost:${process.env.FRONTEND_PORT || 3000}${c.reset}`)
  console.log(`${c.dim}  Ctrl+C to shut everything down.${c.reset}\n`)
}, procs.length * 600 + 800)

function shutdown() {
  console.log(`\n${c.gold}[jarvis] shutting down…${c.reset}`)
  for (const { child } of children) { try { child.kill() } catch {} }
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
