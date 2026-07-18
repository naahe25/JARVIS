// ── Vault size-check (Directive 2.7 · OneDrive Storage Conservation Rule) ────
// The JARVIS vault lives in OneDrive's free 5GB tier, so every note must stay
// pure text (Markdown/JSON-in-code-block). Binaries belong on the local HDD
// (INTEG.assetsPath, outside OneDrive), referenced from a note by path only.
//
// This module audits that discipline. At every 500-NOTE MILESTONE or WEEKLY
// (whichever comes first) it:
//   1. Walks the vault, summing byte size and counting notes (.md).
//   2. Flags any note that embeds binary — a base64 data-URI, an Obsidian
//      ![[embed]] of a binary file, or a stray binary file inside the vault.
//   3. If total size crosses the 200MB SOFT-WARNING threshold (or the offending
//      notes list is non-empty), emits a verbal alert on the bus so the operator
//      hears it, and returns a structured report.
//
//   node server/pc/vault-size.mjs            # one audit, prints a report
//   node server/pc/vault-size.mjs --watch    # audit now, then every VAULT_SIZE_EVERY_MIN
//
// Env: OBSIDIAN_VAULT_PATH, VAULT_SIZE_WARN_MB (default 200),
//      VAULT_QUOTA_MB (default 5120 = 5GB), VAULT_SIZE_EVERY_MIN (default 10080
//      = weekly), VAULT_NOTE_MILESTONE (default 500).
import fs from 'node:fs'
import path from 'node:path'
import { INTEG } from '../integrations.mjs'

const VAULT = INTEG.vaultPath
const WARN_MB = Number(process.env.VAULT_SIZE_WARN_MB || 200)
const QUOTA_MB = Number(process.env.VAULT_QUOTA_MB || 5120)
const EVERY_MIN = Number(process.env.VAULT_SIZE_EVERY_MIN || 10080) // weekly
const NOTE_MILESTONE = Number(process.env.VAULT_NOTE_MILESTONE || 500)
const MB = 1024 * 1024

// Binary-ish extensions that must NOT live inside the OneDrive vault (they go to
// INTEG.assetsPath). Matches the scan.mjs BINARY_EXT list for consistency.
const BINARY_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp',
  '.mp4', '.mkv', '.mov', '.mp3', '.wav', '.zip', '.7z', '.rar', '.docx', '.xlsx', '.pptx'])
// Dirs inside the vault we don't audit for "notes" (Obsidian internals, the
// Graphify export, and the git dir if the vault is under version control).
const SKIP_DIRS = new Set(['.obsidian', '.git', '.trash'])
// A note "embeds binary" if it contains a base64 data URI or an embed of a
// binary file — both of which would bloat the text-only vault.
const DATA_URI_RE = /data:[^;]+;base64,/i
const BINARY_EMBED_RE = /!\[\[[^\]]+\.(?:png|jpe?g|gif|webp|bmp|pdf|mp4|mkv|mov|mp3|wav|zip|7z|rar|docx|xlsx|pptx)\b/i

// Walk the vault collecting size, note count, and policy violations.
function auditTree(dir, acc) {
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name.toLowerCase())) continue
      auditTree(full, acc)
      continue
    }
    if (!e.isFile()) continue
    let size = 0
    try { size = fs.statSync(full).size } catch {}
    acc.bytes += size
    const rel = path.relative(VAULT, full)
    const ext = path.extname(e.name).toLowerCase()

    // A stray binary file living inside the vault is itself a violation.
    if (BINARY_EXT.has(ext)) {
      acc.binaryFiles.push({ note: rel, kind: 'binary-file', bytes: size })
      continue
    }
    if (ext !== '.md') continue
    acc.notes += 1
    // Scan note text for embedded binary (data URIs / binary embeds).
    try {
      const text = fs.readFileSync(full, 'utf8')
      if (DATA_URI_RE.test(text)) acc.offenders.push({ note: rel, kind: 'base64-data-uri', bytes: size })
      else if (BINARY_EMBED_RE.test(text)) acc.offenders.push({ note: rel, kind: 'binary-embed', bytes: size })
    } catch {}
  }
}

