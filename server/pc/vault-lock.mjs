// ── Single-writer vault lock (Directive 2.7 · conflict handling) ────────────
// Because a laptop and a desktop could both run a JARVIS instance against the
// same OneDrive-synced vault, JARVIS-CORE enforces one writer. We drop a small
// `.jarvis-active-instance` file in the vault root holding this machine's
// hostname + timestamp. If another instance starts and finds a lock < 5 min old
// from a DIFFERENT hostname, it opens read-only and the operator is alerted,
// rather than risking a OneDrive "conflicted copy" from simultaneous edits.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { INTEG } from '../integrations.mjs'

const STALE_MS = 5 * 60 * 1000 // a lock older than this is considered abandoned
const lockPath = () => path.join(INTEG.vaultPath, '.jarvis-active-instance')

function readLock() {
  try { return JSON.parse(fs.readFileSync(lockPath(), 'utf8')) } catch { return null }
}

function writeLock() {
  const p = lockPath()
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, JSON.stringify(
    { hostname: os.hostname(), pid: process.pid, timestamp: new Date().toISOString() }, null, 2))
}

// Try to become the active writer. Returns { ok, readOnly, holder, reason }.
// ok:true  → we hold the lock and may write.
// ok:false → another live instance holds it; caller should stay read-only.
export function acquireVaultLock() {
  const me = os.hostname()
  const cur = readLock()
  if (cur && cur.hostname && cur.hostname !== me) {
    const age = Date.now() - Date.parse(cur.timestamp || 0)
    if (Number.isFinite(age) && age < STALE_MS) {
      return { ok: false, readOnly: true, holder: cur.hostname,
        reason: `vault is locked by "${cur.hostname}" (${Math.round(age / 1000)}s ago) — opening read-only to avoid a OneDrive sync conflict` }
    }
    // stale or different-but-old lock → we may take over
  }
  try { writeLock(); return { ok: true, readOnly: false, holder: me } }
  catch (e) { return { ok: false, readOnly: true, error: String(e.message) } }
}

// Refresh our own timestamp during a long-running writer (call periodically).
export function refreshVaultLock() {
  const cur = readLock()
  if (cur && cur.hostname && cur.hostname !== os.hostname()) return false
  try { writeLock(); return true } catch { return false }
}

// Release the lock if we own it.
export function releaseVaultLock() {
  const cur = readLock()
  if (cur && cur.hostname === os.hostname()) { try { fs.rmSync(lockPath()) } catch {} }
}
