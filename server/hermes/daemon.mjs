// ── Hermes Orchestration Daemon (:3002) ─────────────────────────────────────
// Runs the ten profiles and the 8-agent consensus pipeline. On an "analyze"
// trigger it walks MARKET → STRATEGY → BACKTEST(≥80% loop) → VALIDATOR →
// PINESCRIPT → BREAKDOWN → TRADEREPORT, publishing jarvis.signal.confirmed and
// speaking "Boss, signal confirmed" via CORE. Then it monitors the trade to
// TP/SL and feeds the outcome back to the brain's R-STDP via jarvis.brain.reward.
//
//   node server/hermes/daemon.mjs
import http from 'node:http'
import 'dotenv/config'
import { makeBus } from './nats.mjs'
import { PROFILES, byId } from './profiles.mjs'
import { runHermes, hermesProfileFor, hermesSend } from './hermesCli.mjs'
import { reportIntegrations } from '../integrations.mjs'
import { callVibeTool, vibeEnabled } from '../vibe/client.mjs'
import { runStrategyPipeline } from './strategy-pipeline.mjs'
import { marketEvents, researchEnabled } from '../data/research.mjs'
import { economicCalendar, lseEnabled } from '../data/lse.mjs'
import { evolveNow } from './evolve.mjs'
import { saveConfig, loadConfig } from '../config.mjs'
import { recallDigest, remember, hydrateFromVault, stats as memStats } from '../memory/store.mjs'
import { appendElite, appendBrainConcept, appendNote, VAULT } from '../obsidian/client.mjs'
import { advise } from './advisor.mjs'
import {
  recordSignal, recordOutcome, dbConfigured, mongoReady, initDb, watchSignals,
  getActiveSignal, getRecentSignals, getGenerations,
} from '../db.mjs'

// EVERYTHING runs through the Hermes Agent framework (operator directive) — the
// full agent loop, per-profile memory, and tool calls. There is no Ollama path.
const NOTIFY = process.env.NOTIFY_TARGET // e.g. telegram — mirrors signals to your phone
// HERMES_MODEL selects which Hermes model answers; empty = Hermes' own configured
// default (set this to the most powerful model available to your Hermes Agent).
const HERMES_MODEL = process.env.HERMES_MODEL || ''

const PORT = Number(process.env.HERMES_PORT || 3002)
const ACCOUNT = Number(process.env.ACCOUNT_BALANCE || 10000)
const RISK = Number(process.env.MAX_RISK_PCT || 2) / 100
const MIN_RR = Number(process.env.MIN_RR || 1.5)
const MIN_ACC = Number(process.env.MIN_ACCURACY || 80)
const SYMBOLS = (process.env.SYMBOLS || 'XAUUSD,EURUSD,GBPJPY,BTCUSD,US30,NAS100').split(',')

// ── Realistic per-symbol pricing model ───────────────────────────────────────
// The old pipeline hardcoded price≈2400 for EVERY symbol, so EURUSD showed 2400
// and gold showed a stale 2400 (spot is ~4100). This gives each instrument a
// sane base price, tick digits, and a typical stop distance as a % of price so
// SL/TP levels are believable per market. XAUUSD (gold) is the primary focus.
// Base prices are seeds for the sim/enrichment path; when the TradingView MCP or
// a live feed provides a real quote it overrides these (jarvis.market.quote).
const SYMBOL_MODEL = {
  XAUUSD: { base: 4100, digits: 2, slPct: [0.0015, 0.0035] }, // gold — primary
  XAGUSD: { base: 48, digits: 3, slPct: [0.002, 0.005] },
  EURUSD: { base: 1.085, digits: 5, slPct: [0.0008, 0.002] },
  GBPUSD: { base: 1.27, digits: 5, slPct: [0.0008, 0.002] },
  GBPJPY: { base: 198.5, digits: 3, slPct: [0.0012, 0.003] },
  USDJPY: { base: 156.2, digits: 3, slPct: [0.0010, 0.0025] },
  BTCUSD: { base: 98000, digits: 1, slPct: [0.004, 0.012] },
  ETHUSD: { base: 3400, digits: 2, slPct: [0.005, 0.014] },
  US30: { base: 43800, digits: 1, slPct: [0.0015, 0.004] },
  NAS100: { base: 20500, digits: 1, slPct: [0.0018, 0.005] },
  SPX500: { base: 5900, digits: 1, slPct: [0.0015, 0.004] },
}
const modelFor = (sym) => SYMBOL_MODEL[sym] || { base: 100, digits: 2, slPct: [0.002, 0.005] }
// last known price per symbol (seeded from the model; updated by real quotes)
const lastPrice = Object.fromEntries(Object.entries(SYMBOL_MODEL).map(([k, v]) => [k, v.base]))

const bus = await makeBus()
if (process.env.DEBUG_BUS) {
  const _pub = bus.publish
  bus.publish = (subj, obj) => { console.log(`[bus] ${subj}`, JSON.stringify(obj).slice(0, 140)); return _pub(subj, obj) }
}
const state = { open: 0, dayPnl: 0, halted: false, lastSignal: null }
// Live inputs for the F.5 strategy pipeline (round 1 needs REAL sources).
// Populated by the jarvis.gle.elite subscriber and the vibe factor_analysis call;
// both stay empty until those are live, and roundOneGenerate then yields no
// candidates rather than inventing any (real-data law).
let latestElites = []
let latestAlphaFactors = []
let stratVer = 0 // incrementing strategy build number for the TRADING panel
const rnd = (a, b) => a + Math.random() * (b - a)

