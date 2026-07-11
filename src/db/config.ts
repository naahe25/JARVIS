// ── Settings persistence client (Directive 1.12) ─────────────────────────────
// The browser cannot hold the Mongo URI, so SETTINGS Save POSTs the changed
// values to the Hermes daemon (`/config`, Vite-proxied → :3002), which persists
// to MongoDB Atlas `app_config` (+ a local HDD mirror) and republishes live
// slices onto the bus so running state updates with no reload.
//
// DORMANT-SAFE: if the daemon is unreachable the call resolves { ok:false } and
// the UI keeps the change in local store state — nothing throws.

const CONFIG_BASE = (import.meta.env.VITE_DB_URL as string | undefined)?.trim() || '' // '' → same-origin /config proxy

export interface SaveResult {
  ok: boolean
  persisted?: 'mongo+local' | 'local'
  error?: string
}

/** Persist a partial settings patch. Never throws. */
export async function saveConfig(patch: Record<string, unknown>): Promise<SaveResult> {
  try {
    const res = await fetch(`${CONFIG_BASE}/config`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    })
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
    return (await res.json()) as SaveResult
  } catch {
    return { ok: false, error: 'daemon unreachable' }
  }
}

/** Load the persisted config on boot (returns {} if unavailable). */
export async function loadConfig<T = Record<string, unknown>>(): Promise<T> {
  try {
    const res = await fetch(`${CONFIG_BASE}/config`, { headers: { accept: 'application/json' } })
    if (!res.ok) return {} as T
    const data = await res.json()
    return (data?.config ?? {}) as T
  } catch {
    return {} as T
  }
}
