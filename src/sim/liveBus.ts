import { useStore } from '../store/useStore'
import type { Direction } from '../store/useStore'
import { PHASES } from '../theme'

// Connects the dashboard to the real J.A.R.V.I.S. bus bridge (server/bus.mjs).
// If the socket connects, live NATS state drives the store and the in-browser
// simulation stands down. If it never connects, the caller keeps the sim running.

const WS_URL = (import.meta.env.VITE_BUS_WS as string) || 'ws://localhost:8787'

// The live socket, held so the UI can publish back onto the bus (browser → NATS,
// decoded by server/bus.mjs). Null until connected; busSend is a no-op otherwise.
let liveWs: WebSocket | null = null

/** Publish a subject onto the real bus from the browser (e.g. Apply-to-Chart).
 *  Returns true if it was sent; false if the live bus isn't connected. */
export function busSend(subject: string, payload: unknown): boolean {
  if (!liveWs || liveWs.readyState !== WebSocket.OPEN) return false
  try { liveWs.send(JSON.stringify({ subject, payload })); return true } catch { return false }
}

export function connectLiveBus(onLive: () => void): void {
  let ws: WebSocket
  try {
    ws = new WebSocket(WS_URL)
  } catch {
    return
  }

  ws.onopen = () => {
    liveWs = ws
    const s = useStore.getState()
    s.emit('brain', `bus connected · ${WS_URL}`)
    // real bus took over — mark provenance live (unless Mongo already claimed 'db')
    if (s.dataSource === 'sim') s.setDataSource('live')
    onLive()
  }

  ws.onmessage = (ev) => {
    let msg: { subject: string; payload: any }
    try { msg = JSON.parse(ev.data) } catch { return }
    const s = useStore.getState()
    const p = msg.payload || {}

    switch (msg.subject) {
      case 'jarvis.brain.state': {
        const phaseIndex = Math.max(0, PHASES.findIndex((ph) => ph.name === p.phase))
        s.setBrain({
          step: p.step ?? s.step,
          phaseIndex: phaseIndex < 0 ? s.phaseIndex : phaseIndex,
          neuromods: p.neuromodulators ?? s.neuromods,
          predErr: [...s.predErr.slice(1), p.prediction_error ?? 0.3],
          concepts: (p.concepts ?? []).slice(0, 5),
          regionActivity: p.region_rates ? Object.values(p.region_rates as Record<string, number>).slice(0, 15).map((v) => Math.min(1, v * 6)) : s.regionActivity,
          memoryFormations: p.memory_formations ?? s.memoryFormations,
          pruningEvents: p.pruning_events ?? s.pruningEvents,
          // closed-loop telemetry (Directive 3.11 v3) — present once brain/run.py publishes them
          lastReward: p.last_reward ?? s.lastReward,
          appliedEliteGen: p.applied_elite_gen ?? s.appliedEliteGen,
          cognitiveLog: p.cognitive_log ?? s.cognitiveLog,
        })
        break
      }
      case 'jarvis.signal.confirmed': {
        s.setSignal({
          id: p.id ?? `SIG-${Date.now()}`,
          symbol: p.symbol, direction: p.direction as Direction,
          entry: p.entry, tp: p.tp, tpPct: p.tp_pct ?? p.tpPct ?? 0,
          sl: p.sl, slPct: p.sl_pct ?? p.slPct ?? 0,
          rr: p.rr, accuracy: p.accuracy, confidence: p.confidence,
          timestamp: p.timestamp ?? Date.now(), status: 'MONITORING', pnlPct: 0,
        })
        s.setSignalStatus('MONITORING')
        s.setStatus('SIGNAL CONFIRMED', 'signal')
        break
      }
      case 'jarvis.signal.outcome': {
        const won = p.status === 'TP HIT'
        if (s.signal) {
          const done = { ...s.signal, status: p.status, pnlPct: p.pnl_pct ?? 0 }
          s.setSignal(done); s.pushHistory(done)
        }
        s.setSignalStatus(p.status)
        s.setStatus(p.status, won ? 'signal' : 'warn')
        break
      }
      case 'jarvis.brain.reward':
        // real outcome flowing into R-STDP — show it on the BRAIN screen feed
        s.pushReward({ reward: Number(p.reward) || 0, source: p.source ?? 'outcome' })
        break
      case 'jarvis.brain.concept':
        // a pattern the brain discovered persisted long enough to be journaled
        s.pushBrainConcept({ label: String(p.label ?? '?'), step: Number(p.step) || 0 })
        s.emit('brain', `concept persisted · "${p.label}" → journaled to vault`)
        break
      case 'jarvis.voice.say':
        s.speak(p.text ?? '')
        break
      case 'jarvis.output':
        s.emit(p.kind === 'brain' ? 'brain' : 'agent', p.text ?? '')
        break
      case 'jarvis.risk.halt':
        s.setHalted(true); s.setStatus('HALTED', 'halt')
        break
      case 'jarvis.agent.status':
        s.emit('agent', `${p.profile ?? 'agent'} · ${p.text ?? ''}`)
        break
      case 'jarvis.market.report':
        s.setMarketStructure({
          symbol: p.symbol ?? s.symbol,
          bias: p.bias === 'BUY' ? 'BULLISH' : p.bias === 'SELL' ? 'BEARISH' : (p.bias ?? null),
          orderBlock: Array.isArray(p.ob) ? [p.ob[0], p.ob[1]] : null,
          fvg: Array.isArray(p.fvg) ? [p.fvg[0], p.fvg[1]] : null,
          liquidity: p.liquidity ?? null,
        })
        if (p.symbol && typeof p.price === 'number') s.setMarket(p.symbol, p.price)
        break
      case 'jarvis.market.quote':
        // real live price from the TradingView CDP relay — update only if it's
        // for the symbol currently in focus (avoids a background symbol's tick
        // overwriting the chart the operator is watching)
        if (p.symbol && typeof p.price === 'number' && p.symbol === s.symbol) s.setMarket(p.symbol, p.price)
        break
      case 'jarvis.market.live':
        // real market STRUCTURE read off the operator's live chart (CDP relay):
        // EMA-stack bias, real swing liquidity, real FVG / order block. Only for
        // the symbol in focus so it reflects the chart being watched.
        if (p.symbol === s.symbol) {
          if (typeof p.price === 'number') s.setMarket(p.symbol, p.price)
          s.setMarketStructure({
            symbol: p.symbol,
            bias: p.bias ?? null,
            orderBlock: Array.isArray(p.orderBlock) ? [p.orderBlock[0], p.orderBlock[1]] : null,
            fvg: Array.isArray(p.fvg) ? [p.fvg[0], p.fvg[1]] : null,
            liquidity: Array.isArray(p.liquidity) ? `${p.liquidity[0]} / ${p.liquidity[1]}` : null,
          })
        }
        break
      case 'jarvis.strategy.status':
        s.setStrategy({
          version: p.version ?? '—',
          accuracy: p.accuracy ?? 0,
          checklist: Array.isArray(p.checklist) ? p.checklist : [],
          consensusPassed: p.consensus?.passed ?? p.consensusPassed ?? 0,
          consensusTotal: p.consensus?.total ?? p.consensusTotal ?? 8,
        })
        break
      case 'jarvis.tv.apply':
        if (p.script) s.setPineScript(String(p.script))
        break
      case 'jarvis.vault.size':
        // Directive §2.7 vault audit report — surface a warning in the console so
        // the operator sees it alongside the verbal alert (jarvis.voice.say).
        if (p.warn) {
          const flagged = Array.isArray(p.flagged) ? p.flagged.length : 0
          s.emit('agent', `Vault audit: ${p.notes} notes · ${p.sizeMB}MB (${p.pctOfQuota}% of ${p.quotaMB}MB)` +
            (flagged ? ` · ${flagged} text-only violation(s)` : ' · over soft limit'))
          s.setStatus('VAULT SIZE WARNING', 'warn')
        }
        break
      case 'jarvis.vibe.state':
        s.setVibe({
          installed: p.installed ?? s.vibe.installed,
          enabled: p.enabled ?? s.vibe.enabled,
          liveBrokerTrading: p.liveBrokerTrading ?? s.vibe.liveBrokerTrading,
          broker: p.broker ?? s.vibe.broker,
          killEngaged: p.killEngaged ?? s.vibe.killEngaged,
          activeFactors: p.activeFactors ?? s.vibe.activeFactors,
          lastRun: p.lastRun ?? s.vibe.lastRun,
        })
        break
      case 'jarvis.vibe.behavior':
        s.setVibe({ behaviorProfile: {
          disposition: p.disposition ?? null, overtrading: p.overtrading ?? null,
          momentumChasing: p.momentumChasing ?? null, anchoring: p.anchoring ?? null,
          winRate: p.winRate ?? null, holdingDays: p.holdingDays ?? null,
        } })
        break
      case 'jarvis.pc.selfupdate.result': {
        // Directive 1.13. A run that applied + verified but isn't committed raises
        // the operator approve prompt; a completed commit (or any failure) clears it.
        if (p.ok && p.awaitingCommit) {
          s.setSelfUpdate({ runId: p.runId, summary: p.summary ?? 'self-update', changed: p.changed ?? [], t: Date.now() })
          s.emit('agent', `self-update verified · "${p.summary ?? ''}" · ${(p.changed ?? []).length} file(s) · awaiting your commit approval`)
        } else if (p.committed) {
          s.setSelfUpdate(null)
          s.emit('agent', `self-update committed · ${p.commit ?? ''} · ${(p.files ?? []).length} file(s) (not pushed)`)
        } else if (p.ok === false) {
          if (p.runId && s.selfUpdate?.runId === p.runId) s.setSelfUpdate(null)
          s.emit('agent', `self-update ${p.rolledBack ? 'rolled back' : 'failed'}${p.step ? ' @ ' + p.step : ''} · ${String(p.error ?? '').slice(0, 80)}`)
        } else if (p.ok && p.staged && !p.applied) {
          s.emit('agent', `self-update staged for review · ${(p.staged ?? []).length} file(s) · ${p.summary ?? ''}`)
        }
        break
      }
      case 'jarvis.gle.generation':
        s.pushGleGeneration({
          generation: p.generation ?? 0,
          best_fitness: p.best_fitness ?? null,
          mean_fitness: p.mean_fitness ?? null,
          worst_fitness: p.worst_fitness ?? null,
          diversity: p.diversity ?? null,
          mutation_pm: p.mutation_pm ?? null,
          population: p.population ?? null,
          best_genome: p.best_genome ?? null,
        })
        break
    }
  }

  ws.onerror = () => { /* stays on local sim */ }
  ws.onclose = () => { if (liveWs === ws) liveWs = null }
}
