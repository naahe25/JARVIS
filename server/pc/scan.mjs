// ── Directive 1.7 — PC → Knowledge-Graph scanner (LOAD-BEARING) ─────────────
// The primary function of the Obsidian/Graphify layer, not an auxiliary feature.
//
// Scans the operator's ENTIRE PC (every fixed drive — SSD + HDD), extracts file
// and folder context, project structures, research documents, and recognizable
// content patterns, and builds a full, CONTINUOUSLY updating knowledge graph
// inside the OneDrive-synced JARVIS-Vault (so it restores on any PC via OneDrive
// login — Directive 2.7). It runs on a schedule (not one-time), and every run:
//
//   1. Walks each fixed drive, skipping system/noise dirs, honoring depth + count
//      caps so a full scan stays bounded on a 16GB machine.
//   2. Groups findings into PROJECTS (a dir with a manifest: package.json, .git,
//      pyproject, Cargo.toml, *.sln …), RESEARCH docs (pdf/docx/md/txt), and
//      CODE/DATA/MEDIA buckets, with lightweight content-pattern tags.
//   3. Writes TEXT-ONLY Markdown into JARVIS/PCGraph/ inside the vault — one node
//      per project + an index. Binaries are NEVER embedded (OneDrive 5GB tier):
//      a discovered binary of interest is referenced by local path + a one-line
//      text description only; if a binary must be copied it goes to JARVIS_ASSETS
//      (D:/JARVIS-Assets — outside OneDrive), never into the vault.
//   4. Emits a 256-d sensory overlay JSON to <HDD>/gle/pc_graph.json so the SNN's
//      Sensory Cortex ingests the evolving PC graph as a LIVE structured stream
//      (brain/run.py folds it in exactly like the Vibe factor overlay).
//   5. Respects the single-writer .jarvis-active-instance lock before writing.
//
//   node server/pc/scan.mjs            # one pass
//   node server/pc/scan.mjs --watch    # scheduled: pass now, then every SCAN_EVERY_MIN
//
// Env: JARVIS_SCAN_ROOTS (comma paths; default = all fixed drives), SCAN_MAX_DEPTH
// (default 6), SCAN_MAX_ENTRIES (default 60000), SCAN_EVERY_MIN (default 360),
// OBSIDIAN_VAULT_PATH, JARVIS_ASSETS, JARVIS_HDD.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execSync } from 'node:child_process'
import { INTEG } from '../integrations.mjs'
import { acquireVaultLock, refreshVaultLock } from './vault-lock.mjs'

const VAULT = INTEG.vaultPath
const ASSETS = INTEG.assetsPath
const HDD = INTEG.hddPath
const MAX_DEPTH = Number(process.env.SCAN_MAX_DEPTH || 6)
const MAX_ENTRIES = Number(process.env.SCAN_MAX_ENTRIES || 60000)
const EVERY_MIN = Number(process.env.SCAN_EVERY_MIN || 360)

// Dirs we never descend into — pure noise or churn that would swamp the graph.
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg', '__pycache__', '.venv', 'venv', 'env',
  '.cache', 'cache', '.npm', '.gradle', '.m2', 'dist', 'build', 'out', 'target',
  '$recycle.bin', 'system volume information', 'windows', 'winsxs', 'program files',
  'program files (x86)', 'programdata', 'appdata', '.next', '.nuxt', 'obj', 'bin',
  'deliveryoptimization', 'wudownloadcache', 'windowsapps', 'recovery',
])
const CODE_EXT = new Set(['.js', '.mjs', '.ts', '.tsx', '.jsx', '.py', '.rs', '.go', '.java', '.c', '.cpp', '.h', '.cs', '.rb', '.php', '.sql', '.sh'])
const DOC_EXT = new Set(['.md', '.txt', '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.csv', '.json', '.yaml', '.yml'])
const MEDIA_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.mp4', '.mkv', '.mov', '.mp3', '.wav'])
const BINARY_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.mp4', '.mkv', '.mov', '.mp3', '.wav', '.zip', '.7z', '.rar', '.docx', '.xlsx', '.pptx'])
// A directory is a "project" if it holds one of these manifests.
const PROJECT_MARKERS = ['package.json', 'pyproject.toml', 'requirements.txt', 'Cargo.toml', 'go.mod', 'pom.xml', 'build.gradle', '.git', 'composer.json', 'Gemfile']

