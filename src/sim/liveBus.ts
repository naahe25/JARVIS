import { useStore } from '../store/useStore'
import type { Direction } from '../store/useStore'
import { PHASES } from '../theme'

// Connects the dashboard to the real J.A.R.V.I.S. bus bridge (server/bus.mjs).
// If the socket connects, live NATS state drives the store and the in-browser
// simulation stands down. If it never connects, the caller keeps the sim running.

const WS_URL = (import.meta.env.VITE_BUS_WS as string) || 'ws://localhost:8787'

export function connectLiveBus(onLive: () => void): void {
  let ws: WebSocket
  try {
    ws = new WebSocket(WS_URL)
  } catch {
    return
  }

  ws.onopen = () => {
    useStore.getState().emit('brain', `bus connected · ${WS_URL}`)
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
    }
  }

  ws.onerror = () => { /* stays on local sim */ }
}
