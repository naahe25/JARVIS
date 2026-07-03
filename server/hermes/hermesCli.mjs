// ── Real Hermes Agent adapter ───────────────────────────────────────────────
// Drives your installed `hermes` binary (v0.18.0) instead of raw Ollama when
// you want the full agent loop (tool calls, skills, memory, per-profile SOUL).
//
//   runHermes({ prompt, profile, model, toolsets })  → one-shot, returns text
//   hermesSend({ text, target })                      → send via your gateway
//   hermesStatus()                                    → `hermes status`
//
// Uses `hermes -z` (one-shot: prints ONLY the final answer). Profile selection
// maps our JARVIS-* profiles onto Hermes profiles via `HERMES_PROFILE` env,
// which `hermes` reads, so each agent keeps isolated memory/skills.
import { spawn } from 'node:child_process'
import { INTEG } from '../integrations.mjs'

function run(bin, args, { env = {}, input, timeout = 120000 } = {}) {
  return new Promise((resolve) => {
    let out = '', err = ''
    const child = spawn(bin, args, { env: { ...process.env, ...env }, shell: false })
    const timer = setTimeout(() => { try { child.kill() } catch {} resolve({ ok: false, code: -1, out, err: err + '\n[timeout]' }) }, timeout)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, code: -1, out, err: String(e) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ ok: code === 0, code, out: out.trim(), err: err.trim() }) })
    if (input) { child.stdin.write(input); child.stdin.end() }
  })
}

// One-shot agent turn through the real Hermes binary.
export async function runHermes({ prompt, profile, model, toolsets, yolo = true }) {
  const args = ['-z', prompt]
  if (model) args.push('-m', model)
  if (toolsets) args.push('-t', toolsets)
  if (yolo) args.push('--yolo') // non-interactive: auto-accept tool calls (localhost operator)
  const env = profile ? { HERMES_PROFILE: profile } : {}
  const r = await run(INTEG.hermesBin, args, { env })
  return { ok: r.ok, content: r.ok ? r.out : `[hermes ${profile || ''} error] ${r.err || r.out}` }
}

// Fire a message out through your already-configured gateway (Telegram/Discord/…)
export async function hermesSend({ text, target = 'telegram' }) {
  const r = await run(INTEG.hermesBin, ['send', '-t', target], { input: text })
  return { ok: r.ok, detail: r.ok ? r.out : r.err }
}

export async function hermesStatus() {
  const r = await run(INTEG.hermesBin, ['status'], { timeout: 20000 })
  return r.out || r.err
}

// Map JARVIS-* logical profiles → a Hermes profile name. If you create matching
// Hermes profiles (hermes profile create JARVIS-MARKET …) they’re used directly;
// otherwise everything falls back to the sticky default profile.
export function hermesProfileFor(jarvisId) {
  return process.env[`HERMES_PROFILE_${jarvisId.replace(/-/g, '_')}`] || jarvisId || undefined
}
