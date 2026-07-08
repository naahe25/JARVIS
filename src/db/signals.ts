// ── Trade-signal data layer ──────────────────────────────────────────────────
// Real reads + realtime for the LIVE SIGNAL / SIGNALS / PERFORMANCE panels. Every
// function is a no-op-friendly wrapper: when the DB is unconfigured it returns
// empty/null and the caller keeps using the simulation engine (see db/client.ts).
import { supabase, dbReady } from './client'

export interface TradeSignal {
  id: string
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
  if (!dbReady || !supabase) return null
  const { data, error } = await supabase
    .from('trade_signals')
    .select('*')
    .eq('status', 'ACTIVE')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) { console.warn('[db] fetchActiveSignal', error.message); return null }
  return (data as TradeSignal) ?? null
}

/** Most recent signals (any status) for the SIGNALS list. */
export async function fetchRecentSignals(limit = 50): Promise<TradeSignal[]> {
  if (!dbReady || !supabase) return []
  const { data, error } = await supabase
    .from('trade_signals')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) { console.warn('[db] fetchRecentSignals', error.message); return [] }
  return (data as TradeSignal[]) ?? []
}

/**
 * Live-subscribe to every insert/update on trade_signals. Returns an unsubscribe
 * function (a no-op when the DB is unconfigured). Drives the dashboard in realtime.
 */
export function subscribeSignals(onChange: (row: TradeSignal) => void): () => void {
  if (!dbReady || !supabase) return () => {}
  const channel = supabase
    .channel('trade_signals')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trade_signals' },
      (payload) => { if (payload.new) onChange(payload.new as TradeSignal) },
    )
    .subscribe()
  return () => { void supabase.removeChannel(channel) }
}
