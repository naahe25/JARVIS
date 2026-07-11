// ── Trade-signal reads (MongoDB via the daemon) ──────────────────────────────
// History + the active signal come from the daemon's REST endpoints, which query
// the `trade_signals` collection. REALTIME does NOT live here: new/updated
// signals already stream over the bus WS (:8787) — the daemon publishes
// `jarvis.signal.confirmed` / `jarvis.signal.outcome` (fed by a MongoDB Change
// Stream), and `src/sim/liveBus.ts` writes them into the store. So this module is
// read-on-load only; when the DB is unconfigured every call returns empty.
import { dbGet, dbReady } from './client'

export interface TradeSignal {
  _id?: string
  signal_code: string | null
  symbol: string
  direction: 'BUY' | 'SELL'
  entry: number
  tp: number
  tp_pct: number | null
  sl: number
  sl_pct: number | null
  rr: number | null
  position_size: number | null
  accuracy: number | null
  confidence: number | null
  timeframe: string | null
  est_duration: string | null
  status: 'ACTIVE' | 'TP HIT' | 'SL HIT'
  pnl_pct: number
  created_at: string
  closed_at: string | null
}

/** The most recent still-open signal (LIVE SIGNAL / NEXT ENTRY source of truth). */
export async function fetchActiveSignal(): Promise<TradeSignal | null> {
  if (!dbReady()) return null
  const data = await dbGet<TradeSignal | null>('/signals/active')
  return data ?? null
}

/** Most recent signals (any status) for the SIGNALS list. */
export async function fetchRecentSignals(limit = 50): Promise<TradeSignal[]> {
  if (!dbReady()) return []
  const data = await dbGet<TradeSignal[]>(`/signals/recent?limit=${limit}`)
  return data ?? []
}
