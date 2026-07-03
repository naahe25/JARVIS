// ── LLM Router ──────────────────────────────────────────────────────────────
// Three-tier model stack, routed by task complexity:
//   GLM-5.2 (Ollama cloud tag)  — heavy reasoning, 744B, 1M ctx      [tier 3]
//   Hermes 4 14B (local Q4_K_M) — structured tool calls, offline     [tier 2]
//   Gemma4 12B (local)          — fast lightweight tasks             [tier 1]
// Each task is scored 0..1 and assigned the correct tier automatically.
import 'dotenv/config'

const OLLAMA = process.env.OLLAMA_URL || 'http://localhost:11434'

// Tier models. Defaults fall back to the model actually installed on this
// machine (qwen2.5:7b) so the stack answers out-of-the-box; set MODEL_GLM /
// MODEL_HERMES / MODEL_GEMMA in .env once you pull the full-spec models.
const INSTALLED = process.env.MODEL_INSTALLED || 'qwen2.5:7b'
export const TIERS = {
  1: { name: 'gemma', model: process.env.MODEL_GEMMA || INSTALLED },
  2: { name: 'hermes', model: process.env.MODEL_HERMES || INSTALLED },
  3: { name: 'glm', model: process.env.MODEL_GLM || INSTALLED },
}

// heuristic complexity score for routing
export function scoreComplexity(task) {
  const t = (task || '').toLowerCase()
  let s = Math.min(0.4, (task?.length || 0) / 2000)
  const heavy = ['analyze', 'strategy', 'backtest', 'validate', 'reason', 'multi-timeframe', 'monte carlo', 'plan', 'research', 'explain']
  const light = ['open', 'list', 'status', 'time', 'echo', 'toggle', 'ping', 'read']
  for (const w of heavy) if (t.includes(w)) s += 0.25
  for (const w of light) if (t.includes(w)) s -= 0.15
  if (/tool|json|schema|function/.test(t)) s = Math.max(s, 0.55) // structured → Hermes
  return Math.max(0, Math.min(1, s))
}

export function pickTier(task, { forceOffline = false } = {}) {
  const s = scoreComplexity(task)
  if (forceOffline) return s > 0.55 ? 2 : 1
  if (s >= 0.6) return 3
  if (s >= 0.35) return 2
  return 1
}

// call Ollama's chat API; falls back to a stub reply if Ollama isn't running
export async function generate({ system, prompt, tier, format }) {
  const { model } = TIERS[tier] || TIERS[2]
  try {
    const res = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: format || undefined,
        messages: [
          ...(system ? [{ role: 'system', content: system }] : []),
          { role: 'user', content: prompt },
        ],
      }),
    })
    if (!res.ok) throw new Error(`ollama ${res.status}`)
    const data = await res.json()
    return { ok: true, model, tier, content: data.message?.content ?? '' }
  } catch (e) {
    return {
      ok: false, model, tier, offline: true,
      content: `[${model} offline: ${e.message}] — pull the model with \`ollama pull ${model}\` and start Ollama.`,
    }
  }
}
