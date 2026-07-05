// ── Backend-agnostic reasoning client ────────────────────────────────────────
// PRIMARY backend is the operator's installed **Hermes Agent** (full tool loop +
// per-profile memory), reached through the daemon bridge at POST /agent/chat
// (Vite proxies `/agent` → :3002). Ollama is kept ONLY as an automatic fallback
// so the operator still gets a reply if the daemon isn't running.
//
// Force a backend with VITE_AI_BACKEND = 'hermes' | 'ollama'. Point at a non-proxy
// daemon with VITE_AGENT_URL (e.g. http://localhost:3002).

import { chatOllama, type ChatMessage } from './ollama'

const BACKEND = (import.meta.env.VITE_AI_BACKEND as string) || 'hermes'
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
  backend: 'hermes' | 'ollama' | 'ollama-fallback'
}

// One Hermes turn via the daemon bridge. Hermes is one-shot (no token stream),
// so the whole reply is delivered to onToken at once. Throws on transport error.
async function chatHermes(a: ConverseArgs): Promise<string> {
  const res = await fetch(`${AGENT_URL}/agent/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal: a.signal,
    body: JSON.stringify({ profile: a.profile, text: a.user, system: a.system }),
  })
  if (!res.ok) throw new Error(`Hermes bridge HTTP ${res.status}`)
  const data = await res.json()
  if (!data.ok) throw new Error(data.error || 'Hermes returned an error')
  const content = String(data.content || '').trim()
  if (content) a.onToken?.(content)
  return content
}

export async function converseAgent(a: ConverseArgs): Promise<ConverseResult> {
  const messages: ChatMessage[] = [
    { role: 'system', content: a.system },
    { role: 'user', content: a.user },
  ]

  if (BACKEND === 'ollama') {
    return { content: await chatOllama(messages, { onToken: a.onToken, signal: a.signal }), backend: 'ollama' }
  }

  // Hermes primary → Ollama fallback (only if the bridge is unreachable).
  try {
    return { content: await chatHermes(a), backend: 'hermes' }
  } catch {
    const content = await chatOllama(messages, { onToken: a.onToken, signal: a.signal })
    return { content, backend: 'ollama-fallback' }
  }
}