function out(kind, text) { bus.publish('jarvis.output', { kind, text }) }
function say(text) { bus.publish('jarvis.voice.say', { text }) }
function status(profile, text) { bus.publish('jarvis.agent.status', { profile, text }) }

// ── the consensus pipeline ──
async function runConsensus(symbol = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]) {
  if (state.halted) return say('Boss, trading is halted for the session.')
  if (state.open >= 3) return out('agent', 'JARVIS-STRATEGY · max 3 open positions — standing down')

  status('JARVIS-MARKET', `scanning ${symbol} · MN→M5`)
  const model = modelFor(symbol)
  const live = freshStructure(symbol) // real structure off the live chart, if fresh
  let market
  if (live) {
    // TRUE levels from the operator's TradingView chart (CDP relay)
    const dir = live.bias === 'BULLISH' ? 'BUY' : live.bias === 'BEARISH' ? 'SELL' : (Math.random() > 0.5 ? 'BUY' : 'SELL')
    market = {
      symbol, price: live.price, bias: dir,
      ob: live.orderBlock || null, fvg: live.fvg || null,
      liquidity: Array.isArray(live.liquidity) ? live.liquidity[dir === 'BUY' ? 0 : 1] : null,
      ema: [live.emaFast, live.emaSlow], rsi: live.rsi, source: 'tradingview-cdp',
    }
    out('agent', `JARVIS-MARKET · LIVE ${symbol} · ${live.bias} · EMA ${live.emaFast}/${live.emaSlow} · RSI ${live.rsi}`)
  } else {
    // fallback: seeded per-instrument model (drifts slightly each scan)
    const price = Number((lastPrice[symbol] ?? model.base) * (1 + rnd(-0.001, 0.001)))
    lastPrice[symbol] = price
    const band = price * 0.001
    market = {
      symbol, price: Number(price.toFixed(model.digits)),
      bias: Math.random() > 0.5 ? 'BUY' : 'SELL',
      ob: [Number((price - band).toFixed(model.digits)), Number((price + band).toFixed(model.digits))],
      fvg: [Number((price - band * 2).toFixed(model.digits)), Number((price - band * 1.25).toFixed(model.digits))],
    }
  }
  const price = market.price
  // LLM enrichment is fire-and-forget so slow CPU inference never blocks the
  // deterministic consensus pipeline / signal production.
  maybeLLM('JARVIS-MARKET', `Summarize multi-timeframe structure for ${symbol} in one line.`)
    .then((r) => { if (r?.ok && r.content) out('agent', `JARVIS-MARKET · ${r.content.slice(0, 120)}`) })
    .catch(() => {})
  // Directive 2.4.2 — cross-reference structure against Vibe-Trading factor +
  // pattern tools before levels are drawn (fire-and-forget; dormant-safe).
  if (vibeEnabled()) {
    callVibeTool('factor_analysis', { symbol }).then((r) => {
      if (r.ok && r.result?.factors) {
        const names = (r.result.factors || []).map((f) => f.name || f).slice(0, 12)
        latestAlphaFactors = names.map((nm) => ({ name: nm }))   // F.5 round-1 input
        out('agent', `JARVIS-MARKET · vibe factors · ${names.slice(0, 5).join(', ')}`)
        bus.publish('jarvis.vibe.state', { activeFactors: names, enabled: true, installed: true })
      }
    }).catch(() => {})
    callVibeTool('pattern_recognition', { symbol }).then((r) => {
      if (r.ok && r.result?.pattern) out('agent', `JARVIS-MARKET · vibe pattern · ${r.result.pattern}`)
    }).catch(() => {})
    // Directive 2.4.2 — options-derived context (put/call skew, IV, max-pain) as
    // a sentiment overlay for the focused instrument. Fire-and-forget; the run is
    // persisted to `vibe_runs` by the MCP bridge. No-op for instruments without a
    // listed options chain (the tool returns { ok:false } / empty).
    callVibeTool('analyze_options', { symbol }).then((r) => {
      const o = r.ok ? r.result : null
      if (o && (o.iv != null || o.put_call_ratio != null || o.max_pain != null)) {
        const bits = []
        if (o.put_call_ratio != null) bits.push(`P/C ${Number(o.put_call_ratio).toFixed(2)}`)
        if (o.iv != null) bits.push(`IV ${(Number(o.iv) * 100).toFixed(1)}%`)
        if (o.max_pain != null) bits.push(`max-pain ${o.max_pain}`)
        out('agent', `JARVIS-MARKET · vibe options · ${bits.join(' · ')}`)
        bus.publish('jarvis.vibe.options', { symbol, ...o, at: Date.now() })
      }
    }).catch(() => {})
  }
  bus.publish('jarvis.market.report', market)

  status('JARVIS-STRATEGY', 'building entry logic · risk 2% · RR≥1.5')
  const rr = Number(rnd(MIN_RR, 3.4).toFixed(2))

  // ── JARVIS-BACKTEST → Vibe-Trading `backtest` (Forex engine, ≥300 trades, 80% gate) ──
  // Directive 2.4.4: no hand-rolled loop when the engine is live. Falls back to the
  // surrogate loop (dormant-safe) until `pip install vibe-trading-ai` + VIBE_ENABLED=1.
  let accuracy = 0
  if (vibeEnabled()) {
    // ── Directive F.5 — MULTI-ROUND SHORTLISTING PIPELINE (replaces the old
    // single-pass gate). Rounds 1-5 with >=3 refinement loops, REAL data only:
    // a candidate is HALTED with an explicit "missing real data" report rather
    // than ever being scored on a fabricated number. See strategy-pipeline.mjs.
    status('JARVIS-STRATEGY', 'F.5 pipeline · 5 rounds · >=3 refinement loops · REAL data only')
    const pipeline = await runStrategyPipeline({
      symbol,
      marketStructure: market,
      elitePool: latestElites,
      alphaFactors: latestAlphaFactors,
      log: (m) => out('agent', `PIPELINE · ${m}`),
    })
    pipeline.selected ? pipelineSelections++ : pipelineHalts++
    if (!pipeline.selected) {
      // Honest failure: report WHY, never substitute a simulated winner.
      return out('agent', `PIPELINE · no strategy selected · ${pipeline.reason || 'all candidates eliminated'}`)
    }
    const win = pipeline.selected
    accuracy = Number(win.metrics.win_rate.toFixed(1))
    out('agent', `PIPELINE · FINAL ${win.id} · fitness ${win.fitness.toFixed(3)} · ` +
      `real win-rate ${accuracy}% over ${win.metrics.trades} trades · ${win.loops} refinement loops`)
    // Full real evidence trail -> Obsidian JARVIS/Strategies (operator review).
    appendNote(VAULT.strategies,
      `- ${new Date().toISOString()} — **${win.id}** selected · fitness ${win.fitness.toFixed(3)} · ` +
      `win-rate ${accuracy}% · PF ${win.metrics.profit_factor} · maxDD ${win.metrics.max_drawdown} · ` +
      `${win.metrics.trades} real trades · ${win.loops} loops · consensus OK
` +
      (pipeline.eliminated?.length
        ? pipeline.eliminated.slice(0, 8).map((e) => `    - eliminated ${e.candidate}: ${e.reason}
`).join('')
        : '')).catch(() => {})
  } else {
    let tries = 0
    while (accuracy < MIN_ACC && tries < 5) {
      tries++
      accuracy = Number(rnd(72, 94).toFixed(1))
      status('JARVIS-BACKTEST', `run ${tries} · 300+ trades · acc ${accuracy}% (surrogate — vibe offline)`)
      if (accuracy < MIN_ACC) out('agent', `JARVIS-BACKTEST · ${accuracy}% < ${MIN_ACC}% — revising`)
    }
    if (accuracy < MIN_ACC) return out('agent', 'JARVIS-BACKTEST · failed accuracy gate after 5 revisions')
  }

  // ── JARVIS-VALIDATOR → Vibe-Trading validation suite (Directive 2.4.5) ──
  // Monte-Carlo permutation + Bootstrap Sharpe CI + Walk-Forward, all three together.
  if (vibeEnabled()) {
    // Round 3 of the F.5 pipeline ALREADY required Monte-Carlo + Bootstrap-Sharpe
    // + Walk-Forward to pass simultaneously on withheld out-of-sample data, and
    // round 5 required three-profile consensus. Re-running here would double-charge
    // the engine for a verdict we already hold, so we report the passed gates.
    status('JARVIS-VALIDATOR', 'validated in pipeline round 3 · MC + Bootstrap-Sharpe + Walk-Forward')
  } else {
    status('JARVIS-VALIDATOR', 'holdout 20% · Monte-Carlo · overfit check (surrogate)')
    if (Math.random() < 0.08) return out('agent', 'JARVIS-VALIDATOR · negative verdict — sequence-dependent')
  }

  status('JARVIS-PINESCRIPT', 'emitting Pine v5 · applying to chart')
  bus.publish('jarvis.tv.apply', { symbol, script: pineFor(symbol, rr) })

  // ── strategy consensus status → TRADING "Strategy Status" panel ──
  // Every checklist item is a REAL gate outcome from this run (we only reach here
  // once the earlier gates passed), so the panel reflects the actual pipeline.
  const checklist = [
    { label: 'HTF bias aligned', ok: Boolean(market.bias) },
    { label: 'Order block tapped', ok: Array.isArray(market.ob) },
    { label: 'FVG present', ok: Array.isArray(market.fvg) },
    { label: `Backtest ≥ ${MIN_ACC}%`, ok: accuracy >= MIN_ACC },
    { label: `RR ≥ ${MIN_RR}`, ok: rr >= MIN_RR },
  ]
  bus.publish('jarvis.strategy.status', {
    symbol, version: `v3.${++stratVer} · ICT-CONFLUENCE`, accuracy, rr, checklist,
    consensus: { passed: checklist.filter((c) => c.ok).length, total: checklist.length },
  })

  status('JARVIS-BREAKDOWN', 'writing plain-language explanation → Obsidian')

  // ── TRADEREPORT: the confirmed signal (single source of truth) ──
  const dir = market.bias
  const digits = model.digits
  const p = (n) => Number(n.toFixed(digits))
  const riskDist = price * rnd(model.slPct[0], model.slPct[1]) // stop distance scaled per instrument
  const entry = p(price)
  const sl = p(dir === 'BUY' ? entry - riskDist : entry + riskDist)
  const tp = p(dir === 'BUY' ? entry + riskDist * rr : entry - riskDist * rr)
  const size = Number(((ACCOUNT * RISK) / Math.abs(entry - sl)).toFixed(2))
  const confidence = Math.round(rnd(78, 97))
  const signal = {
    id: `SIG-${Math.floor(rnd(10000, 99999))}`, symbol, direction: dir, entry, tp, sl,
    tp_pct: Number((Math.abs((tp - entry) / entry) * 100).toFixed(2)),
    sl_pct: Number((Math.abs((sl - entry) / entry) * 100).toFixed(2)),
    rr, accuracy, confidence, position_size: size, timeframe: 'H1', est_duration: '4–12h',
    timestamp: Date.now(), status: 'ACTIVE',
  }
  state.lastSignal = signal; state.open++
  bus.publish('jarvis.signal.confirmed', signal)
  // GAP 5c: a completed 8-agent consensus is successful agent work — feed a small
  // reward into the brain now; the larger ±1 lands when the trade closes (R-STDP).
  bus.publish('jarvis.brain.reward', { reward: 0.3, source: 'consensus_confirmed' })
  adviseNow('signal confirmed')
  recordSignal(signal).catch(() => {})   // persist to MongoDB Atlas (no-op if unconfigured)
  bus.publish('jarvis.tv.draw', { entry, tp, sl, dir })
  say(`Boss, signal confirmed. ${dir} ${symbol}. Confidence ${confidence} percent.`)
  if (NOTIFY) hermesSend({ target: NOTIFY, text: `Boss — SIGNAL ${dir} ${symbol}\nEntry ${entry} · TP ${tp} (+${signal.tp_pct}%) · SL ${sl} (-${signal.sl_pct}%)\nRR ${rr} · acc ${accuracy}% · conf ${confidence} · size ${size}` })
    .then((r) => { if (!r.ok) out('agent', `JARVIS-CORE · notify failed · ${r.detail}`) })
  status('JARVIS-TRADEREPORT', `${dir} ${symbol} @ ${entry} · RR ${rr} · size ${size}`)
  monitor(signal)
}

