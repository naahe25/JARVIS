// ── Model tier metadata ──────────────────────────────────────────────────────
// Reasoning is executed exclusively through the Hermes Agent framework (see
// hermesCli.mjs / daemon.mjs). This module no longer calls any inference API — it
// only carries the spec's three-tier labelling used when generating profiles and
// for display. Set the model each tier maps to inside your Hermes Agent config.
import 'dotenv/config'

// Tier labels + the Hermes model each maps to (empty = Hermes' configured default).
export const TIERS = {
  1: { name: 'gemma', model: process.env.MODEL_GEMMA || '' },   // fast lightweight
  2: { name: 'hermes', model: process.env.MODEL_HERMES || '' }, // structured tool calls
  3: { name: 'glm', model: process.env.MODEL_GLM || '' },       // heavy reasoning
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

export function pickTier(task) {
  const s = scoreComplexity(task)
  if (s >= 0.6) return 3
  if (s >= 0.35) return 2
  return 1
}
