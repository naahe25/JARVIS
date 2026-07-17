// ── Long-term memory store (Directive 1.7 / 2.7) ────────────────────────────
// A compact, always-on memory the daemon recalls from on every operator turn and
// writes new facts into. This is the TOKEN-SAVING layer: instead of the frontend
// re-sending heavy context each turn, the daemon injects a short, RELEVANT digest
// of remembered facts (a few lines), so prompts stay small while JARVIS still
// "remembers" prior sessions.
//
// Backing:
//   • Obsidian JARVIS/Memory.md — the durable, human-readable vault node (2.7),
//     appended as the operator/agents learn things, and read back on boot.
//   • A local JSON mirror (D:/BrainState/memory.json or ./.jarvis-memory.json) —
//     the source of truth for recall and the OFFLINE store, so memory works with
//     ZERO internet / no Obsidian plugin. Obsidian is the mirror, not the master.
//
// Recall is deterministic keyword/overlap scoring — no embeddings (the 16GB
// machine has no RAM headroom for a vector model), no network. Cheap and stable.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import 'dotenv/config'
import { INTEG } from '../integrations.mjs'
import { appendNote, readNote, VAULT } from '../obsidian/client.mjs'

// Local mirror path: prefer the HDD brain dir (persists with the rest of the
// brain state); fall back to the project dir if that drive isn't present.
function mirrorPath() {
  const hdd = INTEG.hddPath
  try { if (hdd && fs.existsSync(hdd)) return path.join(hdd, 'memory.json') } catch {}
  try {
    const dir = path.join(os.homedir(), '.jarvis')
    fs.mkdirSync(dir, { recursive: true })
    return path.join(dir, 'memory.json')
  } catch { return path.join(process.cwd(), '.jarvis-memory.json') }
}
const MIRROR = mirrorPath()
const MAX_MEMORIES = Number(process.env.MEMORY_MAX || 2000) // hard cap; oldest low-weight pruned
const RECALL_K = Number(process.env.MEMORY_RECALL_K || 5)   // memories injected per turn
const stamp = () => new Date().toISOString()

// { id, at, profile, kind, text, tags[], weight }  — one fact per entry.
let MEM = []
let loaded = false

function loadMirror() {
  try {
    if (fs.existsSync(MIRROR)) {
      const raw = JSON.parse(fs.readFileSync(MIRROR, 'utf8'))
      if (Array.isArray(raw?.memories)) MEM = raw.memories
    }
  } catch { /* corrupt mirror → start clean, don't crash the daemon */ MEM = [] }
  loaded = true
}
function saveMirror() {
  try {
    fs.mkdirSync(path.dirname(MIRROR), { recursive: true })
    fs.writeFileSync(MIRROR, JSON.stringify({ version: 1, savedAt: stamp(), memories: MEM }, null, 0))
  } catch { /* mirror is best-effort; Obsidian still has the durable copy */ }
}

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'is', 'it', 'for', 'on', 'with', 'boss', 'jarvis', 'you', 'your', 'my', 'me', 'i', 'that', 'this', 'be', 'are', 'was', 'at', 'as', 'by', 'from', 'do', 'can', 'will', 'what', 'how', 'please'])
function tokenize(s) {
  return (String(s || '').toLowerCase().match(/[a-z0-9][a-z0-9_.:-]{1,}/g) || []).filter((w) => !STOP.has(w))
}