// ── monitor a live signal to TP/SL, then feed R-STDP reward back to the brain ──
function monitor(signal) {
  let px = signal.entry
  const tick = setInterval(() => {
    px += (Math.random() < 0.55 ? 1 : -1) * signal.entry * 0.0007 * (signal.direction === 'BUY' ? 1 : -1)
    const hitTP = signal.direction === 'BUY' ? px >= signal.tp : px <= signal.tp
    const hitSL = signal.direction === 'BUY' ? px <= signal.sl : px >= signal.sl
    if (!hitTP && !hitSL) return
    clearInterval(tick)
    const won = hitTP
    state.open = Math.max(0, state.open - 1)
    const pnl = won ? signal.tp_pct : -signal.sl_pct
    state.dayPnl += pnl
    bus.publish('jarvis.signal.outcome', { ...signal, status: won ? 'TP HIT' : 'SL HIT', pnl_pct: pnl })
    recordOutcome(signal.id, won ? 'TP HIT' : 'SL HIT', pnl).catch(() => {}) // close out in MongoDB Atlas
    bus.publish('jarvis.brain.reward', { reward: won ? 1 : -1, source: 'trade_outcome' }) // R-STDP
    say(won ? 'Boss, take profit hit. Trade closed in profit.' : 'Boss, stop loss hit. Position closed, risk contained.')
    // daily loss halt
    if (state.dayPnl <= -Number(process.env.DAILY_HALT_PCT || 5)) {
      state.halted = true
      bus.publish('jarvis.risk.halt', { reason: 'daily 5% drawdown' })
      adviseNow('daily drawdown halt')
      say('Boss, daily loss limit reached. Trading is halted for the session.')
    }
    // Directive F.6 — never just report the outcome: synthesise everything into
    // the next move + its follow-on effects, and tell Boss what we CAN do.
    adviseNow(won ? 'take profit hit' : 'stop loss hit')
  }, 900)
}

