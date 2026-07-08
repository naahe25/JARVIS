#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// J.A.R.V.I.S. — one-shot self-hosted Supabase bring-up.
//   1. verifies Docker is running          4. writes keys into .env + .env.local
//   2. supabase init (if needed) + start    5. applies supabase/schema.sql
//   3. reads the printed connection keys     6. npm install (adds @supabase/supabase-js)
//
// PREREQ: Docker Desktop must be RUNNING. Then, from the repo root:
//   node scripts/db-up.mjs
//
// Idempotent and safe to re-run. Env writes are line-level find-replace — your
// other .env settings are preserved. No global installs (uses `npx supabase`).
// ═══════════════════════════════════════════════════════════════════════════
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const cap = (cmd) => execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' })
const run = (cmd) => execSync(cmd, { cwd: ROOT, stdio: 'inherit' })
const step = (m) => console.log(`\n▸ ${m}`)
const die = (m) => { console.error(`\n✖ ${m}`); process.exit(1) }

// 1 ── Docker running? ────────────────────────────────────────────────────────
step('Checking Docker…')
try { cap('docker info') } catch { die('Docker is not running. Start Docker Desktop, then re-run this script.') }
console.log('  Docker is up.')

// 2 ── init (idempotent) + start ──────────────────────────────────────────────
if (!existsSync(join(ROOT, 'supabase', 'config.toml'))) {
  step('Initialising Supabase project…')
  try { run('npx --yes supabase init') } catch { die('`supabase init` failed.') }
}
step('Starting Supabase (first run pulls Docker images — can take several minutes)…')
try { run('npx --yes supabase start') }
catch { console.log('  (start returned non-zero — likely already running; continuing)') }

// 3 ── read connection keys ───────────────────────────────────────────────────
step('Reading connection keys…')
let envOut
try { envOut = cap('npx --yes supabase status -o env') }
catch (e) { die('Could not read `supabase status -o env`: ' + e.message) }
const val = (k) => (envOut.match(new RegExp(`^${k}="?([^"\\n]+)"?`, 'm')) || [])[1] || ''
const API_URL = val('API_URL'), ANON = val('ANON_KEY'),
      SERVICE = val('SERVICE_ROLE_KEY'), DB_URL = val('DB_URL')
if (!API_URL || !ANON || !DB_URL) die('Keys missing from supabase status output.')
console.log(`  API_URL = ${API_URL}`)

// 4 ── write env files (line-level, preserves other settings) ─────────────────
function upsertEnv(path, pairs, seedFrom) {
  if (!existsSync(path) && seedFrom && existsSync(seedFrom)) copyFileSync(seedFrom, path)
  let txt = existsSync(path) ? readFileSync(path, 'utf8') : ''
  for (const [k, v] of Object.entries(pairs)) {
    const re = new RegExp(`^${k}=.*$`, 'm')
    if (re.test(txt)) txt = txt.replace(re, `${k}=${v}`)
    else txt += (txt === '' || txt.endsWith('\n') ? '' : '\n') + `${k}=${v}\n`
  }
  writeFileSync(path, txt)
}
step('Writing .env + .env.local…')
upsertEnv(join(ROOT, '.env'), {
  SUPABASE_URL: API_URL, SUPABASE_ANON_KEY: ANON,
  SUPABASE_SERVICE_KEY: SERVICE, SUPABASE_DB_URL: DB_URL,
}, join(ROOT, '.env.example'))
upsertEnv(join(ROOT, '.env.local'), {
  VITE_SUPABASE_URL: API_URL, VITE_SUPABASE_ANON_KEY: ANON,
}, join(ROOT, '.env.local.example'))
console.log('  keys written (frontend + backend).')

// 5 ── apply schema ───────────────────────────────────────────────────────────
step('Applying supabase/schema.sql…')
const schema = join(ROOT, 'supabase', 'schema.sql')
let ok = false
try { run(`psql "${DB_URL}" -f "${schema}"`); ok = true }
catch { console.log('  psql not on PATH — using the Postgres container instead…') }
if (!ok) {
  const cid = cap('docker ps --filter name=supabase_db -q').trim().split('\n')[0]
  if (!cid) die('Could not find the supabase_db container to apply the schema.')
  run(`docker exec -i ${cid} psql -U postgres -d postgres < "${schema}"`)
}
console.log('  schema applied (25 tables incl. chromosomes + gle_generations).')

// 6 ── frontend deps ──────────────────────────────────────────────────────────
step('Installing frontend deps (adds @supabase/supabase-js)…')
run('npm install')

step('✅ DONE — Supabase is up, schema applied, keys wired, deps installed.')
console.log('   • Studio UI:   npx supabase status   (see Studio URL)')
console.log('   • Restart Vite (npm run dev) so it picks up the new VITE_ keys.')
console.log('   • Then tell the session: "DB is up" — it will swap the panels to real data.')
