// ── One-shot Obsidian + Local REST API setup (portable · idempotent) ────────
// Reproducible from scratch on ANY machine. Creates the JARVIS-Vault, all 14
// JARVIS/… memory nodes, downloads + configures the Local REST API plugin, and
// registers the vault so Obsidian opens it. Safe to re-run (reuses an existing
// API key; never clobbers your notes).
//
//   node scripts/setup_obsidian.mjs
//
// AFTER this: `uv tool install graphifyy && graphify install && graphify update .`
// then export the graph into the vault (see README Part G). The ONLY manual step
// is clearing Obsidian's first-run Restricted Mode (Settings → Community plugins
// → Turn on) — a deliberate security gate no script can bypass.
//
// NOTE: "Graphify/Graphifyy" is NOT an Obsidian plugin — it is the `graphifyy`
// PyPI CLI that exports a graph INTO this vault. The only Obsidian plugin here is
// obsidian-local-rest-api. Do not add a "graphify" plugin id — it does not exist.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

const HOME = os.homedir()
// Directive 2.7: the vault MUST live in OneDrive so it restores on any PC via
// OneDrive login. Prefer OBSIDIAN_VAULT_PATH, then JARVIS_VAULT, then the OneDrive
// location, then Documents as a last resort.
const ONEDRIVE = process.env.OneDrive || path.join(HOME, 'OneDrive')
const VAULT = process.env.OBSIDIAN_VAULT_PATH || process.env.JARVIS_VAULT ||
  (fs.existsSync(ONEDRIVE) ? path.join(ONEDRIVE, 'JARVIS-Vault') : path.join(HOME, 'Documents', 'JARVIS-Vault'))
const OBS_CFG_DIR = path.join(HOME, 'AppData', 'Roaming', 'obsidian') // Windows; see note below
const OBS_JSON = path.join(OBS_CFG_DIR, 'obsidian.json')
// Local REST API plugin release to fetch (pinned for reproducibility; bump freely).
const REST_VERSION = process.env.OBS_REST_VERSION || '4.1.7'
const REST_BASE = `https://github.com/coddingtonbear/obsidian-local-rest-api/releases/download/${REST_VERSION}`

// ── 1. Vault + the 14 JARVIS memory nodes (must match server/obsidian/client.mjs VAULT) ──
const NODES = {
  'CORE.md': 'JARVIS/CORE — orchestrator state + operator directives',
  'MarketAnalysis.md': 'JARVIS/MarketAnalysis — MTF market reports',
  'Strategies.md': 'JARVIS/Strategies — versioned strategies',
  'Signals.md': 'JARVIS/Signals — confirmed live signals',
  'Backtest.md': 'JARVIS/Backtest — backtest metrics',
  'PineScript.md': 'JARVIS/PineScript — generated Pine v5',
  'News.md': 'JARVIS/News — fundamentals + high-impact events',
  'TaskHistory.md': 'JARVIS/TaskHistory — JARVIS-PC action + self-update log',
  'Research.md': 'JARVIS/Research — research vault notes',
  'Germany.md': 'JARVIS/Germany — operator context node',
  'Memory.md': 'JARVIS/Memory — long-term memory recall backbone',
  'BrainState.md': 'JARVIS/BrainState — SNN checkpoints summary',
  'Genetics.md': 'JARVIS/Genetics — GLE elite genomes',
  'BehaviorProfile.md': 'JARVIS/BehaviorProfile — Vibe-Trading journal analysis',
}
const jarvisDir = path.join(VAULT, 'JARVIS')
fs.mkdirSync(jarvisDir, { recursive: true })
const stamp = new Date().toISOString()
for (const [file, desc] of Object.entries(NODES)) {
  const p = path.join(jarvisDir, file)
  if (fs.existsSync(p)) continue // never clobber an existing node
  const title = file.replace('.md', '')
  fs.writeFileSync(p, `# JARVIS/${title}\n\n> ${desc}\n> Created ${stamp} by JARVIS setup. Auto-maintained via Obsidian Local REST API (:27124).\n`)
}
console.log(`[obsidian] vault + ${Object.keys(NODES).length} JARVIS nodes → ${VAULT}`)

