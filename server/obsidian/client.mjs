// ── Obsidian Local REST API client (:27124) ─────────────────────────────────
// Unified memory/knowledge-graph backbone. Writes notes into the JARVIS vault
// structure. Requires the "Local REST API" community plugin enabled in Obsidian
// with an API key (Settings → Local REST API). Set OBSIDIAN_API_KEY in .env.
// Degrades to a no-op (logs a hint) if the plugin isn't reachable.
import 'dotenv/config'
import { INTEG } from '../integrations.mjs'

const BASE = INTEG.obsidianUrl // https on 27124 by default; http mirror also offered by plugin
const KEY = INTEG.obsidianKey

async function req(method, p, body) {
  if (!KEY) return { ok: false, skipped: true, hint: 'set OBSIDIAN_API_KEY' }
  try {
    const res = await fetch(`${BASE}${p}`, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, 'content-type': 'text/markdown' },
      body,
    })
    return { ok: res.ok, status: res.status }
  } catch (e) { return { ok: false, error: String(e.message) } }
}

// append to a note, creating parent folders implicitly (vault path form)
export async function appendNote(vaultPath, markdown) {
  return req('POST', `/vault/${encodeURI(vaultPath)}`, markdown)
}

export async function putNote(vaultPath, markdown) {
  return req('PUT', `/vault/${encodeURI(vaultPath)}`, markdown)
}

// read a note's full markdown back (used by the memory recall layer). Returns
// { ok, content } — { ok:false } if Obsidian is unreachable or the note is absent,
// so callers transparently fall back to the local memory mirror.
export async function readNote(vaultPath) {
  if (!KEY) return { ok: false, skipped: true, hint: 'set OBSIDIAN_API_KEY' }
  try {
    const res = await fetch(`${BASE}/vault/${encodeURI(vaultPath)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${KEY}`, accept: 'text/markdown' },
    })
    if (!res.ok) return { ok: false, status: res.status }
    return { ok: true, content: await res.text() }
  } catch (e) { return { ok: false, error: String(e.message) } }
}

const stamp = () => new Date().toISOString()

export const VAULT = {
  CORE: 'JARVIS/CORE.md',
  market: 'JARVIS/MarketAnalysis.md',
  strategies: 'JARVIS/Strategies.md',
  signals: 'JARVIS/Signals.md',
  backtest: 'JARVIS/Backtest.md',
  pinescript: 'JARVIS/PineScript.md',
  news: 'JARVIS/News.md',
  taskHistory: 'JARVIS/TaskHistory.md',
  research: 'JARVIS/Research.md',
  germany: 'JARVIS/Germany.md',
  memory: 'JARVIS/Memory.md',
  brainState: 'JARVIS/BrainState.md',
  genetics: 'JARVIS/Genetics.md',
  behaviorProfile: 'JARVIS/BehaviorProfile.md',
}

export const appendTaskHistory = (text) => appendNote(VAULT.taskHistory, `- ${stamp()} — ${text}\n`)
export const appendSignal = (s) =>
  appendNote(VAULT.signals, `- ${stamp()} — **${s.direction} ${s.symbol}** entry ${s.entry} TP ${s.tp} SL ${s.sl} RR ${s.rr} acc ${s.accuracy}% → ${s.status ?? 'ACTIVE'}\n`)

// Directive 2.3.3 / 3.10 — Vibe-Trading analyze_trade_journal output → the
// JARVIS/BehaviorProfile node cluster (Neuro-Symbolic graph + PERFORMANCE card).
const _fmt = (v) => (v == null ? '—' : typeof v === 'number' ? `${(v * 100).toFixed(0)}%` : String(v))
export const appendBehaviorProfile = (bp) =>
  appendNote(VAULT.behaviorProfile,
    `- ${stamp()} — disposition ${_fmt(bp.disposition)} · overtrading ${_fmt(bp.overtrading)} · ` +
    `momentum-chasing ${_fmt(bp.momentumChasing)} · anchoring ${_fmt(bp.anchoring)} · ` +
    `win-rate ${_fmt(bp.winRate)} · holding-days ${bp.holdingDays ?? '—'}\n`)
