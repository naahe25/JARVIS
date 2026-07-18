// ── MongoDB → store hydration ────────────────────────────────────────────────
// When the daemon reports a live MongoDB connection, this makes Mongo the source
// of truth for trade signals: it probes the daemon, loads real history + the
// active signal over REST, and tells the sim to stop faking signals. REALTIME is
// already handled by the bus WS (`src/sim/liveBus.ts` writes `jarvis.signal.*`
// into the store), so there is nothing to subscribe to here. When the DB is not
// connected this is a pure no-op and the simulation is unaffected.
import { useStore, type Signal, type SignalStatus, type Direction } from '../store/useStore'
import { setSignalsExternal } from '../sim/engine'
import { probeDb } from './client'
import { fetchActiveSignal, fetchRecentSignals, type TradeSignal } from './signals'

/** Map a DB doc (snake_case, status ACTIVE) → the store's Signal shape. */
export function toStoreSignal(r: TradeSignal): Signal {
  const status: SignalStatus = r.status === 'ACTIVE' ? 'MONITORING' : r.status
  return {
    id: r.signal_code || r._id || `SIG-${Date.now()}`,
    symbol: r.symbol,
    direction: r.direction as Direction,
    entry: r.entry,
    tp: r.tp,
    tpPct: r.tp_pct ?? 0,
    sl: r.sl,
    slPct: r.sl_pct ?? 0,
    rr: r.rr ?? 0,
    accuracy: r.accuracy ?? 0,
    confidence: r.confidence ?? 0,
    timestamp: Date.parse(r.created_at) || Date.now(),
    status,
    pnlPct: r.pnl_pct ?? 0,
  }
}

/**
 * Probe the DB and, if live, hydrate real signal state. Returns a cleanup fn
 * (currently a no-op — realtime lives on the bus WS). No-op when Mongo is down.
 */
export async function hydrateFromDb(): Promise<() => void> {
  const live = await probeDb()
  if (!live) return () => {}

  const s = useStore.getState()
  setSignalsExternal(true) // sim stops faking signals; Mongo is the truth now
  s.setDataSource('db')    // provenance: real MongoDB Atlas (Directive 1.11 honesty)
  // the "forming setup" arc is a pre-signal concept the DB doesn't model — show a
  // clean scanning state instead of a frozen fake one until a real signal lands
  s.setNextEntry({ ...s.nextEntry, scanning: true, confidence: 0 })

  // history (closed + open, most-recent-first — matches pushHistory ordering)
  try {
    const rows = await fetchRecentSignals(200)
    s.setHistory(rows.map(toStoreSignal)) // real DB, honestly empty until signals exist
  } catch { /* keep whatever is there */ }

  // current open signal
  try {
    const active = await fetchActiveSignal()
    if (active) { const sig = toStoreSignal(active); s.setSignal(sig); s.setSignalStatus(sig.status) }
  } catch { /* ignore */ }

  s.emit('brain', 'MongoDB hydrated · signals live (realtime via bus)')
  return () => {}
}
