import { useStore } from '../store/useStore'
import type { Signal, Direction } from '../store/useStore'
import { PHASES } from '../theme'

// ── Biologically-inspired simulation engine ─────────────────────────────────
// A single requestAnimationFrame loop that mimics the real J.A.R.V.I.S. runtime:
// the spiking-brain neuromodulator dynamics, developmental phase progression,
// concept formation, multi-agent consensus, and the trade-signal lifecycle.
// When the real Python brain + Hermes profiles are online, /server/index.mjs
// streams their state into the exact same store and this file is disabled.

const CONCEPT_POOL = [
  'liquidity-sweep', 'fair-value-gap', 'order-block', 'trend-continuation',
  'london-session', 'bullish-divergence', 'supply-zone', 'demand-zone',
  'break-of-structure', 'news-caution', 'risk-on-regime', 'mean-reversion',
  'volume-node', 'operator-morning-routine', 'obsidian-link', 'stop-hunt',
  'range-compression', 'momentum-burst', 'dxy-inverse', 'session-open',
]
const SYMBOLS = ['XAUUSD', 'EURUSD', 'GBPJPY', 'BTCUSD', 'US30', 'NAS100']

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const digitsFor = (sym: string) => (sym === 'XAUUSD' ? 2 : sym.includes('USD') && sym.length === 6 ? 4 : 2)

// A compact, real Pine v5 template parameterised by the live symbol + R:R — the
// shape JARVIS-PINESCRIPT emits. Used in sim mode; the live daemon publishes its
// own via jarvis.tv.apply which overrides this.
function pineFor(symbol: string, rr: number): string {
  return `//@version=5
strategy("JARVIS ${symbol} · ICT v3", overlay=true)
emaFast = ta.ema(close, 50)
emaSlow = ta.ema(close, 200)
bias    = emaFast > emaSlow
fvg     = low > high[2]
bos     = ta.crossover(close, ta.highest(high, 20)[1])
long    = bias and fvg and bos
tp = close * (1 + ${(0.003 * rr).toFixed(4)})
sl = close * (1 - 0.003)
if long
    strategy.entry("L", strategy.long)
    strategy.exit("X", "L", limit=tp, stop=sl)
plotshape(long, style=shape.triangleup, color=color.lime, location=location.belowbar)`
}

// oscillator phases for the four neuromodulators
let osc = [0, 1.7, 3.1, 4.6]

type Phase = 'AWAITING' | 'BUILDING' | 'CONFIRMED' | 'MONITORING' | 'RESOLVED'
let tradePhase: Phase = 'BUILDING'
let phaseT = 0 // seconds in current phase
let nextConfirmIn = rnd(9, 16) // seconds until a setup confirms
let resolveT = 0

let conceptTimer = 0
let msTimer = 0          // market-structure refresh cadence
let simStratVer = 0      // sim strategy build number
let lastEmit = 0
let started = false
let live = false // when the real bus takes over, the sim stands down
let signalsExternal = false // when the DB (MongoDB Atlas) drives signals, the sim stops faking them

export function stopEngine() {
  if (!live) useStore.getState().emit('brain', 'live bus active · in-browser sim standing down')
  live = true
}

// Granular takeover: stop only the trade-signal state machine (MongoDB Atlas is
// the source of truth) while brain/market ambiance keeps running until the full bus
// takes over via stopEngine().
export function setSignalsExternal(v: boolean) {
  if (v && !signalsExternal) useStore.getState().emit('brain', 'signals · DB live · sim signals standing down')
  signalsExternal = v
}