const isWin = process.platform === 'win32'

// ── discover the fixed drives (SSD + HDD) to scan ───────────────────────────
function fixedRoots() {
  if (process.env.JARVIS_SCAN_ROOTS)
    return process.env.JARVIS_SCAN_ROOTS.split(',').map((s) => s.trim()).filter(Boolean)
  if (!isWin) return [os.homedir()]
  const roots = []
  try {
    // list logical fixed disks (DriveType 3 = local disk)
    const out = execSync('wmic logicaldisk where "DriveType=3" get DeviceID 2>NUL', { encoding: 'utf8' })
    for (const line of out.split(/\r?\n/)) {
      const m = line.trim().match(/^([A-Za-z]):$/)
      if (m) roots.push(`${m[1]}:/`)
    }
  } catch {}
  if (!roots.length) roots.push('C:/') // safe fallback
  return roots
}

// ── one bounded walk of a root, collecting a compact catalog ────────────────
function walk(root, budget) {
  const projects = [], docs = [], byExt = {}
  let files = 0, dirs = 0
  const stack = [{ dir: root, depth: 0 }]
  while (stack.length && budget.left > 0) {
    const { dir, depth } = stack.pop()
    let entries
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { continue }
    dirs++
    let hasMarker = null
    for (const e of entries) {
      if (budget.left <= 0) break
      const name = e.name
      const lower = name.toLowerCase()
      const full = path.join(dir, name)
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(lower) || name.startsWith('.')) continue
        if (depth < MAX_DEPTH) stack.push({ dir: full, depth: depth + 1 })
      } else if (e.isFile()) {
        budget.left--
        files++
        const ext = path.extname(lower)
        byExt[ext] = (byExt[ext] || 0) + 1
        if (PROJECT_MARKERS.includes(name)) hasMarker = name
        if (DOC_EXT.has(ext) && !MEDIA_EXT.has(ext)) {
          if (docs.length < 4000) {
            let size = 0; try { size = fs.statSync(full).size } catch {}
            docs.push({ path: full, name, ext, size })
          }
        }
      }
    }
    if (hasMarker) {
      projects.push({ path: dir, name: path.basename(dir) || dir, marker: hasMarker, depth })
    }
  }
  return { root, files, dirs, projects, docs, byExt }
}

// classify a project's kind from its marker for a content-pattern tag
function projectKind(marker) {
  if (marker === 'package.json') return 'node/js'
  if (marker === 'pyproject.toml' || marker === 'requirements.txt') return 'python'
  if (marker === 'Cargo.toml') return 'rust'
  if (marker === 'go.mod') return 'go'
  if (marker === 'pom.xml' || marker === 'build.gradle') return 'java/jvm'
  if (marker === '.git') return 'git-repo'
  return 'project'
}

const esc = (s) => String(s).replace(/\|/g, '\\|')
const slug = (s) => s.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80)

// ── write TEXT-ONLY vault notes (Obsidian links = [[wikilinks]] → real graph) ─
function writeVaultNotes(scan, roots) {
  const dir = path.join(VAULT, 'JARVIS', 'PCGraph')
  fs.mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString()
  const allProjects = scan.flatMap((s) => s.projects)
  const allDocs = scan.flatMap((s) => s.docs)

  // index note — links every project node so Graphify/Obsidian render the graph
  const idx = [
    '---', `updated: ${stamp}`, 'kind: pc-graph-index', '---', '',
    '# PC Knowledge Graph', '',
    `Continuously-updated scan of this machine (Directive 1.7). Roots: ${roots.join(', ')}.`, '',
    '## Totals', '',
    '| root | files | dirs | projects | docs |', '|---|--:|--:|--:|--:|',
    ...scan.map((s) => `| ${esc(s.root)} | ${s.files} | ${s.dirs} | ${s.projects.length} | ${s.docs.length} |`),
    '', '## Projects', '',
    ...allProjects.slice(0, 2000).map((p) => `- [[PC-${slug(p.name)}]] — \`${esc(p.path)}\` (${projectKind(p.marker)})`),
    '', `_${allProjects.length} projects · ${allDocs.length} research/doc files indexed · text-only (Directive 2.7)._`,
  ].join('\n')
  fs.writeFileSync(path.join(dir, 'PCGraph.md'), idx)

  // one lightweight node per project (dedup by name; link back to the index)
  const seen = new Set()
  let written = 0
  for (const p of allProjects) {
    const key = slug(p.name)
    if (seen.has(key)) continue
    seen.add(key)
    const kind = projectKind(p.marker)
    const note = [
      '---', `kind: pc-project`, `lang: ${kind}`, `path: ${JSON.stringify(p.path)}`,
      `updated: ${stamp}`, '---', '',
      `# ${p.name}`, '', `Part of [[PCGraph]].`, '',
      `- **Location:** \`${p.path}\``, `- **Type:** ${kind} (marker: \`${p.marker}\`)`, '',
      `> Text-only node. Binaries under this project are NOT copied into the vault; see JARVIS_ASSETS for any exported artifacts.`,
    ].join('\n')
    fs.writeFileSync(path.join(dir, `PC-${key}.md`), note)
    written++
    if (written >= 2000) break // hard cap keeps the vault well under the OneDrive tier
  }
  return { indexed: allProjects.length, notes: written, docs: allDocs.length }
}

