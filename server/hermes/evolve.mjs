// ── SELF-IMPROVEMENT PROPOSAL ENGINE (Directive F.2 · capability-evolver) ─────
// JARVIS periodically inspects its OWN operational record and proposes concrete
// upgrades to itself. This is the deliberate, slow counterpart to the SNN's fast
// synaptic self-improvement: the brain rewires from reward, this rewires from
// evidence about what is actually failing or missing.
//
// It reads REAL signals only:
//   - self-update run history   (data/self-update/<runId>/)
//   - which capabilities are dormant (Vibe / LSE / Firecrawl / Slack / Mongo)
//   - live brain state          (prediction error trend)
//   - strategy pipeline outcomes (halts vs selections)
//
// It NEVER edits code directly. It publishes a ranked proposal onto
// `jarvis.evolve.proposal`, and the operator (or a supervised self-update run)
// decides. Proposing and executing are kept separate on purpose - an agent that
// silently rewrites itself on its own judgement is exactly the failure mode the
// 1.13 approval gate exists to prevent.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..', '..')
const SELF_UPDATE_DIR = path.join(ROOT, 'data', 'self-update')

/** Count past self-update runs (dir names are ISO-8601 run ids). */
function selfUpdateHistory() {
  try {
    const runs = fs.readdirSync(SELF_UPDATE_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory()).map((d) => d.name)
    return { total: runs.length, latest: runs.sort().pop() || null }
  } catch { return { total: 0, latest: null } }
}

/**
 * Build ranked self-improvement proposals from the live system snapshot.
 * `s` mirrors the advisor's snapshot plus capability flags.
 */
export function proposeUpgrades(s = {}) {
  const {
    vibeEnabled, lseEnabled, researchEnabled, mongoReady, slackReady,
    brain, pipelineHalts = 0, pipelineSelections = 0,
  } = s
  const props = []
  const add = (weight, proposal, evidence, impact) => props.push({ weight, proposal, evidence, impact })

  // -- capability gaps: the highest-value upgrades are the dormant subsystems --
  if (vibeEnabled === false) {
    add(95, 'Install Vibe-Trading and set VIBE_ENABLED=1',
      'the F.5 pipeline HALTS every candidate without a real backtest engine',
      'Unblocks strategy selection entirely - today no strategy can ever be chosen.')
  }
  if (mongoReady === false) {
    add(80, 'Set MONGODB_URI so signals and GLE fitness survive restarts',
      'history lives only in memory; the GLE loses its record on every restart',
      'Without it, PERFORMANCE/SIGNALS stay on simulated provenance forever.')
  }
  if (lseEnabled === false) {
    add(70, 'Add an LSE_API_KEY to unlock a second real data source',
      'server/data/lse.mjs is built and dormant; only Vibe supplies real history',
      'Redundancy: if Vibe is down or lacks a symbol, rounds 2-3 can still use genuine history.')
  }
  if (researchEnabled === false) {
    add(60, 'Set FIRECRAWL_API_KEY so JARVIS-NEWS does real research',
      'NEWS has no live source and cannot flag high-impact events',
      'Restores the 2.4.8 signal-blocking guard around FOMC/CPI/NFP events.')
  }
  if (slackReady === false) {
    add(30, 'Add SLACK_BOT_TOKEN to watch the ten profiles reason in real time',
      'the Slack bridge is code-complete but dormant',
      'Observability only - no effect on trading correctness.')
  }

  // -- evidence-driven: what the running system reveals about itself --
  if (pipelineHalts > 0 && pipelineSelections === 0) {
    add(90, 'Diagnose why every pipeline candidate halts before selection',
      `${pipelineHalts} halts, 0 selections this session`,
      'A pipeline that never selects is functionally offline, however correct its gates are.')
  }
  if (brain?.prediction_error !== undefined && Number(brain.prediction_error) > 0.5) {
    add(55, 'Raise brain sensory richness or lower TARGET_HZ',
      `sustained prediction error ${Number(brain.prediction_error).toFixed(2)} - the brain is not learning the regime`,
      'Either the input stream is too sparse to model, or steps are too fast to consolidate.')
  }

  const hist = selfUpdateHistory()
  if (hist.total === 0) {
    add(40, 'Exercise the 1.13 self-update path once end-to-end',
      'no self-update runs on record',
      'An unexercised self-modification path is an untested one; prove it on a trivial change first.')
  }

  props.sort((a, b) => b.weight - a.weight)
  return {
    at: new Date().toISOString(),
    selfUpdateRuns: hist.total,
    proposals: props.slice(0, 5).map(({ weight, ...rest }) => rest),
  }
}

/** Publish the proposal set + surface the top one to the OUTPUT panel. */
export function evolveNow(snapshot, { bus, out } = {}) {
  const r = proposeUpgrades(snapshot)
  if (!r.proposals.length) {
    out?.('agent', 'JARVIS-EVOLVE · no upgrade proposals - every mapped capability is live')
    return r
  }
  bus?.publish('jarvis.evolve.proposal', r)
  const top = r.proposals[0]
  out?.('agent', `JARVIS-EVOLVE · proposal: ${top.proposal}`)
  out?.('agent', `JARVIS-EVOLVE · evidence: ${top.evidence}`)
  out?.('agent', `JARVIS-EVOLVE · impact: ${top.impact}`)
  return r
}
