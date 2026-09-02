// ── Model tier metadata (4-tier stack, all routed through Hermes Agent) ───────
// Reasoning is executed exclusively through the Hermes Agent framework (see
// hermesCli.mjs / daemon.mjs). This module carries the tier labelling used when
// generating profiles, for the HUD, and for complexity→tier routing. The actual
// provider auth/routing lives in the operator's Hermes Agent config — JARVIS only
// NAMES the models; Hermes reaches the providers.
//
//   Tier 5 CODE      Qwen2.5-Coder-32B  Apache-2.0, hosted free  — PineScript v5 + self-update
//   Tier 4 PRIMARY   DeepSeek-R1        MIT, hosted free         — heavy reasoning
//   Tier 3 SECONDARY gpt-oss-120b       Apache-2.0, hosted free  — structured/tool calls
//   Tier 2 TERTIARY  gpt-5.6-terra      provider: openai-codex   — fast/light cloud
//   Tier 1 OFFLINE   Qwen2.5 7B-instr   local Ollama (no net)    — full offline fallback
//     (ornith-1.0:9b from the directive does NOT exist in the Ollama registry — verified
//      session 14: 'pull model manifest: file does not exist'. Qwen2.5 7B is Apache-2.0,
//      real, and its Q4 build ~4.7GB fits the ~5.5-7GB free-RAM budget.)
//
// ZERO-COST MANDATE (operator directive, session 13): every cloud tier must be a
// 100% free open-weight model with a permissive licence. GLM-5.2 was REMOVED for
// this reason (paid/restrictive). DeepSeek-R1 is MIT; gpt-oss-120b and
// Qwen2.5-Coder-32B are Apache-2.0. Llama/Gemma are deliberately excluded — their
// community licences carry commercial restrictions and fail the mandate.
//
// WHY HOSTED, NOT LOCAL, FOR THE HEAVY TIERS: after Windows (~3.5GB), the Vega 7
// UMA reserve, the JARVIS runtime, the 115.6K-neuron SNN and the GLE, only ~5.5-7GB
// of the 16GB remains for weights. That is exactly one 9B Q4 build — which is why
// OFFLINE stays Ornith 1.0 9B. A 14B Q4 (~9GB) or gpt-oss-20b (MoE, ~12GB resident)
// would force the brain + GLE to be stopped, so heavy reasoning runs on free hosted
// endpoints at zero RAM cost instead.
//
// Higher tier number = more capable/heavier. Offline (1) is a fully-capable local
// 9B model selected when there is no internet (OFFLINE_MODE=1), so JARVIS keeps
// working end-to-end with zero connectivity. A 9B Q4 build (~5-6GB) fits 16GB RAM
// comfortably and is strong enough to drive every JARVIS profile on its own.
import 'dotenv/config'

// Back-compat: read the old MODEL_GLM/HERMES/GEMMA names as fallbacks so existing
// .env files keep working while the new MODEL_PRIMARY/SECONDARY/… names take over.
export const TIERS = {
  5: { name: 'code',      label: 'North Mini Code (free)', provider: process.env.PROVIDER_CODE || 'hermes-cloud',
       model: process.env.MODEL_CODE      || 'cohere/north-mini-code:free' },
  4: { name: 'primary',   label: 'Nemotron-3 Ultra 550B (free)',       provider: process.env.PROVIDER_PRIMARY || 'hermes-cloud',
       model: process.env.MODEL_PRIMARY   || process.env.MODEL_GLM    || 'nvidia/nemotron-3-ultra-550b-a55b:free' },
  3: { name: 'secondary', label: 'Nemotron-3 Super 120B (free)',      provider: process.env.PROVIDER_SECONDARY || 'opencode-zen',
       model: process.env.MODEL_SECONDARY || process.env.MODEL_HERMES || 'nvidia/nemotron-3-super-120b-a12b:free' },
  2: { name: 'tertiary',  label: 'MiniMax M3 (free)',     provider: process.env.PROVIDER_TERTIARY  || 'openai-codex',
       model: process.env.MODEL_TERTIARY  || process.env.MODEL_GEMMA  || 'minimax/minimax-m3:free' },
  1: { name: 'offline',   label: 'Qwen2.5 7B (offline)',   provider: 'ollama-local', offline: true,
       model: process.env.MODEL_OFFLINE   || 'qwen2.5:7b-instruct' },
}

// True when the operator has forced offline mode (no internet). When set, every
// task routes to the offline local model so JARVIS runs fully disconnected.
export function offlineMode() {
  return process.env.OFFLINE_MODE === '1'
}

// heuristic complexity score (0..1) — used to pick a tier/model for a task.
export function scoreComplexity(task) {
  const t = (task || '').toLowerCase()
  let s = Math.min(0.4, (task?.length || 0) / 2000)
  const heavy = ['analyze', 'strategy', 'backtest', 'validate', 'reason', 'multi-timeframe', 'monte carlo', 'plan', 'research', 'explain']
  const light = ['open', 'list', 'status', 'time', 'echo', 'toggle', 'ping', 'read']
  for (const w of heavy) if (t.includes(w)) s += 0.25
  for (const w of light) if (t.includes(w)) s -= 0.15
  if (/tool|json|schema|function/.test(t)) s = Math.max(s, 0.55)
  return Math.max(0, Math.min(1, s))
}

// Code-generation tasks are a DISTINCT workload from strategy reasoning: PineScript
// v5 (Directive 2.4.6) and the 1.13 self-update path are DSL/codegen problems where
// a dedicated coder materially outperforms a generalist reasoner. Detected by intent
// rather than by complexity score, since a short "write a pine script" is low-score
// but still belongs on the code tier.
export function isCodeTask(task) {
  return /pinescript|pine script|pine v5|write .*code|refactor|self-update|patch|diff|typescript|javascript|python|function|compile/i
    .test(task || '')
}

// Complexity → tier. Offline mode pins everything to the local model.
export function pickTier(task) {
  if (offlineMode()) return 1
  if (isCodeTask(task)) return 5   // codegen → Qwen2.5-Coder-32B (code)
  const s = scoreComplexity(task)
  if (s >= 0.6) return 4   // heavy → DeepSeek-R1 (primary)
  if (s >= 0.35) return 3  // structured/tool → gpt-oss-120b (secondary)
  return 2                 // fast/light → gpt-5.6-terra (tertiary)
}
