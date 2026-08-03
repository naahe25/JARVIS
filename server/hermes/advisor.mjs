// ── PROACTIVE ACTION ADVISOR (Directive F.6) ─────────────────────────────────
// Operator standing order: "If any event take place or any update is done I want
// everytime my agents come to me and say we can take 'xyz' action ... And these
// would be the follow on effects. After Synthesizing all the data down to the
// next move."
//
// So: JARVIS never reports a bare fact. Every notable event is synthesised across
// ALL live state (brain, market, signal, risk, vault, DB, self-update) into a
// ranked set of concrete next moves, each with its follow-on effects.
//
// Emits  jarvis.advisor.suggestion
//   { trigger, situation, actions:[{ action, why, followOn, risk }], at }
// and speaks the top move so it reaches the operator even hands-free.
//
// This module NEVER executes anything. It proposes; the operator decides. That
// separation is deliberate - an advisor that also acts is an autonomous trader.

/** Rank + cap so the operator gets a decision, not a menu. */
const TOP_N = Number(process.env.ADVISOR_TOP_N || 3)

/**
 * Synthesise the current world state into ranked next moves.
 * `s` is the daemon's live snapshot; every field is optional so a partially-up
 * system still produces honest advice instead of throwing.
 */
export function synthesise(trigger, s = {}) {
  const {
    signal, signalStatus, halted, dayPnl = 0, open = 0, maxOpen = 3,
    brain, market, vibeEnabled, mongoReady, selfUpdatePending, vaultWarn,
    consensusPassed, consensusTotal, focusedSymbol,
  } = s

  const actions = []
  const add = (weight, action, why, followOn, risk = 'low') =>
    actions.push({ weight, action, why, followOn, risk })

  // ── risk first: nothing else matters if the account is bleeding ──
  if (halted) {
    add(100, 'Keep trading halted; review the losing sequence before resuming',
      `daily P&L ${Number(dayPnl).toFixed(2)}% breached the halt rule`,
      'Resuming without a review risks repeating the same setup that triggered the halt. ' +
      'Reviewing first turns a loss into calibration data for the brain.', 'high')
  } else if (dayPnl < -3) {
    add(95, 'Cut position size to 1% for the rest of the session',
      `daily P&L is ${Number(dayPnl).toFixed(2)}% - approaching the 5% halt`,
      'Halves further drawdown but also halves recovery speed; keeps you inside the mandate.', 'medium')
  }

  if (open >= maxOpen) {
    add(80, 'Hold - do not open another position',
      `${open}/${maxOpen} concurrent trades already open`,
      'Opening more breaches the 3-trade rule and correlates your risk across one regime.', 'high')
  }

  // ── live signal handling ──
  if (signal && signalStatus === 'MONITORING') {
    add(70, `Let ${signal.symbol} ${signal.direction} run to TP ${signal.tp}`,
      `signal is live at RR ${signal.rr} with ${signal.accuracy}% backtested accuracy`,
      'Moving the stop early caps the win and skews R-STDP toward premature exits - ' +
      'the brain would learn to cut winners.', 'low')
    add(45, `Move stop to breakeven on ${signal.symbol} once price clears 1R`,
      'protects capital without capping the upside',
      'Slightly raises the chance of a scratch exit on noise; removes downside risk.', 'low')
  } else if (!signal || signalStatus === 'AWAITING') {
    if (consensusPassed !== undefined && consensusTotal) {
      add(50, `Run a fresh consensus scan on ${focusedSymbol || 'XAUUSD'}`,
        `last consensus was ${consensusPassed}/${consensusTotal}`,
        'A scan costs one GLM-5.2 call and refreshes market structure; no position risk.', 'low')
    }
  }

  // ── brain-derived advice (the closed loop informing strategy) ──
  if (brain) {
    const pe = Number(brain.prediction_error ?? 0)
    const top = (brain.concepts || []).slice(0, 2).map((c) => c.label).join(', ')
    if (pe > 0.45) {
      add(65, 'Wait for the brain to resolve the current pattern before entering',
        `prediction error is high (${pe.toFixed(2)}) - the brain does not recognise this regime`,
        'Waiting forgoes a possible entry, but entering on unrecognised structure is where ' +
        'the worst losses cluster. The cognitive-escalation loop is already querying GLM-5.2.', 'medium')
    } else if (pe < 0.2 && top) {
      add(55, `Favour setups matching the brain's dominant concepts: ${top}`,
        `prediction error is low (${pe.toFixed(2)}) - the brain is confident in this regime`,
        'Concentrates exposure in one pattern family; strong when the regime holds, ' +
        'weak if it flips intraday.', 'low')
    }
  }

  // ── market structure ──
  if (market?.bias && market.bias !== 'NEUTRAL') {
    add(40, `Trade only ${market.bias === 'BULLISH' ? 'longs' : 'shorts'} on ${market.symbol || focusedSymbol}`,
      `live EMA-stack bias is ${market.bias}`,
      'Trading with bias raises hit rate; it also means sitting out counter-trend setups.', 'low')
  }

  // ── operator-gated capability gaps (say it once, with the exact unlock) ──
  if (mongoReady === false) {
    add(35, 'Set MONGODB_URI so signals persist across restarts',
      'MongoDB is not connected - history lives only in memory',
      'Without it, PERFORMANCE/SIGNALS stay on simulated provenance and the GLE loses its ' +
      'historical fitness record on restart.', 'medium')
  }
  if (vibeEnabled === false) {
    add(34, 'Install Vibe-Trading (VIBE_ENABLED=1) to unlock real backtests',
      'the strategy pipeline HALTS candidates rather than fabricating results',
      'Until then no candidate can pass round 2, so no new strategy can be selected - ' +
      'by design, since the alternative is inventing numbers.', 'medium')
  }
  if (selfUpdatePending) {
    add(60, 'Review and APPROVE the pending self-update commit',
      'a self-update passed verification and is awaiting your approval',
      'Approving commits it locally (never pushes). Leaving it staged means the ' +
      'improvement is not in your history yet.', 'medium')
  }
  if (vaultWarn) {
    add(30, 'Move binary attachments out of the vault to JARVIS_ASSETS',
      'the vault audit flagged size or a text-only violation',
      'Keeps the OneDrive 5GB tier safe; ignoring it risks sync failure of the whole knowledge base.', 'medium')
  }

  actions.sort((a, b) => b.weight - a.weight)
  const top = actions.slice(0, TOP_N).map(({ weight, ...rest }) => rest)

  return {
    trigger,
    situation: describeSituation(s),
    actions: top,
    at: new Date().toISOString(),
  }
}

