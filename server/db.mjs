// ── Server-side Supabase writer (daemon → DB) ────────────────────────────────
// Persists confirmed trade signals + their outcomes so the frontend
// (src/db/hydrate.ts) can read history and live-subscribe. DORMANT-SAFE: if
// SUPABASE_URL / SUPABASE_SERVICE_KEY aren't set (or supabase-js isn't installed),
// every call is a no-op and the daemon runs exactly as before.
import 'dotenv/config'

let client = null
let state = 'idle' // idle | ready | failed

async function getClient() {
  if (state === 'ready') return client
  if (state === 'failed') return null
  const url = (process.env.SUPABASE_URL || '').trim()
  const key = (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
  if (!url || !key) { state = 'failed'; return null }
  try {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(url, key, { auth: { persistSession: false } })
    state = 'ready'
    console.log(`[db] Supabase writer on · ${url}`)
    return client
  } catch (e) {
    state = 'failed'
    console.log(`[db] Supabase writer unavailable (${e.message}); bus-only.`)
    return null
  }
}

/** True if keys are present — lets the daemon log DB status at boot. */
export function dbConfigured() {
  return Boolean(
    (process.env.SUPABASE_URL || '').trim() &&
    (process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || '').trim(),
  )
}

/** Insert a freshly confirmed signal (status ACTIVE). `sig` is the daemon signal. */
export async function recordSignal(sig) {
  const c = await getClient()
  if (!c) return
  try {
    const { error } = await c.from('trade_signals').insert({
      signal_code: sig.id,
      symbol: sig.symbol,
      direction: sig.direction,
      entry: sig.entry,
      tp: sig.tp,
      tp_pct: sig.tp_pct,
      sl: sig.sl,
      sl_pct: sig.sl_pct,
      rr: sig.rr,
      position_size: sig.position_size,
      accuracy: sig.accuracy,
      confidence: sig.confidence,
      timeframe: sig.timeframe,
      est_duration: sig.est_duration,
      status: 'ACTIVE',
      pnl_pct: 0,
    })
    if (error) console.log('[db] recordSignal:', error.message)
  } catch (e) { console.log('[db] recordSignal failed:', e.message) }
}

/** Close out a signal on TP/SL. Matches on the SIG-xxxxx signal_code. */
export async function recordOutcome(signalCode, status, pnlPct) {
  const c = await getClient()
  if (!c) return
  try {
    const { error } = await c.from('trade_signals')
      .update({ status, pnl_pct: pnlPct, closed_at: new Date().toISOString() })
      .eq('signal_code', signalCode)
    if (error) console.log('[db] recordOutcome:', error.message)
  } catch (e) { console.log('[db] recordOutcome failed:', e.message) }
}
