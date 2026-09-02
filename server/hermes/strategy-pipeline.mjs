// ── MULTI-ROUND STRATEGY SHORTLISTING & FINAL SELECTION PIPELINE ─────────────
// Directive F.5. Narrows every candidate strategy down to ONE final selection.
//
// THE REAL-DATA LAW (non-negotiable, enforced in code below):
// No stage may use simulated, estimated, placeholder, or imagined performance
// figures. Every number entering this pipeline is one of:
//   - a live TradingView OHLCV bar,
//   - a real Vibe-Trading backtest result,
//   - a real Genetic Learning Engine fitness score,
//   - a real MongoDB Atlas historical record.
// If required real data is missing, the candidate is HALTED with an explicit
// "missing real data" report - never substituted with an assumed value. This is
// why requireReal() throws instead of defaulting: a silent default would be
// exactly the fabricated number the directive forbids.
//
// LEAK GUARD: a win rate >=100% is evidence the TEST is broken (lookahead/overfit),
// not evidence the strategy works - such candidates are DISQUALIFIED outright.
//
// Rounds: 1 generate -> 2 backtest gate -> 3 statistical validation -> 4 genetic
// re-evaluation (>=3 full loops of 2-3-4) -> 5 three-profile consensus -> final pick.
import { callVibeTool, vibeEnabled } from '../vibe/client.mjs'
import { history as lseHistory, lseEnabled } from '../data/lse.mjs'

// Honest achievable band. Below MIN = not good enough; >= LEAK = broken test.
export const MIN_WIN_RATE = Number(process.env.MIN_ACCURACY || 80)
export const MAX_HONEST_WIN_RATE = 99
export const LEAK_WIN_RATE = 100
export const MIN_RR = Number(process.env.MIN_RR || 1.5)
export const MIN_TRADES = 300
export const REQUIRED_LOOPS = Number(process.env.PIPELINE_LOOPS || 3)

/** Real-data gate. Throws (halts the candidate) rather than inventing a value. */
function requireReal(value, what, candidateId) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    const err = new Error(`HALT ${candidateId}: missing real data - ${what}`)
    err.missingRealData = what
    throw err
  }
  return Number(value)
}

/** A candidate must be fully executable - no vague or partial logic (Round 1). */
export function isFullySpecified(c) {
  return Boolean(c && c.entry && c.stopLoss && c.takeProfit && c.positionSizing)
}

// ── Round 1 - candidate generation from three REAL sources ───────────────────
// market structure (live TradingView OHLCV) + GLE elite pool + Vibe 452-alpha lib.
export function roundOneGenerate({ marketStructure, elitePool = [], alphaFactors = [] }) {
  if (!marketStructure) throw new Error('HALT round 1: missing real data - market structure report')
  const candidates = []
  for (const elite of elitePool) {
    for (const alpha of (alphaFactors.length ? alphaFactors : [null])) {
      const g = elite.genome || {}
      candidates.push({
        id: `cand-g${elite.generation ?? '?'}-rr${g.rr_target ?? '?'}-${alpha?.name ?? 'base'}`,
        origin: alpha ? 'vibe_alpha' : 'gle_elite',
        alpha: alpha?.name ?? null,
        generation: elite.generation ?? null,
        bias: marketStructure.bias ?? null,
        // fully specified executable rule set - Round 1 accepts nothing partial
        entry: { bias: marketStructure.bias, alpha: alpha?.name ?? null, conf: g.entry_conf },
        stopLoss: { atrMult: g.sl_atr_mult },
        takeProfit: { rr: g.rr_target },
        positionSizing: { riskPct: g.risk_pct },
        genome: g,
        loops: 0,
        trail: [],
      })
    }
  }
  return candidates.filter(isFullySpecified)
}

