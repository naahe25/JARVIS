// ── Browser → Ollama streaming client ────────────────────────────────────────
// Talks to the local Ollama chat API. In dev the request goes through Vite's
// `/ollama` proxy (see vite.config.ts) so there's no CORS. Override the base with
// VITE_OLLAMA_URL (e.g. a direct http://host:11434) and the model with
// VITE_OLLAMA_MODEL.

const BASE = (import.meta.env.VITE_OLLAMA_URL as string) || '/ollama'
export const DEFAULT_MODEL = (import.meta.env.VITE_OLLAMA_MODEL as string) || 'qwen2.5:7b'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOpts {
  model?: string
  onToken?: (token: string) => void
  signal?: AbortSignal
  temperature?: number
  numPredict?: number
}

/**
 * Stream a chat completion from Ollama. Calls `onToken` with each text delta and
 * resolves with the full assembled reply. Throws on transport / HTTP errors so the
 * caller can surface a clear "Ollama unreachable" message.
 */
export async function chatOllama(messages: ChatMessage[], opts: ChatOpts = {}): Promise<string> {
  const { model = DEFAULT_MODEL, onToken, signal, temperature = 0.6, numPredict = 220 } = opts

  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: true,
      messages,
      options: { temperature, num_predict: numPredict },
    }),
  })

  if (!res.ok || !res.body) throw new Error(`Ollama HTTP ${res.status}`)

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''

  // Ollama streams newline-delimited JSON objects: {message:{content}, done}.
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (!line) continue
      let obj: any
      try { obj = JSON.parse(line) } catch { continue }
      if (obj.error) throw new Error(String(obj.error))
      const tok: string = obj.message?.content ?? ''
      if (tok) { full += tok; onToken?.(tok) }
      if (obj.done) return full
    }
  }
  return full
}

/** Quick reachability check for the mic/AI hardware panel. */
export async function ollamaOnline(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/tags`, { signal })
    return res.ok
  } catch {
    return false
  }
}
