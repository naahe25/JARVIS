// ── Supabase → store hydration ───────────────────────────────────────────────
// When the DB is configured, this makes Supabase the source of truth for trade
// signals: it loads real history + the active signal, subscribes to realtime, and
// tells the sim to stop faking signals (brain/market ambiance keeps running until
// the full WS bus takes over). When the DB is NOT configured it is a pure no-op,
// so the simulation is unaffected until keys exist.
import { useStore, type Signal, type SignalStatus, type Direction } from '../store/useStore'
import { setSignalsExternal } from '../sim/engine'
import { dbReady } from './client'
import { fetchActiveSignal, fetchRecentSignals, subscribeSignals, type TradeSignal } from './signals'

/** Map a DB row (snake_case, status ACTIVE) → the store's Signal shape. */
export function toStoreSignal(r: TradeSignal): Signal {
  const status: SignalStatus = r.status === 'ACTIVE' ? 'MONITORING' : r.status
  return {
    id: r.signal_code || r.id,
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
 * Begin DB-driven signal hydration. Returns an unsubscribe function. No-op (and
 * returns a no-op cleanup) when the DB is unconfigured.
 */
export async function hydrateFromDb(): Promise<() => void> {
  if (!dbReady) return () => {}
  const s = useStore.getState()
  setSignalsExternal(true) // sim stops faking signals; DB is the truth now
  // the "forming setup" arc is a pre-signal concept the DB doesn't model — show a
  // clean scanning state instead of a frozen fake one until a real signal lands
  s.setNextEntry({ ...s.nextEntry, scanning: true, confidence: 0 })

  // history (closed + open, most-recent-first — matches pushHistory ordering)
  try {
    const rows = await fetchRecentSignals(200)
    if (rows.length) s.setHistory(rows.map(toStoreSignal))
    else s.setHistory([]) // real DB, honestly empty until the daemon produces signals
  } catch { /* keep whatever is there */ }

  // current open signal
  try {
    const active = await fetchActiveSignal()
    if (active) { const sig = toStoreSignal(active); s.setSignal(sig); s.setSignalStatus(sig.status) }
  } catch { /* ignore */ }

  // realtime: new/updated signals flow straight into the store
  const unsub = subscribeSignals((row) => {
    const st = useStore.getState()
    const sig = toStoreSignal(row)
    if (sig.status === 'MONITORING') {
      st.setSignal(sig); st.setSignalStatus('MONITORING')
      st.setStatus('SIGNAL CONFIRMED', 'signal')
    } else {
      // resolved (TP/SL): update the live card, record to history, reflect mood
      st.setSignal(sig); st.setSignalStatus(sig.status)
      st.pushHistory(sig)
      st.setStatus(sig.status, sig.status === 'TP HIT' ? 'signal' : 'warn')
    }
  })
  s.emit('brain', 'Supabase hydrated · signals live')
  return unsub
}