// ── Round 2 - first-pass backtest elimination (REAL Vibe engine) ─────────────
// >=300 real historical trades. Eliminates on win-rate, RR, or drawdown.
export async function roundTwoBacktest(candidate, { symbol, maxDrawdownAllowed = 0.25 }) {
  if (!vibeEnabled()) {
    // SECOND REAL SOURCE (F.7): Vibe is the preferred engine, but if it is offline
    // we can still evaluate on GENUINE history from the LSE vault rather than
    // halting outright. We only report that real bars exist — we do NOT invent a
    // win-rate from them here, because a backtest needs an execution engine. This
    // keeps the real-data law intact while telling the operator exactly what is
    // available and what is still missing.
    if (lseEnabled()) {
      const h = await lseHistory(symbol, { timeframe: '1h', limit: 1000 })
      if (h.ok && h.count >= MIN_TRADES) {
        return { ok: false, halted: true, candidate: candidate.id,
          reason: `HALT: ${h.count} REAL LSE bars are available for ${symbol}, but no backtest ` +
                  `engine is running to score them. Install Vibe-Trading (VIBE_ENABLED=1) to convert ` +
                  `this real history into a scored result.` }
      }
    }
    return { ok: false, halted: true, candidate: candidate.id,
      reason: 'HALT: Vibe-Trading engine offline - real backtest unavailable (set VIBE_ENABLED=1). ' +
              'Refusing to substitute a simulated result.' }
  }
  const bt = await callVibeTool('backtest', {
    symbol, engine: 'forex', min_trades: MIN_TRADES, strategy: candidate.genome,
  })
  if (!bt.ok) {
    return { ok: false, halted: true, candidate: candidate.id,
      reason: `HALT: real backtest failed - ${String(bt.error).slice(0, 120)}` }
  }
  const r = bt.result || {}
  let winRate, profitFactor, maxDD, trades
  try {
    winRate = requireReal(r.win_rate, 'win_rate from Vibe backtest', candidate.id)
    profitFactor = requireReal(r.profit_factor, 'profit_factor from Vibe backtest', candidate.id)
    maxDD = requireReal(r.max_drawdown, 'max_drawdown from Vibe backtest', candidate.id)
    trades = requireReal(r.trades, 'trade count from Vibe backtest', candidate.id)
  } catch (e) {
    return { ok: false, halted: true, candidate: candidate.id, reason: e.message }
  }

  const pct = winRate <= 1 ? winRate * 100 : winRate   // accept 0-1 or 0-100
  const metrics = { win_rate: pct, profit_factor: profitFactor, max_drawdown: maxDD, trades }

  // LEAK GUARD - a perfect result disqualifies the TEST, not just the candidate.
  if (pct >= LEAK_WIN_RATE) {
    return { ok: false, disqualified: true, candidate: candidate.id, metrics,
      reason: `DISQUALIFIED: ${pct}% win rate >= ${LEAK_WIN_RATE}% - data leak or overfit artifact` }
  }
  if (trades < MIN_TRADES) {
    return { ok: false, halted: true, candidate: candidate.id, metrics,
      reason: `HALT: only ${trades} real trades - need >=${MIN_TRADES}` }
  }
  if (pct < MIN_WIN_RATE) {
    return { ok: false, eliminated: true, candidate: candidate.id, metrics,
      reason: `eliminated round 2: win rate ${pct.toFixed(1)}% < ${MIN_WIN_RATE}%` }
  }
  if (profitFactor < MIN_RR) {
    return { ok: false, eliminated: true, candidate: candidate.id, metrics,
      reason: `eliminated round 2: reward-to-risk ${profitFactor.toFixed(2)} < ${MIN_RR}` }
  }
  if (Math.abs(maxDD) > maxDrawdownAllowed) {
    return { ok: false, eliminated: true, candidate: candidate.id, metrics,
      reason: `eliminated round 2: max drawdown ${(Math.abs(maxDD) * 100).toFixed(1)}% exceeds risk rules` }
  }
  return { ok: true, candidate: candidate.id, metrics }
}

