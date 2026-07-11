// ── Vibe-Trading tool adapter ────────────────────────────────────────────────
// The single seam through which J.A.R.V.I.S. invokes the open-source Vibe-Trading
// engine (github.com/HKUDS/Vibe-Trading · `pip install vibe-trading-ai`). It is
// installed as an MCP server (`vibe-trading-mcp`) exposing 22 tools; the daemon /
// bridge call these through `callVibeTool(name, args)`.
//
// DORMANT-SAFE: until the operator runs `pip install -U vibe-trading-ai` and
// `vibe-trading init`, every call returns { ok:false, stub:true, ... } and the
// rest of the system runs exactly as before — nothing throws. Once installed,
// flip on by setting VIBE_ENABLED=1 (+ VIBE_BIN if not on PATH).
//
// The 22 tools (Directive 1.2): list_skills, load_skill, backtest,
// factor_analysis, analyze_options, pattern_recognition, get_market_data,
// web_search, read_url, read_document, read_file, write_file,
// analyze_trade_journal, extract_shadow_strategy, run_shadow_backtest,
// render_shadow_report, scan_shadow_signals, list_swarm_presets, run_swarm,
// get_swarm_status, get_run_result, list_runs.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { INTEG } from '../integrations.mjs'

export const VIBE_TOOLS = [
  'list_skills', 'load_skill', 'backtest', 'factor_analysis', 'analyze_options',
  'pattern_recognition', 'get_market_data', 'web_search', 'read_url',
  'read_document', 'read_file', 'write_file', 'analyze_trade_journal',
  'extract_shadow_strategy', 'run_shadow_backtest', 'render_shadow_report',
  'scan_shadow_signals', 'list_swarm_presets', 'run_swarm', 'get_swarm_status',
  'get_run_result', 'list_runs',
]

// The 21-of-22 tools that need NO API key (run immediately after install).
// Only `run_research_autopilot`-class LLM swarm calls route through Hermes/GLM-5.2.
export const NO_KEY_TOOLS = new Set(VIBE_TOOLS.filter((t) => t !== 'run_swarm'))

// Tools that depend on an LLM — these are routed through the Hermes gateway's
// OpenAI-compatible endpoint (so they resolve to GLM-5.2 at zero extra cost).
export const LLM_TOOLS = new Set(['run_swarm'])

const ENABLED = process.env.VIBE_ENABLED === '1'

/** True if the operator has explicitly enabled the installed Vibe-Trading engine. */
export function vibeEnabled() {
  return ENABLED && Boolean(INTEG.vibeBin)
}

/** True if the vibe-trading binary is detectable on disk / PATH. */
export function vibeInstalled() {
  if (!INTEG.vibeBin) return false
  if (INTEG.vibeBin === 'vibe-trading') return true // assume on PATH; real check at call time
  try { return fs.existsSync(INTEG.vibeBin) } catch { return false }
}

function run(bin, args, { input, timeout = 180000 } = {}) {
  return new Promise((resolve) => {
    let out = '', err = ''
    let child
    try {
      child = spawn(bin, args, { env: process.env, shell: false })
    } catch (e) {
      return resolve({ ok: false, code: -1, out, err: String(e) })
    }
    const timer = setTimeout(() => { try { child.kill() } catch {} resolve({ ok: false, code: -1, out, err: err + '\n[timeout]' }) }, timeout)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, code: -1, out, err: String(e) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ ok: code === 0, code, out: out.trim(), err: err.trim() }) })
    if (input != null) { child.stdin.write(input); child.stdin.end() }
  })
}

/**
 * Invoke one Vibe-Trading MCP tool.
 * @param {string} name  one of VIBE_TOOLS
 * @param {object} args  tool arguments (serialized to JSON on stdin)
 * @returns {Promise<{ok:boolean, tool:string, stub?:boolean, result?:any, error?:string}>}
 *
 * INTEGRATION SEAM: the exact CLI surface of `vibe-trading` is confirmed at
 * install time (Task 1.2). The call below uses the documented one-shot form
 * `vibe-trading tool <name> --json -` (payload on stdin, JSON result on stdout).
 * If the real command differs, this is the ONE function to adjust — everything
 * upstream (daemon, bridge, profiles) is already wired to its return shape.
 */
export async function callVibeTool(name, args = {}) {
  if (!VIBE_TOOLS.includes(name)) {
    return { ok: false, tool: name, error: `unknown vibe tool "${name}"` }
  }
  if (!vibeEnabled()) {
    return {
      ok: false, tool: name, stub: true,
      error: vibeInstalled()
        ? 'Vibe-Trading installed but disabled — set VIBE_ENABLED=1 to activate.'
        : 'Vibe-Trading not installed — run `pip install -U vibe-trading-ai` then `vibe-trading init`.',
    }
  }
  const r = await run(INTEG.vibeBin, ['tool', name, '--json', '-'], { input: JSON.stringify(args) })
  if (!r.ok) return { ok: false, tool: name, error: r.err || r.out || `exit ${r.code}` }
  let result
  try { result = JSON.parse(r.out) } catch { result = { raw: r.out } }
  return { ok: true, tool: name, result }
}
