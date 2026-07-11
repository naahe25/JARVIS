// ── DB access (MongoDB Atlas, via the Hermes daemon) ─────────────────────────
// The browser cannot (and must not) hold a MongoDB driver or the connection
// string. So the frontend reads through the daemon's REST endpoints (proxied at
// `/db/*` → :3002) and receives realtime updates over the existing bus WS
// (:8787) fed by MongoDB Change Streams (server/db.mjs).
//
// DORMANT-SAFE: `dbReady` starts false and flips true only after `probeDb()`
// confirms the daemon reports a live Mongo connection. Until then every reader
// returns empty and the UI runs on the simulation engine — nothing breaks before
// `MONGODB_URI` is set.

const DB_BASE = (import.meta.env.VITE_DB_URL as string | undefined)?.trim() || '' // '' → same-origin /db proxy

let ready = false

/** True once the daemon has confirmed a live MongoDB connection. */
export function dbReady(): boolean {
  return ready
}

/** GET a daemon DB endpoint; returns parsed JSON or null (never throws). */
export async function dbGet<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${DB_BASE}/db${path}`, { headers: { accept: 'application/json' } })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

/**
 * One-time probe: ask the daemon whether Mongo is connected. Flips `dbReady`.
 * Safe to call on boot; returns the resolved readiness.
 */
export async function probeDb(): Promise<boolean> {
  const health = await dbGet<{ ok?: boolean; mongo?: boolean }>('/health')
  ready = Boolean(health?.mongo)
  if (!ready && import.meta.env.DEV) {
    console.info('[db] MongoDB not connected — running on the simulation engine. ' +
      'Set MONGODB_URI for the Hermes daemon and restart it to go live.')
  }
  return ready
}
