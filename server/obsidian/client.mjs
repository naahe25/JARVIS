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

// ── vault read (Directive 1.11 — RESEARCH screen reads the REAL vault) ────────
// The vault files live on disk (OneDrive, per Directive 2.7), so we read them
// straight from the filesystem: always available even when Obsidian isn't running
// or the REST plugin is off. REST is preferred for single-note reads when up
// (picks up unsaved buffer edits), with a transparent filesystem fallback.
import fs from 'node:fs'
import path from 'node:path'
// INTEG is already imported at the top of this file (for BASE/KEY).

const VAULT_ROOT = () => INTEG.vaultPath

// Walk the vault into { folder, notes[] } groups (one level of folders under root,
// plus the root's own notes). Markdown only; hidden/.obsidian dirs skipped.
export function vaultTree() {
  const root = VAULT_ROOT()
  if (!root || !fs.existsSync(root)) return { ok: false, error: 'vault path not found', groups: [] }
  const groups = []
  const rootNotes = []
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const full = path.join(root, e.name)
    if (e.isDirectory()) {
      const notes = []
      const walk = (d, rel) => {
        for (const c of fs.readdirSync(d, { withFileTypes: true })) {
          if (c.name.startsWith('.')) continue
          const cf = path.join(d, c.name)
          const cr = rel ? `${rel}/${c.name}` : c.name
          if (c.isDirectory()) walk(cf, cr)
          else if (c.name.toLowerCase().endsWith('.md')) {
            let mtime = null; try { mtime = fs.statSync(cf).mtime } catch {}
            notes.push({ name: c.name.replace(/\.md$/i, ''), path: `${e.name}/${cr}`, mtime })
          }
        }
      }
      walk(full, '')
      if (notes.length) groups.push({ folder: e.name, notes })
    } else if (e.name.toLowerCase().endsWith('.md')) {
      let mtime = null; try { mtime = fs.statSync(full).mtime } catch {}
      rootNotes.push({ name: e.name.replace(/\.md$/i, ''), path: e.name, mtime })
    }
  }
  if (rootNotes.length) groups.unshift({ folder: '(root)', notes: rootNotes })
  return { ok: true, root, groups }
}

// Read one note by vault-relative path. Tries the REST API first (live buffer),
// falls back to the filesystem. Path is confined to the vault root (no escape).
export async function vaultRead(vaultPath) {
  const rest = await readNote(vaultPath)
  if (rest.ok) return { ok: true, content: rest.content, via: 'rest' }
  const root = VAULT_ROOT()
  const full = path.resolve(root, vaultPath)
  if (!full.startsWith(path.resolve(root))) return { ok: false, error: 'path escapes vault' }
  try {
    if (!fs.existsSync(full)) return { ok: false, error: 'note not found' }
    return { ok: true, content: fs.readFileSync(full, 'utf8'), via: 'fs' }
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
  brainConcepts: 'JARVIS/BrainConcepts.md',
  genetics: 'JARVIS/Genetics.md',
  behaviorProfile: 'JARVIS/BehaviorProfile.md',
}

export const appendTaskHistory = (text) => appendNote(VAULT.taskHistory, `- ${stamp()} — ${text}\n`)

// Directive 2.3.3 (v3, separation ruling) — ONE-WAY concept export journal.
// The SNN publishes jarvis.brain.concept when a pattern persists; this writes it
// into the vault so the operator can read what the brain learned. Fire-and-forget
// only — the brain never reads the vault back, and nothing blocks on this write.
export const appendBrainConcept = (c) =>
  appendNote(VAULT.brainConcepts,
    `- ${stamp()} — **${c.label}** persisted (step ${c.step ?? '—'}, pred-err ${c.prediction_error ?? '—'})\n`)
export const appendSignal = (s) =>
  appendNote(VAULT.signals, `- ${stamp()} — **${s.direction} ${s.symbol}** entry ${s.entry} TP ${s.tp} SL ${s.sl} RR ${s.rr} acc ${s.accuracy}% → ${s.status ?? 'ACTIVE'}\n`)

// Directive 2.8 — Genetic Learning Engine all-time-best chromosome → the
// JARVIS/Genetics node. `e` is the jarvis.gle.elite payload
// { generation, fitness, win_rate, profit_factor, max_drawdown, genome }.
const _pct = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '—')
const _num = (v, d = 3) => (Number.isFinite(v) ? Number(v).toFixed(d) : '—')
export const appendElite = (e) =>
  appendNote(VAULT.genetics,
    `- ${stamp()} — **gen ${e.generation ?? '—'}** · fitness ${_num(e.fitness)} · ` +
    `win-rate ${_pct(e.win_rate)} · PF ${_num(e.profit_factor, 2)} · ` +
    `max-DD ${_pct(e.max_drawdown)}` +
    (e.genome ? `\n    - genome: \`${JSON.stringify(e.genome)}\`` : '') + '\n')

// Directive 2.3.3 / 3.10 — Vibe-Trading analyze_trade_journal output → the
// JARVIS/BehaviorProfile node cluster (Neuro-Symbolic graph + PERFORMANCE card).
const _fmt = (v) => (v == null ? '—' : typeof v === 'number' ? `${(v * 100).toFixed(0)}%` : String(v))
export const appendBehaviorProfile = (bp) =>
  appendNote(VAULT.behaviorProfile,
    `- ${stamp()} — disposition ${_fmt(bp.disposition)} · overtrading ${_fmt(bp.overtrading)} · ` +
    `momentum-chasing ${_fmt(bp.momentumChasing)} · anchoring ${_fmt(bp.anchoring)} · ` +
    `win-rate ${_fmt(bp.winRate)} · holding-days ${bp.holdingDays ?? '—'}\n`)