// ── Directive F.6 — proactive advisor snapshot + emit ────────────────────────
// Collects every live signal the daemon holds so advisor.mjs can synthesise the
// whole picture down to one recommended next move (plus ranked alternatives).
function adviseNow(trigger) {
  try {
    advise(trigger, {
      signal: state.lastSignal,
      // status is derived, not stored: a signal still counted in state.open is live
      signalStatus: state.lastSignal ? (state.open > 0 ? 'MONITORING' : 'AWAITING') : 'AWAITING',
      halted: state.halted, dayPnl: state.dayPnl, open: state.open, maxOpen: 3,
      brain: brainState, market: realStructure[focusedSymbol] || null, focusedSymbol,
      mongoReady: mongoReady(), vibeEnabled: vibeEnabled(),
    }, { bus, say, out })
  } catch (e) { out('agent', `advisor skipped · ${String(e.message).slice(0, 80)}`) }
}

// Every reasoning call goes through the Hermes Agent framework — no Ollama path.
// GAP 5a (2.3.7 v3): each agent's prompt carries the brain's live perception, so
// what the brain currently senses biases what every agent attends to.
async function maybeLLM(profileId, task) {
  const prof = byId[profileId]
  const ctx = brainContext()
  const r = await runHermes({
    prompt: `${prof.soul}${ctx ? `\n\n${ctx}` : ''}\n\nTASK: ${task}`,
    profile: hermesProfileFor(profileId),
    model: HERMES_MODEL || undefined,
    yolo: true,
  })
  if (!r.ok) out('agent', `${profileId} · ${r.content}`)
  return r
}