// ── 2. Register the vault in Obsidian's global config (stable id → no duplicates) ──
fs.mkdirSync(OBS_CFG_DIR, { recursive: true })
let cfg = { vaults: {} }
try { if (fs.existsSync(OBS_JSON)) cfg = JSON.parse(fs.readFileSync(OBS_JSON, 'utf8')) } catch {}
cfg.vaults = cfg.vaults || {}
const id = crypto.createHash('md5').update(VAULT).digest('hex').slice(0, 16)
for (const k of Object.keys(cfg.vaults)) cfg.vaults[k].open = false // open ours, close others
cfg.vaults[id] = { path: VAULT, ts: Date.now(), open: true }
fs.writeFileSync(OBS_JSON, JSON.stringify(cfg, null, 2))
console.log(`[obsidian] vault registered id=${id} (Obsidian will open it on launch)`)

// ── 3. API key (reuse existing so re-runs stay consistent with .env) ──
const dotDir = path.join(VAULT, '.obsidian')
const restDir = path.join(dotDir, 'plugins', 'obsidian-local-rest-api')
fs.mkdirSync(restDir, { recursive: true })
const restDataPath = path.join(restDir, 'data.json')
let apiKey = ''
try { if (fs.existsSync(restDataPath)) apiKey = JSON.parse(fs.readFileSync(restDataPath, 'utf8')).apiKey || '' } catch {}
if (!apiKey) apiKey = crypto.randomBytes(32).toString('hex')
fs.writeFileSync(restDataPath, JSON.stringify({
  apiKey,
  crypto: { cert: '', privateKey: '', publicKey: '' },
  ports: { insecure: 27124, secure: 27125 },
  enableInsecureServer: true,   // http://127.0.0.1:27124 — what server/obsidian/client.mjs uses
  enableSecureServer: false,
  bindingHost: '127.0.0.1',
  subjectAltNames: '',
}, null, 2))
console.log('[obsidian] local-rest-api configured · http :27124 · bound to localhost')

// ── 4. Download the plugin CODE (release assets) so it can load once Restricted Mode is cleared ──
async function fetchAsset(name) {
  const dst = path.join(restDir, name)
  if (fs.existsSync(dst) && fs.statSync(dst).size > 0) return `cached ${name}`
  const res = await fetch(`${REST_BASE}/${name}`, { redirect: 'follow' })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${name}`)
  const buf = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(dst, buf)
  return `downloaded ${name} (${buf.length} bytes)`
}
try {
  for (const a of ['main.js', 'manifest.json', 'styles.css']) console.log('  ·', await fetchAsset(a))
  console.log(`[obsidian] Local REST API v${REST_VERSION} plugin code installed`)
} catch (e) {
  console.log(`[obsidian] ⚠ could not download plugin code (${e.message}). Install "Local REST API" from Obsidian's Browse instead — the key is already set.`)
}

// ── 5. Enable ONLY the real plugin (graphify is a CLI, not a plugin — do not list it) ──
fs.writeFileSync(path.join(dotDir, 'community-plugins.json'),
  JSON.stringify(['obsidian-local-rest-api'], null, 2))

console.log('\n──────── ADD THESE TO .env ────────')
console.log('OBSIDIAN_URL=http://127.0.0.1:27124')
console.log(`OBSIDIAN_API_KEY=${apiKey}`)
console.log('───────────────────────────────────')
console.log('\nNEXT:')
console.log('  1. Open Obsidian (it now opens JARVIS-Vault automatically).')
console.log('  2. Settings → Community plugins → "Turn on community plugins" (clears Restricted Mode).')
console.log('     → Local REST API loads and :27124 starts. Key is already set; nothing to paste.')
console.log('  3. Build + export the code graph:')
console.log('       uv tool install graphifyy && graphify install')
console.log('       graphify update .')
console.log(`       graphify export obsidian --dir "${path.join(VAULT, 'Graph')}"`)
console.log('\nNOTE: macOS/Linux Obsidian config dir differs:')
console.log('  macOS  ~/Library/Application Support/obsidian/obsidian.json')
console.log('  Linux  ~/.config/obsidian/obsidian.json')
console.log('  Set JARVIS_VAULT=/path/to/vault to override the vault location.')
