// ── Settings persistence (Directive 1.12 / 3.12) ─────────────────────────────
// The SETTINGS Save button writes every changed value through here. Persistence
// order:
//   1. MongoDB Atlas `app_config` collection (append-only history + a `current`
//      doc) when MONGODB_URI is live, and
//   2. always a local JSON mirror on the HDD (config.local.json) so settings
//      survive and load even before Atlas is configured — dormant-safe.
// The running application state is updated immediately (no reload) by the caller
// republishing the relevant slices onto the bus (e.g. jarvis.settings.vibe).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'

const HDD = process.env.JARVIS_HDD || path.join(path.resolve(fileURLToPath(import.meta.url), '..', '..'), 'data', 'BrainState')
const LOCAL_DIR = fs.existsSync(HDD) ? HDD : process.cwd()
const LOCAL_FILE = path.join(LOCAL_DIR, 'config.local.json')
const COLL = 'app_config'
const DB_NAME = (process.env.MONGODB_DB || 'jarvis').trim()
const URI = (process.env.MONGODB_URI || '').trim()

// in-memory current config, seeded from disk at boot
let current = readLocal()

function readLocal() {
  try { return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8')) } catch { return {} }
}
function writeLocal(obj) {
  try { fs.writeFileSync(LOCAL_FILE, JSON.stringify(obj, null, 2)) } catch (e) { console.log('[config] local write failed:', e.message) }
}

async function mongoColl() {
  if (!URI) return null
  try {
    const { MongoClient } = await import('mongodb')
    if (!mongoColl._client) {
      mongoColl._client = new MongoClient(URI, { serverSelectionTimeoutMS: 8000 })
      await mongoColl._client.connect()
    }
    return mongoColl._client.db(DB_NAME).collection(COLL)
  } catch (e) { console.log('[config] mongo unavailable:', e.message); return null }
}

/** Merge `patch` into the current config; persist to disk + Mongo (append-only). */
export async function saveConfig(patch = {}) {
  current = { ...current, ...patch, updated_at: new Date().toISOString() }
  writeLocal(current)
  const c = await mongoColl()
  if (c) {
    try {
      await c.insertOne({ ...current, kind: 'revision', at: new Date().toISOString() })
      await c.updateOne({ _id: 'current' }, { $set: { ...current } }, { upsert: true })
    } catch (e) { console.log('[config] mongo save failed:', e.message) }
  }
  return { ok: true, current, persisted: c ? 'mongo+local' : 'local' }
}

/** Return the current merged config (Mongo `current` doc wins if present). */
export async function loadConfig() {
  const c = await mongoColl()
  if (c) {
    try {
      const doc = await c.findOne({ _id: 'current' }, { projection: { _id: 0 } })
      if (doc) { current = { ...current, ...doc }; writeLocal(current) }
    } catch (e) { console.log('[config] mongo load failed:', e.message) }
  }
  return current
}

export function currentConfig() { return current }
