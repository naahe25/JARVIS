// ── Model tier metadata (4-tier stack, all routed through Hermes Agent) ───────
// Reasoning is executed exclusively through the Hermes Agent framework (see
// hermesCli.mjs / daemon.mjs). This module carries the tier labelling used when
// generating profiles, for the HUD, and for complexity→tier routing. The actual
// provider auth/routing lives in the operator's Hermes Agent config — JARVIS only
// NAMES the models; Hermes reaches the providers.
//
//   Tier 4 PRIMARY   GLM-5.2            cloud (Hermes gateway)   — heavy reasoning
//   Tier 3 SECONDARY DeepSeek v4 Flash  provider: opencode-zen   — structured/tool (free)
//   Tier 2 TERTIARY  gpt-5.6-terra      provider: openai-codex   — fast/light cloud
//   Tier 1 OFFLINE   Ornith 1.0 (9B)    local Ollama (no net)    — full offline fallback
//
// Higher tier number = more capable/heavier. Offline (1) is a fully-capable local
// 9B model selected when there is no internet (OFFLINE_MODE=1), so JARVIS keeps
// working end-to-end with zero connectivity. A 9B Q4 build (~5-6GB) fits 16GB RAM
// comfortably and is strong enough to drive every JARVIS profile on its own.
import 'dotenv/config'

// Back-compat: read the old MODEL_GLM/HERMES/GEMMA names as fallbacks so existing
// .env files keep working while the new MODEL_PRIMARY/SECONDARY/… names take over.
export const TIERS = {
  4: { name: 'primary',   label: 'GLM-5.2',           provider: 'hermes-cloud',
       model: process.env.MODEL_PRIMARY   || process.env.MODEL_GLM    || 'glm-5.2:cloud' },
  3: { name: 'secondary', label: 'DeepSeek v4 Flash', provider: process.env.PROVIDER_SECONDARY || 'opencode-zen',
       model: process.env.MODEL_SECONDARY || process.env.MODEL_HERMES || 'deepseek-v4-flash' },
  2: { name: 'tertiary',  label: 'gpt-5.6-terra',     provider: process.env.PROVIDER_TERTIARY  || 'openai-codex',
       model: process.env.MODEL_TERTIARY  || process.env.MODEL_GEMMA  || 'gpt-5.6-terra' },
  1: { name: 'offline',   label: 'Ornith 1.0 (9B)',   provider: 'ollama-local', offline: true,
       model: process.env.MODEL_OFFLINE   || 'ornith-1.0:9b' },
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

// Complexity → tier. Offline mode pins everything to the local model.
export function pickTier(task) {
  if (offlineMode()) return 1
  const s = scoreComplexity(task)
  if (s >= 0.6) return 4   // heavy → GLM-5.2 (primary)
  if (s >= 0.35) return 3  // structured/tool → DeepSeek v4 Flash (secondary)
  return 2                 // fast/light → gpt-5.6-terra (tertiary)
}