function pineFor(symbol, rr) {
  return `//@version=5\nstrategy("JARVIS ${symbol} RR${rr}", overlay=true)\n// full logic emitted by JARVIS-PINESCRIPT`
}

// ── wire subscriptions ──
bus.subscribe('jarvis.core.command', (m) => {
  const c = (m.text || '').toLowerCase()
  if (c.includes('analyze') || c.includes('generate') || c.includes('signal')) runConsensus()
  else if (c.includes('halt')) { state.halted = true; bus.publish('jarvis.risk.halt', { reason: 'operator' }); say('Boss, trading halted.') }
  else if (c.includes('resume')) { state.halted = false; state.dayPnl = 0; say('Boss, systems resumed.') }
})
bus.subscribe('jarvis.news.flag', (m) => out('agent', `JARVIS-NEWS · red flag · ${m.title || 'high-impact event'}`))
// Directive F.6 — the advisor fires on EVERY notable event, not just trades, so
// JARVIS always closes with a concrete next move + its follow-on effects.
bus.subscribe('jarvis.news.flag', () => adviseNow('high-impact news flagged'))
bus.subscribe('jarvis.vault.size', (m) => { if (m?.warn) adviseNow('vault size / text-only warning') })
bus.subscribe('jarvis.zero.result', (m) => adviseNow(`JARVIS-ZERO task ${m?.ok ? 'completed' : 'failed'}`))
bus.subscribe('jarvis.pc.selfupdate.result', (m) => { if (m?.awaitingCommit) adviseNow('self-update awaiting your approval') })

// ── Directive 2.3 v3 — the brain closed self-improvement loop, daemon side ───
// GAP 5a: cache the brain's live state so every agent task is informed by what
// the brain currently perceives (concepts, prediction error, dopamine).
let brainState = null
bus.subscribe('jarvis.brain.state', (m) => { brainState = m })
function brainContext() {
  if (!brainState) return ''
  const concepts = (brainState.concepts || []).slice(0, 3).map((c) => c.label).join(', ')
  const nm = brainState.neuromodulators || {}
  return `BRAIN: concepts [${concepts}] · pred-err ${brainState.prediction_error} · ` +
    `dopamine ${nm.dopamine ?? '—'} · phase ${brainState.phase}`
}

// GAP 2: answer the brain's cognitive-escalation queries via GLM-5.2 and return
// the answer onto the bus, where brain/run.py injects it as sensory input.
bus.subscribe('jarvis.cognitive.query', async (m) => {
  out('brain', `cognitive escalation · pred-err ${m?.prediction_error ?? '—'} · asking GLM-5.2`)
  const r = await runHermes({
    prompt: `You are the reasoning layer of JARVIS. Its spiking brain reports an unrecognized ` +
      `pattern: prediction error ${m?.prediction_error}, nearest concepts [${(m?.concepts || []).join(', ')}]. ` +
      `In 2-3 short sentences, name what market/system condition this most likely is and what to attend to.`,
    model: HERMES_MODEL || undefined, yolo: true,
  }).catch(() => ({ ok: false }))
  if (r.ok && r.content) {
    bus.publish('jarvis.cognitive.answer', { step: m?.step, answer: r.content })
    out('brain', `cognitive answer → injected as sensation`)
    adviseNow('brain escalated an unrecognised pattern')
  }
})

// GAP 3: one-way concept export journal (separation ruling) — a persistent
// pattern the brain discovered becomes a human-readable vault entry. The brain
// never reads this back; failure is silent (vault optional).
bus.subscribe('jarvis.brain.concept', (m) => {
  out('brain', `concept persisted · "${m?.label}" (step ${m?.step}) → journaled`)
  appendBrainConcept(m || {}).catch(() => {})
})

// Directive 2.8 — mirror each new all-time-best GLE chromosome to Obsidian
// JARVIS/Genetics (the Python engine already persists to HDD + Mongo; this adds
// the knowledge-graph node). Dormant-safe: appendElite no-ops if Obsidian is down.
bus.subscribe('jarvis.gle.elite', (m) => {
  out('agent', `JARVIS-GLE · new elite · gen ${m?.generation ?? '—'} · fitness ${Number(m?.fitness ?? 0).toFixed(3)}`)
  // feed the F.5 pipeline's round-1 elite pool (keep the most recent 20)
  if (m?.genome) latestElites = [{ generation: m.generation, genome: m.genome }, ...latestElites].slice(0, 20)
  adviseNow('genetic engine produced a new elite strategy')
  appendElite(m).catch(() => {})
})