// ── Round 3 - statistical validation shortlisting (real out-of-sample) ───────
// Must pass ALL THREE simultaneously: Monte Carlo, Bootstrap Sharpe CI, Walk-Forward.
export async function roundThreeValidate(candidate, { symbol }) {
  if (!vibeEnabled()) {
    return { ok: false, halted: true, candidate: candidate.id,
      reason: 'HALT: Vibe-Trading offline - real validation suite unavailable' }
  }
  const v = await callVibeTool('backtest', {
    symbol, strategy: candidate.genome, out_of_sample: true,
    validate: ['monte_carlo', 'bootstrap_sharpe', 'walk_forward'],
  })
  if (!v.ok) {
    return { ok: false, halted: true, candidate: candidate.id,
      reason: `HALT: real validation failed - ${String(v.error).slice(0, 120)}` }
  }
  const r = v.result || {}
  const failures = []

  // (a) Monte Carlo: edge must be distinguishable from random trade ordering.
  const mcP = r.monte_carlo?.p_value
  if (mcP === undefined || mcP === null) failures.push('monte_carlo p-value missing (real data required)')
  else if (Number(mcP) >= 0.05) failures.push(`monte_carlo p=${mcP} - edge not distinguishable from random ordering`)

  // (b) Bootstrap Sharpe CI must NOT include zero.
  const lo = r.bootstrap_sharpe?.ci_low, hi = r.bootstrap_sharpe?.ci_high
  if (lo === undefined || hi === undefined) failures.push('bootstrap_sharpe CI missing (real data required)')
  else if (Number(lo) <= 0 && Number(hi) >= 0) failures.push(`bootstrap_sharpe CI [${lo}, ${hi}] includes zero`)

  // (c) Walk-Forward: consistent across sequential windows, not one lucky segment.
  const wins = r.walk_forward?.windows
  if (!Array.isArray(wins) || !wins.length) failures.push('walk_forward windows missing (real data required)')
  else {
    const positive = wins.filter((w) => Number(w.return ?? w.pnl ?? 0) > 0).length
    if (positive / wins.length < 0.6)
      failures.push(`walk_forward inconsistent - only ${positive}/${wins.length} windows positive`)
  }

  if (failures.length) {
    return { ok: false, eliminated: true, candidate: candidate.id, failures,
      reason: `eliminated round 3: ${failures.join(' | ')}` }
  }
  return { ok: true, candidate: candidate.id, validation: r }
}

// ── Round 4 - genetic re-evaluation; fitness from REAL backtests only ────────
// Fitness = WinRate x ProfitFactor - MaxDrawdown, computed from round-2 real metrics.
export function realFitness(metrics, candidateId = 'candidate') {
  const wr = requireReal(metrics?.win_rate, 'win_rate for fitness', candidateId) / 100
  const pf = requireReal(metrics?.profit_factor, 'profit_factor for fitness', candidateId)
  const dd = Math.abs(requireReal(metrics?.max_drawdown, 'max_drawdown for fitness', candidateId))
  return wr * pf - dd
}

// ── Round 5 - cross-profile consensus (STRATEGY + BACKTEST + VALIDATOR) ──────
// Any single concern sends the candidate back to round 4 - never forced through.
export function roundFiveConsensus(candidate, { backtest, validation }) {
  const concerns = []
  if (!backtest?.metrics) concerns.push('JARVIS-BACKTEST: no real metrics on record')
  if (!validation) concerns.push('JARVIS-VALIDATOR: no real validation on record')

  const wf = validation?.walk_forward?.windows
  if (Array.isArray(wf) && wf.length >= 2) {
    // degradation in the MOST RECENT real window is an explicit veto case
    const last = Number(wf[wf.length - 1].return ?? wf[wf.length - 1].pnl ?? 0)
    if (last <= 0) concerns.push('JARVIS-VALIDATOR: walk-forward consistency degraded in the most recent real window')
  }
  if ((candidate.loops ?? 0) < REQUIRED_LOOPS)
    concerns.push(`JARVIS-STRATEGY: only ${candidate.loops ?? 0} refinement loop(s) - needs >=${REQUIRED_LOOPS}`)

  return { agreed: concerns.length === 0, concerns }
}