function makeSignal(symbol: string, price: number): Signal {
  const direction: Direction = Math.random() > 0.45 ? 'BUY' : 'SELL'
  const digits = symbol === 'XAUUSD' ? 2 : symbol.includes('USD') && symbol.length === 6 ? 4 : 2
  const p = (n: number) => Number(n.toFixed(digits))
  const risk = price * rnd(0.0018, 0.004)
  const rr = rnd(1.6, 3.4)
  const entry = p(price + rnd(-1, 1) * risk * 0.2)
  const sl = p(direction === 'BUY' ? entry - risk : entry + risk)
  const tp = p(direction === 'BUY' ? entry + risk * rr : entry - risk * rr)
  const slPct = Math.abs((sl - entry) / entry) * 100
  const tpPct = Math.abs((tp - entry) / entry) * 100
  return {
    id: `SIG-${Math.floor(rnd(10000, 99999))}`,
    symbol, direction, entry, tp, sl,
    tpPct: Number(tpPct.toFixed(2)),
    slPct: Number(slPct.toFixed(2)),
    rr: Number(rr.toFixed(2)),
    accuracy: Number(rnd(81, 94).toFixed(1)),
    confidence: Math.round(rnd(78, 97)),
    timestamp: Date.now(),
    status: 'MONITORING',
    pnlPct: 0,
  }
}

// seed some historical signals so the SIGNALS / PERFORMANCE screens are alive
function seedHistory() {
  const s = useStore.getState()
  let base = 2400
  for (let i = 0; i < 46; i++) {
    const sym = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
    const sig = makeSignal(sym, base + rnd(-30, 30))
    const win = Math.random() < 0.83
    sig.status = win ? 'TP HIT' : 'SL HIT'
    sig.pnlPct = Number((win ? sig.tpPct : -sig.slPct).toFixed(2))
    sig.timestamp = Date.now() - (46 - i) * 3600_000 * rnd(6, 30)
    s.pushHistory(sig)
    base += sig.pnlPct
  }
}