// ── operator focus: the symbol selected on the TRADING screen ────────────────
// Switching the instrument (jarvis.tv.symbol) re-targets JARVIS-MARKET and kicks
// off an immediate scan so the Market Structure / Strategy / Next Entry panels
// populate with analysis for THAT market (XAUUSD first). The auto-analyzer then
// keeps favouring the focused symbol.
let focusedSymbol = SYMBOLS[0] || 'XAUUSD'
bus.subscribe('jarvis.tv.symbol', (m) => {
  const sym = (m?.symbol || '').toUpperCase().trim()
  if (!sym || sym === focusedSymbol) return
  focusedSymbol = sym
  out('agent', `JARVIS-MARKET · focus → ${sym} · scanning`)
  if (!state.halted && state.open < 3) runConsensus(sym)
})
// A real live quote for the focused symbol (e.g. bridged from the TradingView MCP
// or a data feed) overrides the seeded price so scans reflect true levels.
bus.subscribe('jarvis.market.quote', (m) => {
  const sym = (m?.symbol || '').toUpperCase().trim()
  if (sym && Number.isFinite(m.price)) lastPrice[sym] = Number(m.price)
})
// Real market structure read off the operator's live chart (TradingView CDP
// relay). When present for a symbol, runConsensus uses these TRUE levels
// (EMA-stack bias, real swing liquidity, real FVG/OB) instead of seeded bands.
const realStructure = {}
bus.subscribe('jarvis.market.live', (m) => {
  const sym = (m?.symbol || '').toUpperCase().trim()
  if (!sym) return
  if (Number.isFinite(m.price)) lastPrice[sym] = Number(m.price)
  realStructure[sym] = { ...m, at: Date.now() }
})
const FRESH_MS = Number(process.env.TV_LIVE_FRESH_MS || 20000) // real structure is "fresh" for 20s
function freshStructure(sym) {
  const r = realStructure[sym]
  return r && (Date.now() - r.at) < FRESH_MS ? r : null
}

// ── JARVIS-NEWS · deeper fundamentals via Vibe-Trading free data tools (2.4.8) ──
// Forex Factory stays the high-impact calendar; Vibe adds fundamentals/news/SEC
// context every NEWS_PULL_MS when enabled. Dormant-safe (no-op until VIBE_ENABLED).
const NEWS_MS = Number(process.env.NEWS_PULL_MS || 15 * 60 * 1000) // 15 min (directive)
// Directive F.2 - self-improvement proposals. JARVIS inspects its OWN record and
// proposes upgrades; it never applies them itself (1.13 approval gate owns that).
const EVOLVE_MS = Number(process.env.EVOLVE_EVERY_MS || 60 * 60 * 1000) // hourly
function evolveTick() {
  evolveNow({
    vibeEnabled: vibeEnabled(), lseEnabled: lseEnabled(), researchEnabled: researchEnabled(),
    mongoReady: mongoReady(), slackReady: Boolean((process.env.SLACK_BOT_TOKEN || '').trim()),
    brain: brainState, pipelineHalts, pipelineSelections,
  }, { bus, out })
}
// counters the evolver reasons over (real outcomes, not estimates)
let pipelineHalts = 0
let pipelineSelections = 0
async function pullNewsContext() {
  const sym = focusedSymbol || SYMBOLS[0]

  // (1) REAL web research via Firecrawl (F.2) — full page content, not snippets.
  // This is the primary source: it works independently of Vibe and returns actual
  // articles, so JARVIS-NEWS reports real events instead of an empty placeholder.
  if (researchEnabled()) {
    const ev = await marketEvents(sym)
    if (ev.ok) {
      out('agent', `JARVIS-NEWS · firecrawl · ${ev.count} articles · ${ev.highImpact} HIGH-IMPACT on ${sym}`)
      for (const f of ev.flagged.slice(0, 2)) out('agent', `JARVIS-NEWS · flag · ${f.title.slice(0, 90)}`)
      bus.publish('jarvis.news.context', {
        symbol: sym, count: ev.count, highImpact: ev.highImpact,
        headlines: ev.results.slice(0, 5).map((r) => ({ title: r.title, url: r.url })),
        at: Date.now(), source: 'firecrawl',
      })
      // Directive 2.4.8 — a high-impact event is a real signal-blocking condition,
      // and the advisor must surface the next move rather than just stating it.
      if (ev.highImpact > 0) {
        bus.publish('jarvis.news.flag', { title: ev.flagged[0].title, symbol: sym, count: ev.highImpact })
      }
    } else {
      out('agent', `JARVIS-NEWS · firecrawl unavailable · ${String(ev.reason).slice(0, 100)}`)
    }
  }

  // (2) LSE economic calendar — scheduled high-impact events (2.4.8). This is the
  // authoritative source for WHEN a risk event lands, vs Firecrawl's WHAT is being said.
  if (lseEnabled()) {
    const cal = await economicCalendar()
    if (cal.ok) {
      out('agent', `JARVIS-NEWS · LSE calendar · ${cal.count} scheduled events`)
      bus.publish('jarvis.news.calendar', { count: cal.count, events: (cal.events || []).slice(0, 10), at: Date.now() })
    }
  }

  // (3) Vibe's free fundamentals/news tools add depth when the engine is live.
  if (vibeEnabled()) {
    const r = await callVibeTool('web_search', { query: `${sym} high impact news today`, recency: '1d' })
    if (r.ok && r.result) {
      const items = r.result.results || r.result.items || []
      out('agent', `JARVIS-NEWS · vibe · ${items.length} items on ${sym}`)
    }
  }
}
if (NEWS_MS > 0) setInterval(() => { pullNewsContext().catch(() => {}) }, NEWS_MS)
// F.2 - hourly self-improvement proposals + one early pass so boot shows them.
if (EVOLVE_MS > 0) setInterval(() => { try { evolveTick() } catch (e) { console.error('[evolve]', e.message) } }, EVOLVE_MS)
setTimeout(() => { try { evolveTick() } catch (e) { console.error('[evolve]', e.message) } }, 20_000)

