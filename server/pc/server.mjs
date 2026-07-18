// ── PC Control Server (:3003) ───────────────────────────────────────────────
// JARVIS-PC's hands. Real, authenticated-localhost file system + terminal +
// screenshot + app-launch operations, exposed over HTTP and the NATS bus.
// Natural-language file commands are planned by the LLM/Hermes layer, then the
// concrete op is executed here. Every action is logged to the OUTPUT panel and,
// when Obsidian is up, written to JARVIS/TaskHistory.
//
//   node server/pc/server.mjs
//
// SAFETY: destructive ops (delete/overwrite) require ALLOW_DESTRUCTIVE=1.
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { exec } from 'node:child_process'
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'
import { appendTaskHistory, vaultTree, vaultRead } from '../obsidian/client.mjs'
import { runSelfUpdate, selfUpdateCommit, selfUpdateState } from './self-update.mjs'

const PORT = Number(process.env.PC_PORT || 3003)
const ALLOW_DESTRUCTIVE = process.env.ALLOW_DESTRUCTIVE === '1'
const bus = await makeBus()

function log(text) {
  bus.publish('jarvis.output', { kind: 'agent', text: `JARVIS-PC · ${text}` })
  appendTaskHistory(text).catch(() => {})
}
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }

// ── operations ──
const ops = {
  async list({ dir }) {
    const target = dir || os.homedir()
    const entries = fs.readdirSync(target, { withFileTypes: true }).map((e) => {
      const full = path.join(target, e.name)
      let size = 0, mtime = null
      try { const st = fs.statSync(full); size = st.size; mtime = st.mtime } catch {}
      return { name: e.name, dir: e.isDirectory(), size, mtime }
    })
    return { dir: target, entries }
  },
  async read({ file }) {
    const st = fs.statSync(file)
    if (st.size > 1_000_000) return { file, truncated: true, content: fs.readFileSync(file, 'utf8').slice(0, 100_000) }
    return { file, content: fs.readFileSync(file, 'utf8') }
  },
  async write({ file, content }) {
    if (fs.existsSync(file) && !ALLOW_DESTRUCTIVE) throw new Error('overwrite blocked — set ALLOW_DESTRUCTIVE=1')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content ?? '')
    log(`wrote ${file}`)
    return { file, bytes: (content ?? '').length }
  },
  async move({ from, to }) {
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.renameSync(from, to)
    log(`moved ${from} → ${to}`)
    return { from, to }
  },
  async organizeDownloads() {
    const dl = path.join(os.homedir(), 'Downloads')
    const map = { images: /\.(png|jpe?g|gif|webp|bmp)$/i, docs: /\.(pdf|docx?|txt|md|pptx?|xlsx?)$/i, archives: /\.(zip|rar|7z|tar|gz)$/i, media: /\.(mp4|mkv|mov|mp3|wav)$/i }
    let moved = 0
    for (const f of fs.readdirSync(dl)) {
      const src = path.join(dl, f)
      try { if (fs.statSync(src).isDirectory()) continue } catch { continue }
      for (const [cat, rx] of Object.entries(map)) {
        if (rx.test(f)) { const dst = path.join(dl, cat); fs.mkdirSync(dst, { recursive: true }); fs.renameSync(src, path.join(dst, f)); moved++; break }
      }
    }
    log(`organized Downloads · ${moved} files sorted`)
    return { moved }
  },
  async screenshot({ file }) {
    const out = file || path.join(os.tmpdir(), `jarvis_shot_${Date.now()}.png`)
    const ps = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; ` +
      `$b=[System.Windows.Forms.SystemInformation]::VirtualScreen; ` +
      `$bmp=New-Object Drawing.Bitmap $b.Width,$b.Height; ` +
      `$g=[Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[Drawing.Point]::Empty,$b.Size); ` +
      `$bmp.Save('${out.replace(/\\/g, '\\\\')}'); `
    await sh(`powershell -NoProfile -Command "${ps}"`)
    log(`screenshot → ${out}`)
    return { file: out }
  },
  async open({ target }) { await sh(`start "" "${target}"`); log(`opened ${target}`); return { target } },
  async terminal({ cmd }) {
    const { stdout, stderr, code } = await sh(cmd)
    log(`terminal · ${cmd} (exit ${code})`)
    return { cmd, code, stdout, stderr }
  },
  // Directive 1.11 — RESEARCH screen reads the REAL Obsidian vault (filesystem-
  // backed, so it works even when Obsidian itself isn't running).
  async vaultTree() { return vaultTree() },
  async vaultRead({ path: p }) { return vaultRead(p) },
  async disk() {
    const { stdout } = await sh('wmic logicaldisk get caption,freespace,size 2>NUL || df -h')
    return { raw: stdout }
  },
  // Directive 1.13 — JARVIS improves its own codebase. Plans the change with
  // GLM-5.2 (via the /v1 shim), stages it, syntax-checks, and (only when
  // SELF_UPDATE_AUTO_APPLY=1) applies + verifies with auto-rollback. Every step
  // logs to OUTPUT + Obsidian JARVIS/TaskHistory. Fail-closed: refuses unless
  // SELF_UPDATE_ENABLED=1. See server/pc/self-update.mjs.
  async selfUpdate({ task, files }) {
    const r = await runSelfUpdate({ task, files, log: (s) => log(s) })
    // Echo onto the bus so the HUD's approve card reacts the same whether the run
    // was triggered by voice (bus) or a direct HTTP op (Files/Terminal/API).
    bus.publish('jarvis.pc.selfupdate.result', r)
    return r
  },
  // Directive 1.13 (commit gate) — commit a verified self-update to git, ONLY
  // with the operator's explicit approval. Never pushes. See self-update.mjs.
  async selfUpdateCommit({ runId, approve, message }) {
    const r = await selfUpdateCommit({ runId, approve, message, log: (s) => log(s) })
    bus.publish('jarvis.pc.selfupdate.result', r)
    return r
  },
}

function sh(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) =>
      resolve({ stdout: (stdout || '').toString(), stderr: (stderr || '').toString(), code: err?.code ?? 0 }))
  })
}

// Directive 1.13 — self-update requests over the bus (voice / dashboard / another
// profile). Result is republished so the OUTPUT panel + caller can react.
bus.subscribe('jarvis.pc.selfupdate', async (m) => {
  try {
    const result = await runSelfUpdate({ task: m.task, files: m.files, log: (s) => log(s) })
    bus.publish('jarvis.pc.selfupdate.result', result)
  } catch (e) { bus.publish('jarvis.pc.selfupdate.result', { ok: false, error: String(e.message) }) }
})
// Directive 1.13 — operator approves a verified run for commit (approve:true required).
bus.subscribe('jarvis.pc.selfupdate.commit', async (m) => {
  try {
    const result = await selfUpdateCommit({ runId: m.runId, approve: m.approve, message: m.message, log: (s) => log(s) })
    bus.publish('jarvis.pc.selfupdate.result', result)
  } catch (e) { bus.publish('jarvis.pc.selfupdate.result', { ok: false, error: String(e.message) }) }
})

// bus command entry (from voice / dashboard)
bus.subscribe('jarvis.pc.command', async (m) => {
  try {
    const op = ops[m.op]
    if (!op) return bus.publish('jarvis.pc.result', { ok: false, error: `unknown op ${m.op}` })
    const result = await op(m)
    bus.publish('jarvis.pc.result', { ok: true, op: m.op, result })
  } catch (e) { bus.publish('jarvis.pc.result', { ok: false, op: m.op, error: String(e.message) }) }
})

// HTTP API for the FILES / TERMINAL screens
const serverHttp = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url.startsWith('/health'))
    return json(res, 200, { ok: true, service: 'pc-control', port: PORT, destructive: ALLOW_DESTRUCTIVE, selfUpdate: selfUpdateState() })
  if (req.method !== 'POST') return json(res, 405, { ok: false })
  let body = ''
  req.on('data', (d) => (body += d))
  req.on('end', async () => {
    try {
      const m = JSON.parse(body || '{}')
      const op = ops[m.op]
      if (!op) return json(res, 400, { ok: false, error: `unknown op ${m.op}` })
      json(res, 200, { ok: true, op: m.op, result: await op(m) })
    } catch (e) { json(res, 500, { ok: false, error: String(e.message) }) }
  })
})
serverHttp.listen(PORT, () => {
  const su = selfUpdateState()
  console.log(`[pc] control server on :${PORT} · destructive ${ALLOW_DESTRUCTIVE ? 'ENABLED' : 'blocked'}`)
  console.log(`[pc] self-update (1.13): ${su.enabled ? (su.autoApply ? 'ENABLED + AUTO-APPLY' : 'ENABLED · stage-only') : 'disabled (set SELF_UPDATE_ENABLED=1)'}`)
})
