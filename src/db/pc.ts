// ── PC control client (FILES + TERMINAL screens) ─────────────────────────────
// The browser drives real file-system + terminal operations through JARVIS-PC's
// control server (server/pc/server.mjs on :3003), Vite-proxied at `/pc`. Every
// op is a POST { op, ...args } → { ok, result }.
//
// DORMANT-SAFE: if the PC server is down, `pcReady` stays false and callers show
// an honest offline state instead of mock data — nothing throws.

const PC_BASE = (import.meta.env.VITE_PC_URL as string | undefined)?.trim() || '' // '' → same-origin /pc proxy

export interface DirEntry { name: string; dir: boolean; size: number; mtime: string | null }
export interface ListResult { dir: string; entries: DirEntry[] }
export interface ReadResult { file: string; content: string; truncated?: boolean }
export interface TerminalResult { cmd: string; code: number; stdout: string; stderr: string }

let ready = false
/** True once the PC control server has answered a health check. */
export function pcReady(): boolean { return ready }

/** Probe the PC server; flips `pcReady`. Safe on boot, never throws. */
export async function probePc(): Promise<boolean> {
  try {
    const res = await fetch(`${PC_BASE}/pc/health`, { headers: { accept: 'application/json' } })
    ready = res.ok
  } catch { ready = false }
  return ready
}

/** Invoke one PC op. Returns the `result` payload, or throws with the server error. */
export async function pcOp<T = unknown>(op: string, args: Record<string, unknown> = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${PC_BASE}/pc`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op, ...args }),
    })
  } catch {
    ready = false
    throw new Error('JARVIS-PC control server unreachable — start it: `node server/pc/server.mjs`')
  }
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`)
  ready = true
  return data.result as T
}

// ── Obsidian vault (Directive 1.11) ──────────────────────────────────────────
export interface VaultNoteRef { name: string; path: string; mtime: string | null }
export interface VaultGroup { folder: string; notes: VaultNoteRef[] }
export interface VaultTree { ok: boolean; root?: string; groups: VaultGroup[]; error?: string }
export interface VaultNote { ok: boolean; content?: string; via?: 'rest' | 'fs'; error?: string }

// ── self-update (Directive 1.13) ─────────────────────────────────────────────
export interface SelfUpdateResult {
  ok: boolean; runId?: string; summary?: string; changed?: string[]
  applied?: boolean; verified?: boolean; awaitingCommit?: boolean
  staged?: string[]; rolledBack?: boolean; step?: string; error?: string
  committed?: boolean; commit?: string; files?: string[]; pushed?: boolean
}

export const pc = {
  list: (dir?: string) => pcOp<ListResult>('list', dir ? { dir } : {}),
  read: (file: string) => pcOp<ReadResult>('read', { file }),
  terminal: (cmd: string) => pcOp<TerminalResult>('terminal', { cmd }),
  disk: () => pcOp<{ raw: string }>('disk'),
  // Obsidian vault (Directive 1.11) — real folders/notes + note content.
  vaultTree: () => pcOp<VaultTree>('vaultTree'),
  vaultRead: (p: string) => pcOp<VaultNote>('vaultRead', { path: p }),
  // Ask JARVIS to plan+stage (and, if armed server-side, apply+verify) a change.
  selfUpdate: (task: string, files?: string[]) => pcOp<SelfUpdateResult>('selfUpdate', { task, files }),
  // Operator-approved git commit of a verified run. approve MUST be true; never pushes.
  selfUpdateCommit: (runId: string, message?: string) =>
    pcOp<SelfUpdateResult>('selfUpdateCommit', { runId, approve: true, message }),
}