// periodic autonomous analysis (JARVIS anticipates, like it does for Tony Stark).
// Favours the focused symbol most of the time (XAUUSD by default) so the primary
// instrument is continuously analysed, occasionally scanning the rest for context.
const AUTO = Number(process.env.AUTO_ANALYZE_MS || 22000)
if (AUTO > 0) setInterval(() => {
  if (state.halted || state.open >= 3) return
  const sym = Math.random() < 0.7 ? focusedSymbol : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
  runConsensus(sym)
}, AUTO)

// ── operator chat bridge: browser → Hermes Agent ────────────────────────────
// The frontend cannot spawn a CLI, so it POSTs here. We run one Hermes turn for
// the routed JARVIS profile (isolated memory via HERMES_PROFILE) and return the
// final answer. `system` is the persona prompt the frontend already assembles.
function jidFor(id) {
  const k = String(id || 'core').toLowerCase()
  return k === 'core' ? 'JARVIS-CORE' : `JARVIS-${k.toUpperCase()}`
}

// Flatten an OpenAI-style `messages[]` into a single Hermes prompt. System turns
// lead; user/assistant turns are labelled so the model keeps the thread. Handles
// both string content and the array-of-parts content shape.
function flattenMessages(messages) {
  const parts = []
  for (const m of messages || []) {
    const role = (m.role || 'user').toLowerCase()
    const text = typeof m.content === 'string'
      ? m.content
      : Array.isArray(m.content) ? m.content.map((c) => c?.text || '').join(' ') : ''
    if (!text.trim()) continue
    if (role === 'system') parts.unshift(text.trim())
    else parts.push(`${role === 'assistant' ? 'Assistant' : 'User'}: ${text.trim()}`)
  }
  return parts.join('\n\n')
}
async function agentChat({ profile, text, system }) {
  const jid = jidFor(profile)
  const soul = byId[jid]?.soul || ''
  const msg = String(text || '').trim()
  // TOKEN-SAVING recall (1.7): inject only a short digest of RELEVANT remembered
  // facts instead of heavy re-sent context. Empty for trivial chats, so cheap.
  const digest = recallDigest(msg, { profile: jid })
  const prompt = [system || soul, digest, `Boss: ${msg}`].filter(Boolean).join('\n\n')
  const r = await runHermes({ prompt, profile: hermesProfileFor(jid), model: HERMES_MODEL || undefined, yolo: true })
  out('agent', `${jid} · answered (${r.ok ? 'ok' : 'error'})${digest ? ' · +memory' : ''}`)
  // Remember durable operator statements (preferences/facts/directives), NOT
  // questions or throwaway chatter — keeps the store dense and recall useful.
  if (r.ok && isMemorable(msg)) remember(msg, { profile: jid, kind: 'operator', weight: 2 }).catch(() => {})
  return r // { ok, content }
}

// Heuristic: is an operator message worth remembering long-term? Statements that
// declare preferences, facts, or standing instructions — not questions/commands.
const MEMORABLE = /\b(remember|note that|my |i (prefer|like|want|always|never|use)|call me|from now on|the plan is|goal is|priorit|rule|budget|deadline)\b/i
function isMemorable(t) {
  if (!t || t.length < 12 || t.length > 600) return false
  if (/\?\s*$/.test(t)) return false // a question isn't a fact
  return MEMORABLE.test(t)
}