// Deterministic keyword-overlap recall. Scores each memory against the query by
// shared significant tokens, biased by the memory's weight and gently by recency,
// and returns the top-K. Same-profile memories get a small boost.
export function recall(query, { profile, k = RECALL_K } = {}) {
  if (!loaded) loadMirror()
  const q = new Set(tokenize(query))
  if (!q.size || !MEM.length) return []
  const now = Date.now()
  const scored = MEM.map((m) => {
    const toks = new Set(tokenize(`${m.text} ${(m.tags || []).join(' ')}`))
    let overlap = 0
    for (const t of q) if (toks.has(t)) overlap++
    if (!overlap) return { m, score: 0 }
    const ageDays = Math.max(0, (now - new Date(m.at).getTime()) / 86_400_000)
    const recency = 1 / (1 + ageDays / 30)          // ~half-weight after a month
    const sameProfile = profile && m.profile === profile ? 1.25 : 1
    const score = overlap * (m.weight || 1) * (0.6 + 0.4 * recency) * sameProfile
    return { m, score }
  }).filter((x) => x.score > 0)
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, k).map((x) => x.m)
}

// A compact prompt block from recalled memories — the string injected into the
// Hermes turn. Empty string when nothing relevant, so short chats stay cheap.
export function recallDigest(query, opts = {}) {
  const hits = recall(query, opts)
  if (!hits.length) return ''
  const lines = hits.map((m) => `- ${m.text}`).join('\n')
  return `Relevant memory (recalled, treat as known context — do not repeat verbatim):\n${lines}`
}

// Remember a new fact. De-dupes on identical text (bumps weight instead of
// duplicating), mirrors to disk immediately, and appends to Obsidian JARVIS/Memory.
export async function remember(text, { profile = null, kind = 'fact', tags = [], weight = 1 } = {}) {
  if (!loaded) loadMirror()
  const clean = String(text || '').trim()
  if (!clean) return { ok: false, error: 'empty' }
  const dup = MEM.find((m) => m.text === clean && m.profile === profile)
  if (dup) { dup.weight = (dup.weight || 1) + 1; dup.at = stamp(); saveMirror(); return { ok: true, deduped: true, id: dup.id } }
  const id = `mem_${Date.now().toString(36)}_${MEM.length}`
  MEM.push({ id, at: stamp(), profile, kind, text: clean, tags, weight })
  if (MEM.length > MAX_MEMORIES) {
    // prune the lowest-weight, oldest entries to stay under the cap
    MEM.sort((a, b) => (b.weight || 1) - (a.weight || 1) || new Date(b.at) - new Date(a.at))
    MEM = MEM.slice(0, MAX_MEMORIES)
  }
  saveMirror()
  // durable, human-readable copy in the vault (best-effort; no-op if Obsidian down)
  const tagStr = tags.length ? ` #${tags.join(' #')}` : ''
  appendNote(VAULT.memory, `- ${stamp()} — [${profile || 'GLOBAL'}·${kind}] ${clean}${tagStr}\n`).catch(() => {})
  return { ok: true, id }
}

// Boot recall: re-hydrate the local mirror from Obsidian JARVIS/Memory.md if the
// mirror is empty (e.g. first run on a fresh machine but an existing vault). Parses
// the "- <iso> — [PROFILE·kind] text #tags" line format written by remember().
export async function hydrateFromVault() {
  if (!loaded) loadMirror()
  if (MEM.length) return { ok: true, source: 'mirror', count: MEM.length }
  const r = await readNote(VAULT.memory)
  if (!r.ok || !r.content) return { ok: false, source: 'none', count: 0 }
  const re = /^- (\S+) — \[([^\]·]+)·([^\]]+)\]\s+(.*)$/
  for (const line of r.content.split(/\r?\n/)) {
    const mt = line.match(re)
    if (!mt) continue
    const [, at, prof, kind, rest] = mt
    const tags = (rest.match(/#[\w-]+/g) || []).map((t) => t.slice(1))
    const text = rest.replace(/\s*#[\w-]+/g, '').trim()
    if (text) MEM.push({ id: `mem_h_${MEM.length}`, at, profile: prof === 'GLOBAL' ? null : prof, kind, text, tags, weight: 1 })
  }
  saveMirror()
  return { ok: true, source: 'vault', count: MEM.length }
}

export function stats() {
  if (!loaded) loadMirror()
  return { count: MEM.length, mirror: MIRROR, cap: MAX_MEMORIES }
}