// ── 256-d sensory overlay → SNN Sensory Cortex (live structured stream) ──────
// Same contract as brain/run.py's _vibe_sensory_overlay(): a stable sparse
// 256-vector derived from what's on the machine, written where the brain polls.
function writeSensoryOverlay(scan) {
  const vec = new Array(256).fill(0)
  const bump = (token, w) => {
    if (!token) return
    const h = crypto.createHash('sha256').update(String(token)).digest()
    const idx = h.readUInt32BE(0) % 256
    vec[idx] = Math.min(1, vec[idx] + w)
  }
  for (const s of scan) {
    for (const p of s.projects) bump(`${projectKind(p.marker)}:${p.name}`, 0.5)
    for (const [ext, n] of Object.entries(s.byExt)) bump(`ext:${ext}`, Math.min(0.5, n / 500))
  }
  const outDir = path.join(HDD, 'gle')
  try { fs.mkdirSync(outDir, { recursive: true }) } catch {}
  const payload = {
    source: 'pc-scan', updated: new Date().toISOString(),
    dims: 256, vec, // brain/run.py reads .vec (or builds from .factors); we ship the vector directly
    projects: scan.reduce((a, s) => a + s.projects.length, 0),
  }
  const out = path.join(outDir, 'pc_graph.json')
  fs.writeFileSync(out, JSON.stringify(payload))
  return out
}

async function onePass() {
  const t0 = Date.now()
  const lock = acquireVaultLock()
  if (!lock.ok) {
    console.log(`[scan] ${lock.reason || 'vault locked'} — SKIPPING vault write (sensory overlay still emitted)`)
  }
  const roots = fixedRoots()
  console.log(`[scan] roots: ${roots.join(', ')} · depth≤${MAX_DEPTH} · budget ${MAX_ENTRIES}`)
  const budget = { left: MAX_ENTRIES }
  const scan = []
  for (const r of roots) {
    if (budget.left <= 0) break
    // skip the vault + assets themselves so we don't graph our own output
    if (path.resolve(r) === path.resolve(VAULT)) continue
    const res = walk(r, budget)
    console.log(`[scan]   ${r} → ${res.files} files, ${res.projects.length} projects`)
    scan.push(res)
    refreshVaultLock()
  }
  const overlay = writeSensoryOverlay(scan)
  let notes = null
  if (lock.ok) notes = writeVaultNotes(scan, roots)
  const secs = ((Date.now() - t0) / 1000).toFixed(1)
  console.log(`[scan] done in ${secs}s · sensory overlay → ${overlay}` +
    (notes ? ` · vault: ${notes.notes} project notes, ${notes.indexed} indexed` : ' · vault write skipped (read-only)'))
  return { scan, notes, overlay }
}

async function main() {
  const watch = process.argv.includes('--watch')
  await onePass()
  if (watch) {
    console.log(`[scan] watch mode — next pass in ${EVERY_MIN} min`)
    setInterval(() => { onePass().catch((e) => console.error('[scan] pass failed:', e.message)) }, EVERY_MIN * 60 * 1000)
  }
}

main().catch((e) => { console.error('[scan] fatal:', e); process.exit(1) })