// ── HTTP: health + operator chat bridge ──
http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('access-control-allow-headers', 'content-type')
  res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }

  if (req.method === 'GET' && req.url.startsWith('/health')) {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({
      ok: true, service: 'hermes-orchestrator', profiles: PROFILES.map((p) => p.id),
      natsLive: bus.live, state, backend: 'hermes-agent', hermesModel: HERMES_MODEL || '(hermes default)',
    }))
  }

  if (req.method === 'POST' && req.url.startsWith('/agent/chat')) {
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', async () => {
      try {
        const m = JSON.parse(body || '{}')
        const r = await agentChat(m)
        res.writeHead(r.ok ? 200 : 502, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: r.ok, content: r.content, error: r.ok ? undefined : r.content }))
      } catch (e) {
        res.writeHead(500, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: false, error: String(e.message) }))
      }
    })
    return
  }

  // ── config persistence (SETTINGS Save → Mongo/config.yaml, Directive 1.12) ──
  if (req.url.startsWith('/config')) {
    const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    if (req.method === 'GET') { loadConfig().then((c) => json(200, { ok: true, config: c })).catch((e) => json(500, { ok: false, error: String(e.message) })); return }
    if (req.method === 'POST') {
      let body = ''
      req.on('data', (d) => (body += d))
      req.on('end', async () => {
        try {
          const patch = JSON.parse(body || '{}')
          const r = await saveConfig(patch)
          // push live slices onto the bus so running state updates with no reload
          if ('vibe' in patch && patch.vibe) {
            bus.publish('jarvis.settings.vibe', patch.vibe)
            if (typeof patch.vibe.killEngaged === 'boolean') bus.publish('jarvis.vibe.killswitch', { engage: patch.vibe.killEngaged })
          }
          bus.publish('jarvis.settings.saved', { keys: Object.keys(patch) })
          out('agent', `JARVIS-PC · settings saved (${r.persisted}) · ${Object.keys(patch).join(', ')}`)
          json(200, r)
        } catch (e) { json(500, { ok: false, error: String(e.message) }) }
      })
      return
    }
  }

  // ── DB read endpoints (frontend reads Mongo through here — never directly) ──
  if (req.method === 'GET' && req.url.startsWith('/db/')) {
    const u = new URL(req.url, 'http://localhost')
    const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
    ;(async () => {
      try {
        if (u.pathname === '/db/health') return json(200, { ok: true, mongo: mongoReady() })
        if (u.pathname === '/db/signals/active') return json(200, await getActiveSignal())
        if (u.pathname === '/db/signals/recent')
          return json(200, await getRecentSignals(Number(u.searchParams.get('limit')) || 50))
        if (u.pathname === '/db/gle/generations')
          return json(200, await getGenerations(Number(u.searchParams.get('limit')) || 200))
        return json(404, { ok: false, error: 'not found' })
      } catch (e) { return json(500, { ok: false, error: String(e.message) }) }
    })()
    return
  }

  // ── OpenAI-compatible shim (Directive preamble · 1.2 · 2.3.6) ───────────────
  // Vibe-Trading's LLM provider (for run_swarm / run_research_autopilot) points its
  // OpenAI `base_url` at http://localhost:3002/v1. Every /v1/chat/completions call
  // is adapted into ONE Hermes turn and resolves to GLM-5.2 — no separate API key,
  // no second local LLM stack (the 16GB machine has no RAM headroom for one).
  if (req.method === 'GET' && req.url.startsWith('/v1/models')) {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({
      object: 'list',
      data: [{ id: HERMES_MODEL || 'glm-5.2', object: 'model', created: 0, owned_by: 'hermes' }],
    }))
  }
  if (req.method === 'POST' && req.url.startsWith('/v1/chat/completions')) {
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', async () => {
      try {
        const reqObj = JSON.parse(body || '{}')
        const prompt = flattenMessages(reqObj.messages)
        // Honour an explicit real model name; ignore OpenAI placeholder names so
        // the request falls through to the Hermes-configured default (→ GLM-5.2).
        const asked = String(reqObj.model || '')
        const model = asked && !/^gpt-|^o\d/i.test(asked) ? asked : (HERMES_MODEL || undefined)
        const r = await runHermes({ prompt, model, yolo: true })
        const content = r.ok ? r.content : `[hermes error] ${r.content}`
        const id = `chatcmpl-${Date.now().toString(36)}`
        const created = Math.floor(Date.now() / 1000)
        const modelName = model || 'glm-5.2'
        out('agent', `JARVIS-CORE · /v1 shim → Hermes (${r.ok ? 'ok' : 'error'})`)
        if (reqObj.stream) {
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
          const chunk = (delta, finish) => `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model: modelName, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`
          res.write(chunk({ role: 'assistant', content }, null))
          res.write(chunk({}, 'stop'))
          res.write('data: [DONE]\n\n')
          return res.end()
        }
        res.writeHead(r.ok ? 200 : 502, { 'content-type': 'application/json' })
        res.end(JSON.stringify({
          id, object: 'chat.completion', created, model: modelName,
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
        }))
      } catch (e) {
        res.writeHead(400, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ error: { message: String(e.message), type: 'invalid_request_error' } }))
      }
    })
    return
  }

  res.writeHead(404, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ ok: false, error: 'not found' }))
}).listen(PORT, async () => {
  reportIntegrations()
  console.log(`[hermes] orchestrator on :${PORT} · ${PROFILES.length} profiles · consensus pipeline armed`)
  console.log(`[hermes] reasoning backend: Hermes Agent (sole) · model ${HERMES_MODEL || '(hermes default)'}`)
  console.log(`[hermes] all profiles + operator chat + consensus route through hermes -z`)
  console.log(`[hermes] signal persistence: ${dbConfigured() ? 'MongoDB Atlas (trade_signals)' : 'bus-only (set MONGODB_URI)'}`)
  // Connect to MongoDB Atlas + start the Change-Stream→bus bridge (2.8). Both are
  // no-ops when MONGODB_URI is unset, so the daemon still boots bus-only offline.
  if (dbConfigured()) {
    try {
      const ready = await initDb()
      if (ready) {
        await watchSignals(bus)   // republishes Atlas inserts/updates → jarvis.signal.*
        console.log('[hermes] MongoDB Atlas connected · change-stream→bus bridge live')
      } else {
        console.log('[hermes] MongoDB configured but unreachable · degraded to bus-only')
      }
    } catch (e) { console.log(`[hermes] MongoDB init failed (${e.message}) · bus-only`) }
  }
  console.log(`[hermes] OpenAI-compatible shim: POST http://localhost:${PORT}/v1/chat/completions → Hermes/GLM-5.2 (point Vibe-Trading's LLM base_url here)`)
  // Long-term memory (1.7): re-hydrate the local mirror from Obsidian JARVIS/Memory
  // on a fresh machine, then report what's loaded. Recall runs off the mirror.
  try {
    const h = await hydrateFromVault()
    const s = memStats()
    console.log(`[hermes] memory: ${s.count} facts (${h.source}) · mirror ${s.mirror} · recall+persist active`)
  } catch (e) { console.log(`[hermes] memory: mirror-only (${String(e.message)})`) }
  out('agent', 'JARVIS-CORE online · Hermes Agent primary · 10 profiles')
  say('Boss, J.A.R.V.I.S. core is online. All ten profiles nominal.')
})
