// ── Reasoning client — HERMES AGENT ONLY ─────────────────────────────────────
// Per operator directive: EVERYTHING is executed through the Hermes Agent
// framework. There is no Ollama path. The browser cannot spawn a CLI, so calls
// route browser → daemon bridge (POST /agent/chat, Vite proxies `/agent` → :3002)
// → the operator's `hermes` binary (isolated per-profile memory + tool loop).
// If the daemon is unreachable, we surface a clear error — we do NOT fall back.
//
// Point at a non-proxy daemon with VITE_AGENT_URL (e.g. http://localhost:3002).

const AGENT_URL = (import.meta.env.VITE_AGENT_URL as string) || '' // '' → same-origin /agent proxy

export interface ConverseArgs {
  profile: string                 // JARVIS profile id ('core','market',…)
  system: string                  // persona/system prompt
  user: string                    // operator's message
  onToken?: (t: string) => void
  signal?: AbortSignal
}

export interface ConverseResult {
  content: string
  backend: 'hermes'
}

/**
 * One Hermes turn via the daemon bridge. Hermes is one-shot (no token stream), so
 * the whole reply is delivered to onToken at once. Throws a clear error if the
 * Hermes daemon bridge is unreachable — there is no fallback backend.
 */
export async function converseAgent(a: ConverseArgs): Promise<ConverseResult> {
  let res: Response
  try {
    res = await fetch(`${AGENT_URL}/agent/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: a.signal,
      body: JSON.stringify({ profile: a.profile, text: a.user, system: a.system }),
    })
  } catch {
    throw new Error('Hermes daemon unreachable — start it: `USE_HERMES_CLI=1 node server/hermes/daemon.mjs`')
  }
  if (!res.ok) throw new Error(`Hermes bridge HTTP ${res.status}`)
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Hermes returned an error')
  const content = String(data.content || '').trim()
  if (content) a.onToken?.(content)
  return { content, backend: 'hermes' }
}
