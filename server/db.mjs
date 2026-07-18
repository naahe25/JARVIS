// ── Server-side MongoDB layer (daemon ⇄ Atlas) ───────────────────────────────
// The single place the backend touches MongoDB Atlas. It:
//   • persists confirmed trade signals + their outcomes (writes),
//   • serves history + the active signal + GLE generations (reads, via the
//     daemon's /db/* endpoints), and
//   • opens a Change Stream on `trade_signals` that republishes inserts/updates
//     onto the bus (jarvis.signal.confirmed / jarvis.signal.outcome) so the
//     frontend updates in realtime — the Change-Streams→WebSocket bridge the
//     directive (2.8) calls for.
// DORMANT-SAFE: with no MONGODB_URI (or the `mongodb` driver missing) every call
// is a no-op / returns empty, and the daemon runs exactly as before.
import 'dotenv/config'

const URI = (process.env.MONGODB_URI || '').trim()
const DB_NAME = (process.env.MONGODB_DB || 'jarvis').trim()
const COLL = {
  signals: 'trade_signals',
  generations: 'gle_generations',
  chromosomes: 'chromosomes',
  vibeRuns: 'vibe_runs',
  behaviorProfiles: 'behavior_profiles',
}

let db = null
let state = 'idle' // idle | ready | failed

/** True if a MONGODB_URI is configured (boot-time log only). */
export function dbConfigured() {
  return Boolean(URI)
}

/** True once a live connection is established. */
export function mongoReady() {
  return state === 'ready'
}

async function getDb() {
  if (state === 'ready') return db
  if (state === 'failed') return null
  if (!URI) { state = 'failed'; return null }
  try {
    const { MongoClient } = await import('mongodb')
    const client = new MongoClient(URI, { serverSelectionTimeoutMS: 8000 })
    await client.connect()
    db = client.db(DB_NAME)
    state = 'ready'
    console.log(`[db] MongoDB connected · ${DB_NAME}`)
    return db
  } catch (e) {
    state = 'failed'
    console.log(`[db] MongoDB unavailable (${e.message}); bus-only mode.`)
    return null
  }
}

/** Eagerly connect at boot so mongoReady() is accurate; safe to await or ignore. */
export async function initDb() {
  await getDb()
  return mongoReady()
}

// ── writes ───────────────────────────────────────────────────────────────────
/** Insert a freshly confirmed signal (status ACTIVE). `sig` is the daemon signal. */
export async function recordSignal(sig) {
  const d = await getDb()
  if (!d) return
  try {
    await d.collection(COLL.signals).insertOne({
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
      created_at: new Date().toISOString(),
      closed_at: null,
    })
  } catch (e) { console.log('[db] recordSignal failed:', e.message) }
}

/** Close out a signal on TP/SL, matched on signal_code. Append-only status flip. */
export async function recordOutcome(signalCode, status, pnlPct) {
  const d = await getDb()
  if (!d) return
  try {
    await d.collection(COLL.signals).updateOne(
      { signal_code: signalCode },
      { $set: { status, pnl_pct: pnlPct, closed_at: new Date().toISOString() } },
    )
  } catch (e) { console.log('[db] recordOutcome failed:', e.message) }
}

/** Directive 2.8 — append a Vibe-Trading tool run to `vibe_runs`. `run` is
 * { tool, ok, args?, result?, at? }. Fire-and-forget from the Vibe MCP bridge. */
export async function recordVibeRun(run) {
  const d = await getDb()
  if (!d) return
  try {
    await d.collection(COLL.vibeRuns).insertOne({
      tool: run.tool,
      ok: Boolean(run.ok),
      args: run.args ?? null,
      result: run.result ?? null,
      created_at: new Date(run.at || Date.now()).toISOString(),
    })
  } catch (e) { console.log('[db] recordVibeRun failed:', e.message) }
}

/** Directive 2.3.3 / 3.10 — persist an analyze_trade_journal behavior profile to
 * `behavior_profiles`. `bp` is the normalized snapshot from the Vibe MCP bridge. */
export async function recordBehaviorProfile(bp) {
  const d = await getDb()
  if (!d) return
  try {
    await d.collection(COLL.behaviorProfiles).insertOne({
      disposition: bp.disposition ?? null,
      overtrading: bp.overtrading ?? null,
      momentum_chasing: bp.momentumChasing ?? null,
      anchoring: bp.anchoring ?? null,
      win_rate: bp.winRate ?? null,
      holding_days: bp.holdingDays ?? null,
      created_at: new Date().toISOString(),
    })
  } catch (e) { console.log('[db] recordBehaviorProfile failed:', e.message) }
}

// ── reads (served by the daemon /db/* endpoints) ─────────────────────────────
export async function getActiveSignal() {
  const d = await getDb()
  if (!d) return null
  try {
    return await d.collection(COLL.signals).findOne(
      { status: 'ACTIVE' }, { sort: { created_at: -1 }, projection: { _id: 0 } },
    )
  } catch (e) { console.log('[db] getActiveSignal failed:', e.message); return null }
}

export async function getRecentSignals(limit = 50) {
  const d = await getDb()
  if (!d) return []
  try {
    return await d.collection(COLL.signals)
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 }).limit(Math.min(500, Math.max(1, limit))).toArray()
  } catch (e) { console.log('[db] getRecentSignals failed:', e.message); return [] }
}

export async function getGenerations(limit = 200) {
  const d = await getDb()
  if (!d) return []
  try {
    return await d.collection(COLL.generations)
      .find({}, { projection: { _id: 0 } })
      .sort({ generation: -1 }).limit(Math.min(500, Math.max(1, limit))).toArray()
  } catch (e) { console.log('[db] getGenerations failed:', e.message); return [] }
}

// ── realtime: Change Stream → bus bridge ─────────────────────────────────────
// Requires a replica-set / Atlas (Change Streams aren't available on standalone
// mongod). Falls back silently: if watch() throws, the daemon's own publishes
// (recordSignal is called right beside bus.publish in daemon.mjs) still drive the
// UI, so realtime degrades to "as-fast-as-the-daemon" rather than breaking.
export async function watchSignals(bus) {
  const d = await getDb()
  if (!d || !bus?.publish) return
  try {
    const stream = d.collection(COLL.signals).watch([], { fullDocument: 'updateLookup' })
    stream.on('change', (ev) => {
      const doc = ev.fullDocument
      if (!doc) return
      if (ev.operationType === 'insert' && doc.status === 'ACTIVE') {
        bus.publish('jarvis.signal.confirmed', {
          id: doc.signal_code, symbol: doc.symbol, direction: doc.direction,
          entry: doc.entry, tp: doc.tp, tp_pct: doc.tp_pct, sl: doc.sl, sl_pct: doc.sl_pct,
          rr: doc.rr, accuracy: doc.accuracy, confidence: doc.confidence,
          timestamp: Date.parse(doc.created_at) || Date.now(),
        })
      } else if (ev.operationType === 'update' && (doc.status === 'TP HIT' || doc.status === 'SL HIT')) {
        bus.publish('jarvis.signal.outcome', { ...doc, status: doc.status, pnl_pct: doc.pnl_pct })
      }
    })
    stream.on('error', (e) => console.log('[db] change-stream error:', e.message))
    console.log('[db] Change Stream watching trade_signals → bus')
  } catch (e) {
    console.log(`[db] Change Streams unavailable (${e.message}); daemon publishes drive realtime.`)
  }
}