/** One honest sentence of synthesised context - what JARVIS believes right now. */
function describeSituation(s) {
  const bits = []
  if (s.focusedSymbol) bits.push(`focus ${s.focusedSymbol}`)
  if (s.market?.bias) bits.push(`bias ${s.market.bias}`)
  if (s.signal) bits.push(`signal ${s.signal.direction} ${s.signal.symbol} (${s.signalStatus})`)
  else bits.push('no live signal')
  if (s.brain?.prediction_error !== undefined) bits.push(`pred-err ${Number(s.brain.prediction_error).toFixed(2)}`)
  bits.push(`${s.open ?? 0}/${s.maxOpen ?? 3} open`)
  bits.push(`day ${Number(s.dayPnl ?? 0).toFixed(2)}%`)
  if (s.halted) bits.push('HALTED')
  return bits.join(' · ')
}

/**
 * Publish a suggestion set + speak the top move.
 * `bus` is makeBus(); `say`/`out` are the daemon's helpers (all injected).
 */
export function advise(trigger, snapshot, { bus, say, out } = {}) {
  const suggestion = synthesise(trigger, snapshot)
  if (!suggestion.actions.length) return suggestion

  bus?.publish('jarvis.advisor.suggestion', suggestion)

  const top = suggestion.actions[0]
  out?.('agent', `JARVIS-CORE · ${trigger} · we can take this action: ${top.action} - ${top.why}`)
  for (const a of suggestion.actions.slice(1)) {
    out?.('agent', `JARVIS-CORE · alternative: ${a.action} (${a.risk} risk)`)
  }
  out?.('agent', `JARVIS-CORE · follow-on: ${top.followOn}`)
  say?.(`Boss, we can take this action. ${top.action}. ${top.followOn}`)
  return suggestion
}