// Run one audit. Returns a structured report; does NOT alert on its own.
export function auditVaultSize() {
  const acc = { bytes: 0, notes: 0, offenders: [], binaryFiles: [] }
  if (!fs.existsSync(VAULT)) {
    return { ok: false, error: `vault not found at ${VAULT}`, notes: 0, sizeMB: 0 }
  }
  auditTree(VAULT, acc)
  const sizeMB = acc.bytes / MB
  const flagged = [...acc.binaryFiles, ...acc.offenders]
  const overSoftLimit = sizeMB >= WARN_MB
  return {
    ok: true,
    vault: VAULT,
    notes: acc.notes,
    sizeMB: Number(sizeMB.toFixed(2)),
    warnMB: WARN_MB,
    quotaMB: QUOTA_MB,
    pctOfQuota: Number(((sizeMB / QUOTA_MB) * 100).toFixed(1)),
    overSoftLimit,
    flagged,
    // A warning is warranted if we crossed the soft size limit OR any note
    // violates the text-only rule (binary inside the OneDrive vault).
    warn: overSoftLimit || flagged.length > 0,
  }
}

// Human-readable alert line (used both for console + the verbal say()).
function alertText(r) {
  const parts = []
  if (r.overSoftLimit)
    parts.push(`Boss, the vault is ${r.sizeMB} megabytes, past the ${r.warnMB} megabyte soft limit (${r.pctOfQuota} percent of the OneDrive quota).`)
  if (r.flagged.length)
    parts.push(`${r.flagged.length} note${r.flagged.length === 1 ? '' : 's'} embed binary data and should be moved to the local assets folder to keep the vault text-only.`)
  return parts.join(' ')
}

// Run an audit and, if warranted, emit a verbal alert on the bus. `bus` is the
// optional makeBus()-style object ({ publish }); when absent we only log.
export function checkVaultSize(bus = null) {
  const r = auditVaultSize()
  if (!r.ok) { console.error(`[vault-size] ${r.error}`); return r }
  console.log(`[vault-size] ${r.notes} notes · ${r.sizeMB}MB · ${r.pctOfQuota}% of ${r.quotaMB}MB quota` +
    (r.flagged.length ? ` · ${r.flagged.length} text-only violation(s)` : ' · text-only OK'))
  if (r.warn) {
    const text = alertText(r)
    console.warn(`[vault-size] WARN: ${text}`)
    for (const f of r.flagged) console.warn(`[vault-size]   flagged: ${f.note} (${f.kind})`)
    if (bus?.publish) {
      bus.publish('jarvis.voice.say', { text })
      bus.publish('jarvis.vault.size', r)
    }
  }
  return r
}

// Milestone-aware scheduler: caller passes the current note count each time it
// grows; we only run a full audit when a 500-note milestone is crossed. The
// timer covers the "or weekly, whichever first" half of the rule.
let lastMilestone = 0
export function maybeCheckOnMilestone(noteCount, bus = null) {
  const milestone = Math.floor(noteCount / NOTE_MILESTONE)
  if (milestone > lastMilestone) {
    lastMilestone = milestone
    return checkVaultSize(bus)
  }
  return null
}

// Start the weekly timer (returns the interval handle so callers can clear it).
export function startVaultSizeWatch(bus = null) {
  checkVaultSize(bus)
  const h = setInterval(() => checkVaultSize(bus), EVERY_MIN * 60 * 1000)
  // seed the milestone tracker from the current count so we don't double-fire
  const r = auditVaultSize()
  if (r.ok) lastMilestone = Math.floor(r.notes / NOTE_MILESTONE)
  return h
}

// ── CLI entry ────────────────────────────────────────────────────────────────
const isMain = path.resolve(process.argv[1] || '') === path.resolve(new URL(import.meta.url).pathname.replace(/^\//, ''))
  || (process.argv[1] || '').endsWith('vault-size.mjs')
if (isMain) {
  const watch = process.argv.includes('--watch')
  if (watch) {
    // Connect the real bus so a soft-limit/violation alert reaches voice + UI.
    const { makeBus } = await import('../hermes/nats.mjs')
    const bus = await makeBus()
    console.log(`[vault-size] watch mode — audit now, then every ${EVERY_MIN} min (${(EVERY_MIN / 1440).toFixed(1)} days)`)
    startVaultSizeWatch(bus)
  } else {
    const r = checkVaultSize(null)
    process.exit(r.ok ? 0 : 1)
  }
}