// ── Final selection ─────────────────────────────────────────────────────────
// Highest REAL fitness, win rate inside the honest 80-99% band, full consensus.
export function finalSelection(shortlist) {
  const eligible = shortlist.filter((c) => {
    const wr = c.metrics?.win_rate
    return c.consensus?.agreed && wr >= MIN_WIN_RATE && wr <= MAX_HONEST_WIN_RATE
  })
  if (!eligible.length) {
    return { selected: null,
      reason: 'no candidate satisfied consensus + the honest 80-99% real win-rate band' }
  }
  eligible.sort((a, b) => b.fitness - a.fitness)
  const winner = eligible[0]
  return {
    selected: winner,
    // complete real evidence trail - why THIS one beat every eliminated candidate
    evidence: {
      fitness: winner.fitness, metrics: winner.metrics, validation: winner.validation,
      loops: winner.loops, consensus: winner.consensus, trail: winner.trail,
    },
  }
}

// ── Orchestrator - runs the full multi-round loop >=REQUIRED_LOOPS times ─────
// Every elimination is reported with the SPECIFIC real metric that caused it, so
// the operator gets a complete evidence trail (log() is injected by the daemon).
export async function runStrategyPipeline({
  symbol, marketStructure, elitePool = [], alphaFactors = [], log = () => {}, evolve = null,
}) {
  let pool
  try {
    pool = roundOneGenerate({ marketStructure, elitePool, alphaFactors })
  } catch (e) {
    log(`pipeline HALT - ${e.message}`)
    return { selected: null, halted: true, reason: e.message }
  }
  log(`round 1 - ${pool.length} fully-specified candidates from real sources`)
  if (!pool.length) return { selected: null, reason: 'round 1 produced no fully-specified candidates' }

  const eliminated = []
  for (let loop = 1; loop <= REQUIRED_LOOPS; loop++) {
    const survivors = []
    for (const c of pool) {
      const bt = await roundTwoBacktest(c, { symbol })
      if (!bt.ok) { eliminated.push({ ...bt, loop }); log(`round 2 - ${bt.reason}`); continue }

      const val = await roundThreeValidate(c, { symbol })
      if (!val.ok) { eliminated.push({ ...val, loop }); log(`round 3 - ${val.reason}`); continue }

      try { c.fitness = realFitness(bt.metrics, c.id) } catch (e) {
        eliminated.push({ candidate: c.id, halted: true, reason: e.message, loop }); continue
      }
      c.metrics = bt.metrics
      c.validation = val.validation
      c.loops = loop
      c.trail.push({ loop, metrics: bt.metrics, fitness: c.fitness })
      survivors.push(c)
    }
    log(`loop ${loop}/${REQUIRED_LOOPS} - ${survivors.length} survived rounds 2+3`)
    if (!survivors.length) return { selected: null, eliminated, reason: `all candidates eliminated in loop ${loop}` }

    // Round 4 - feed the shortlist back as a new GLE generation seed and refine.
    pool = evolve ? await evolve(survivors, loop) : survivors
  }

  // Round 5 - three-profile consensus on every finalist.
  for (const c of pool) {
    c.consensus = roundFiveConsensus(c, { backtest: { metrics: c.metrics }, validation: c.validation })
    if (!c.consensus.agreed) log(`round 5 - ${c.id} back to round 4: ${c.consensus.concerns.join(' | ')}`)
  }

  const result = finalSelection(pool)
  log(result.selected
    ? `FINAL - ${result.selected.id} - fitness ${result.selected.fitness.toFixed(3)} - ` +
      `real win rate ${result.selected.metrics.win_rate.toFixed(1)}% over ${result.selected.metrics.trades} trades`
    : `FINAL - none selected: ${result.reason}`)
  return { ...result, eliminated }
}