export function startEngine() {
  if (started) return
  started = true
  const st = useStore.getState
  seedHistory()
  st().emit('brain', 'global-workspace ignition · cortical broadcast')
  st().emit('agent', 'JARVIS-CORE online · GLM-5.2 primary, Hermes-4 fallback')
  st().speak('Boss, J.A.R.V.I.S. core is online. All ten profiles nominal.')

  let last = performance.now()

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    // once the real bus takes over, keep the loop alive but stop mutating state
    if (live) { requestAnimationFrame(frame); return }
    const s = useStore.getState()

    // ── developmental brain step counter ──
    const step = s.step + Math.round(rnd(4, 11))
    let phaseIndex = s.phaseIndex
    for (let i = 0; i < PHASES.length; i++) {
      if (step < PHASES[i].until) { phaseIndex = i; break }
    }

    // ── neuromodulators: slow oscillation + noise, arousal spikes on events ──
    osc = osc.map((o, i) => o + dt * (0.35 + i * 0.08))
    const halted = s.halted
    const base = halted ? 0.12 : 0.5
    const nm = {
      dopamine: clamp01(base + Math.sin(osc[0]) * 0.28 + rnd(-0.03, 0.03) + (tradePhase === 'CONFIRMED' ? 0.3 : 0)),
      acetylcholine: clamp01(base + Math.sin(osc[1]) * 0.24 + rnd(-0.03, 0.03) + (s.speaking ? 0.25 : 0)),
      norepinephrine: clamp01((halted ? 0.7 : 0.4) + Math.sin(osc[2]) * 0.3 + rnd(-0.03, 0.03)),
      serotonin: clamp01(0.5 + Math.sin(osc[3]) * 0.18 + rnd(-0.02, 0.02) - (halted ? 0.3 : 0)),
    }

    // ── prediction error rolling window ──
    const perr = s.predErr.slice()
    const spike = tradePhase === 'CONFIRMED' || Math.random() < 0.04
    perr.push(clamp01(0.25 + Math.abs(Math.sin(osc[0] * 1.7)) * 0.35 + (spike ? rnd(0.2, 0.5) : 0) + rnd(-0.08, 0.08)))
    if (perr.length > 120) perr.shift()

    // ── region activity (15 regions) ──
    const regionActivity = s.regionActivity.map((v, i) =>
      clamp01(v * 0.9 + (0.3 + Math.abs(Math.sin(osc[i % 4] + i)) * 0.6) * 0.1 + rnd(-0.05, 0.05)))

    // ── concept formation ──
    let concepts = s.concepts
    let memoryFormations = s.memoryFormations
    conceptTimer += dt
    if (conceptTimer > 1.4 || concepts.length === 0) {
      conceptTimer = 0
      const n = 5
      concepts = Array.from({ length: n }, () => ({
        label: CONCEPT_POOL[Math.floor(Math.random() * CONCEPT_POOL.length)],
        strength: rnd(0.4, 1),
      })).sort((a, b) => b.strength - a.strength)
      if (Math.random() < 0.5) {
        memoryFormations++
        if (Math.random() < 0.3) s.emit('brain', `concept formed · ${concepts[0].label} (${(concepts[0].strength * 100) | 0}%)`)
      }
    }

    // ── market price random walk ──
    const price = Number((s.price + rnd(-1, 1) * s.price * 0.0004).toFixed(s.symbol === 'XAUUSD' ? 2 : 4))

    s.setBrain({ step, phaseIndex, neuromods: nm, predErr: perr, concepts, regionActivity, memoryFormations })
    s.setMarket(s.symbol, price)

    // ── market structure panel (sim): S/R bands around the live price ──
    msTimer += dt
    if (!signalsExternal && (msTimer > 1.5 || !s.marketStructure)) {
      msTimer = 0
      const dg = digitsFor(s.symbol)
      const p = (n: number) => Number(n.toFixed(dg))
      const ob = price * 0.0016, fv = price * 0.003
      s.setMarketStructure({
        symbol: s.symbol,
        bias: s.nextEntry.direction === 'BUY' ? 'BULLISH' : 'BEARISH',
        orderBlock: [p(price - ob), p(price + ob)],
        fvg: [p(price - fv), p(price - fv * 0.6)],
        liquidity: p(price - price * 0.004),
      })
    }

    // ── voice waveform ──
    if (s.speaking) {
      s.setWaveform(Array.from({ length: 30 }, () => rnd(0.15, 1)))
    } else {
      s.setWaveform(s.waveform.map((w) => Math.max(0.06, w * 0.85)))
    }

    // ── trade-signal state machine (skipped when the DB drives signals) ──
    if (!halted && !signalsExternal) tradePhase = advanceTrade(dt, s, price)

    // occasional agent chatter
    lastEmit += dt
    if (lastEmit > 3.2 && Math.random() < 0.4) {
      lastEmit = 0
      const msgs = [
        'JARVIS-MARKET · H4 order-block tagged, bias retained',
        'JARVIS-NEWS · Forex Factory sync · no red flags in 4h window',
        'JARVIS-BACKTEST · 312 trades · win-rate 86.4%',
        'JARVIS-VALIDATOR · Monte-Carlo pass · not sequence-dependent',
        'JARVIS-PC · organized 14 files → HDD/Screenshots',
        'JARVIS-PINESCRIPT · v5 script applied to active chart',
      ]
      s.emit('agent', msgs[Math.floor(Math.random() * msgs.length)])
    }

    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function advanceTrade(dt: number, s: ReturnType<typeof useStore.getState>, price: number): Phase {
  phaseT += dt
  const set = useStore.getState()

  switch (tradePhase) {
    case 'BUILDING': {
      // NEXT ENTRY POINT confidence arc fills toward a confirmation
      const conf = Math.min(100, (phaseT / nextConfirmIn) * 100 + rnd(-2, 2))
      const dir: Direction = s.nextEntry.direction
      const risk = price * 0.003
      set.setNextEntry({
        scanning: conf < 12,
        direction: dir,
        entryLow: Number((price - risk * 0.3).toFixed(2)),
        entryHigh: Number((price + risk * 0.3).toFixed(2)),
        tp: Number((dir === 'BUY' ? price + risk * 2.4 : price - risk * 2.4).toFixed(2)),
        sl: Number((dir === 'BUY' ? price - risk : price + risk).toFixed(2)),
        rr: 2.4,
        confidence: Math.max(0, conf),
      })
      if (conf >= 75 && !annObj.forming) {
        annObj.forming = true
        set.speak('Boss, a setup is forming. Confidence crossing seventy five percent.')
        set.emit('agent', 'JARVIS-STRATEGY · setup forming · confidence ≥ 75%')
      }
      if (phaseT >= nextConfirmIn) {
        annObj.forming = false
        phaseT = 0
        return confirmSignal(set, price)
      }
      return 'BUILDING'
    }
    case 'MONITORING': {
      const sig = s.signal
      if (!sig) return 'BUILDING'
      // walk price; resolve at TP or SL
      const hitTP = sig.direction === 'BUY' ? price >= sig.tp : price <= sig.tp
      const hitSL = sig.direction === 'BUY' ? price <= sig.sl : price >= sig.sl
      // nudge market toward resolution so demos resolve in reasonable time
      const drift = (sig.direction === 'BUY' ? 1 : -1) * (Math.random() < 0.56 ? 1 : -1)
      set.setMarket(s.symbol, Number((price + drift * price * 0.0006).toFixed(s.symbol === 'XAUUSD' ? 2 : 4)))
      if (hitTP || hitSL) {
        const win = hitTP
        const done: Signal = { ...sig, status: win ? 'TP HIT' : 'SL HIT', pnlPct: Number((win ? sig.tpPct : -sig.slPct).toFixed(2)) }
        set.setSignal(done)
        set.setSignalStatus(win ? 'TP HIT' : 'SL HIT')
        set.pushHistory(done)
        set.setStatus(win ? 'TP HIT' : 'SL HIT', win ? 'signal' : 'warn')
        set.emit('agent', `JARVIS-TRADEREPORT · ${sig.symbol} ${win ? 'TP HIT +' + done.pnlPct + '%' : 'SL HIT ' + done.pnlPct + '%'}`)
        set.speak(win
          ? 'Boss, take profit hit. Trade closed in profit.'
          : 'Boss, stop loss hit. Position closed, risk contained.')
        resolveT = 0
        return 'RESOLVED'
      }
      return 'MONITORING'
    }
    case 'RESOLVED': {
      resolveT += dt
      if (resolveT >= 8) {
        set.setSignalStatus('AWAITING')
        set.setSignal(null)
        set.setStatus('IDLE', 'normal')
        phaseT = 0
        nextConfirmIn = rnd(10, 18)
        annObj.forming = false
        return 'BUILDING'
      }
      return 'RESOLVED'
    }
    default:
      return 'BUILDING'
  }
}

const annObj = { forming: false }

function confirmSignal(set: ReturnType<typeof useStore.getState>, price: number): Phase {
  const sym = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]
  set.setMarket(sym, price)
  const sig = makeSignal(sym, price)
  set.setSignal(sig)
  set.setSignalStatus('MONITORING')
  set.setStatus('SIGNAL CONFIRMED', 'signal')
  // strategy status + generated PineScript for the TRADING panels (sim source)
  const checklist = [
    { label: 'HTF bias aligned', ok: true },
    { label: 'Order block tapped', ok: true },
    { label: 'FVG present', ok: true },
    { label: 'Backtest ≥ 80%', ok: sig.accuracy >= 80 },
    { label: 'RR ≥ 1.5', ok: sig.rr >= 1.5 },
  ]
  set.setStrategy({
    version: `v3.${++simStratVer} · ICT-CONFLUENCE`,
    accuracy: sig.accuracy,
    checklist,
    consensusPassed: checklist.filter((c) => c.ok).length,
    consensusTotal: checklist.length,
  })
  set.setPineScript(pineFor(sig.symbol, sig.rr))
  set.setNextEntry({ ...useStore.getState().nextEntry, scanning: true, confidence: 0, direction: Math.random() > 0.5 ? 'BUY' : 'SELL' })
  set.emit('agent', `JARVIS-TRADEREPORT · ${sig.direction} ${sig.symbol} @ ${sig.entry} · RR ${sig.rr} · conf ${sig.confidence}`)
  set.emit('brain', 'R-STDP armed · motor pathway reinforced on outcome')
  set.speak(`Boss, signal confirmed. ${sig.direction} ${sym}. Confidence ${sig.confidence} percent.`)
  // return to normal mood after the 2s green surge is handled in the orb
  setTimeout(() => {
    const s = useStore.getState()
    if (!s.halted && s.signalStatus === 'MONITORING') s.setStatus('MONITORING', 'normal')
  }, 2000)
  return 'MONITORING'
}
