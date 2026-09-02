// ── JARVIS-PC · Self-Update (Directive 1.13) ─────────────────────────────────
// JARVIS's ability to improve its OWN codebase: plan a change with GLM-5.2
// (through the local /v1 shim), write it, test it, integrate it, and log the
// outcome to OUTPUT + Obsidian JARVIS/TaskHistory.
//
// This is the single most dangerous capability in the system — it edits the
// code that runs it — so it is built FAIL-CLOSED, mirroring the LIVE_BROKER
// and ALLOW_DESTRUCTIVE gates:
//
//   SELF_UPDATE_ENABLED=1     master switch. Default OFF → every call refuses.
//   SELF_UPDATE_AUTO_APPLY=1  actually touch the live tree. Default OFF → the
//                             change is only STAGED for operator review.
//
// Even with both on, the flow is: plan → STAGE under data/self-update/<ts>/ →
// syntax-check the staged files → back up originals → apply → full verify
// (tsc + node --check) → AUTO-ROLLBACK on any failure. It never runs git, never
// installs packages, and only writes paths inside the repo.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import 'dotenv/config'
import { INTEG } from '../integrations.mjs'

const ROOT = process.cwd()
const STAGE_ROOT = path.join(ROOT, 'data', 'self-update')
const HERMES_URL = process.env.HERMES_URL || `http://127.0.0.1:${process.env.HERMES_PORT || 3002}`
const ENABLED = () => process.env.SELF_UPDATE_ENABLED === '1'
const AUTO_APPLY = () => process.env.SELF_UPDATE_AUTO_APPLY === '1'

// Only paths inside the repo, and never these — protect secrets + VCS + deps.
const FORBIDDEN = [/(^|[\\/])\.git([\\/]|$)/, /(^|[\\/])node_modules([\\/]|$)/, /(^|[\\/])\.env/]

/** Resolve a requested path to an absolute path that MUST live inside ROOT. */
function safeResolve(rel) {
  const abs = path.resolve(ROOT, rel)
  const within = abs === ROOT || abs.startsWith(ROOT + path.sep)
  if (!within) throw new Error(`path escapes repo: ${rel}`)
  if (FORBIDDEN.some((rx) => rx.test(abs.slice(ROOT.length)))) throw new Error(`protected path refused: ${rel}`)
  return abs
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')
const isJs = (p) => /\.(mjs|cjs|js)$/.test(p)

/** Ask GLM-5.2 (via the local /v1 shim) for a concrete change set as strict JSON. */
async function planChange(task, contextFiles = []) {
  const ctx = []
  for (const f of contextFiles) {
    try {
      const abs = safeResolve(f)
      const body = fs.readFileSync(abs, 'utf8')
      ctx.push(`### FILE: ${f}\n\`\`\`\n${body.slice(0, 12000)}\n\`\`\``)
    } catch (e) { ctx.push(`### FILE: ${f}\n[unreadable: ${e.message}]`) }
  }
  const sys =
    'You are JARVIS-PC editing your own Node.js/React codebase. Return ONLY strict JSON, no prose, ' +
    'shaped: {"summary":"<1 line>","changes":[{"path":"<repo-relative>","content":"<FULL new file contents>"}]}. ' +
    'Each change is the ENTIRE new file, not a diff. Keep the project style. Do not touch .env, .git, or node_modules.'
  const user = `TASK:\n${task}\n\n${ctx.length ? 'CONTEXT FILES:\n' + ctx.join('\n\n') : '(no context files provided)'}`

  const res = await fetch(`${HERMES_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      // Zero-cost mandate: default to the verified-free PRIMARY tier, not the
      // paywalled glm-5.2 (which made every self-update die with HTTP 401 at the
      // plan step). MODEL_PRIMARY keeps this in sync with router.mjs.
      model: INTEG.hermesModel || process.env.MODEL_PRIMARY || 'minimax/minimax-m3:free',
      messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
    }),
  })
  if (!res.ok) throw new Error(`planner /v1 shim ${res.status}`)
  const data = await res.json()
  const text = data?.choices?.[0]?.message?.content || ''
  return parsePlan(text)
}

/** Extract the JSON change-set from the model's reply (tolerates ```json fences). */
function parsePlan(text) {
  let s = String(text).trim()
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fence) s = fence[1].trim()
  else { const a = s.indexOf('{'); const b = s.lastIndexOf('}'); if (a >= 0 && b > a) s = s.slice(a, b + 1) }
  let plan
  try { plan = JSON.parse(s) } catch (e) { throw new Error(`planner did not return JSON: ${e.message}`) }
  if (!plan || !Array.isArray(plan.changes) || plan.changes.length === 0) throw new Error('planner returned no changes')
  for (const c of plan.changes) {
    if (!c || typeof c.path !== 'string' || typeof c.content !== 'string') throw new Error('bad change entry (need {path, content})')
    safeResolve(c.path) // reject escapes / protected paths early
  }
  return { summary: String(plan.summary || 'self-update'), changes: plan.changes }
}

/** `node --check` one file; returns { ok, err }. */
function nodeCheck(file) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  return { ok: r.status === 0, err: (r.stderr || '').trim() }
}

/** Full-tree verification after an apply. */
function verifyTree(appliedAbs) {
  for (const abs of appliedAbs) {
    if (isJs(abs)) { const c = nodeCheck(abs); if (!c.ok) return { ok: false, step: 'node --check', detail: `${abs}: ${c.err}` } }
  }
  // Run TypeScript's own JS entry via node (no shell, no .cmd wrapper) — works the
  // same on Windows + POSIX and avoids the child-process arg-escaping deprecation.
  const tscEntry = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc')
  const tsc = fs.existsSync(tscEntry)
    ? spawnSync(process.execPath, [tscEntry, '--noEmit'], { cwd: ROOT, encoding: 'utf8' })
    : { status: 0, stdout: '', stderr: '' } // no local tsc → skip TS gate (node --check still ran)
  if (tsc.status !== 0) return { ok: false, step: 'tsc --noEmit', detail: (tsc.stdout || tsc.stderr || '').split('\n').slice(-12).join('\n') }
  return { ok: true }
}

/**
 * Plan → stage → syntax-check → (gated) apply+verify+rollback.
 * @param {{task:string, files?:string[], log?:(s:string)=>void}} opts
 * @returns {Promise<object>} audit record of the run
 */
export async function runSelfUpdate({ task, files = [], log = () => {} } = {}) {
  if (!task || !String(task).trim()) return { ok: false, error: 'task required' }
  if (!ENABLED()) {
    log('self-update REFUSED — SELF_UPDATE_ENABLED is not set')
    return { ok: false, blocked: true, error: 'self-update disabled (set SELF_UPDATE_ENABLED=1)' }
  }

  const runId = stamp()
  const stageDir = path.join(STAGE_ROOT, runId)
  log(`self-update · planning · "${String(task).slice(0, 80)}"`)

  let plan
  try { plan = await planChange(task, files) }
  catch (e) { log(`self-update · plan FAILED · ${e.message}`); return { ok: false, runId, step: 'plan', error: e.message } }
  log(`self-update · plan ok · ${plan.summary} · ${plan.changes.length} file(s)`)

  // ── stage (never touches the live tree) ──
  fs.mkdirSync(stageDir, { recursive: true })
  const staged = []
  for (const c of plan.changes) {
    const rel = c.path.replace(/\\/g, '/')
    const stagePath = path.join(stageDir, rel)
    fs.mkdirSync(path.dirname(stagePath), { recursive: true })
    fs.writeFileSync(stagePath, c.content)
    staged.push({ rel, stagePath, live: safeResolve(rel) })
  }
  fs.writeFileSync(path.join(stageDir, '_plan.json'), JSON.stringify({ task, summary: plan.summary, files: staged.map((s) => s.rel) }, null, 2))
  log(`self-update · staged ${staged.length} file(s) → ${path.relative(ROOT, stageDir)}`)

  // ── syntax-check staged JS before it ever reaches the live tree ──
  for (const s of staged) {
    if (!isJs(s.stagePath)) continue
    const c = nodeCheck(s.stagePath)
    if (!c.ok) { log(`self-update · staged syntax error · ${s.rel} · ${c.err}`); return { ok: false, runId, stageDir, step: 'staged-check', error: `${s.rel}: ${c.err}` } }
  }

  if (!AUTO_APPLY()) {
    log(`self-update · STAGED for review (SELF_UPDATE_AUTO_APPLY off) · ${staged.length} file(s)`)
    return { ok: true, runId, stageDir, applied: false, staged: staged.map((s) => s.rel), summary: plan.summary }
  }

  // ── apply with backups, verify, auto-rollback ──
  const backups = []
  try {
    for (const s of staged) {
      const existed = fs.existsSync(s.live)
      const backup = existed ? fs.readFileSync(s.live) : null
      backups.push({ live: s.live, existed, backup })
      fs.mkdirSync(path.dirname(s.live), { recursive: true })
      fs.copyFileSync(s.stagePath, s.live)
    }
    log(`self-update · applied ${staged.length} file(s) · verifying`)
    const v = verifyTree(staged.map((s) => s.live))
    if (!v.ok) {
      rollback(backups)
      log(`self-update · verify FAILED (${v.step}) · ROLLED BACK · ${String(v.detail).slice(0, 200)}`)
      return { ok: false, runId, stageDir, applied: false, rolledBack: true, step: v.step, error: v.detail }
    }
    // Persist the run record so a later, permission-gated commit can find it.
    const changed = staged.map((s) => s.rel)
    fs.writeFileSync(path.join(stageDir, '_plan.json'),
      JSON.stringify({ task, summary: plan.summary, files: changed, applied: true, verified: true, committed: false }, null, 2))
    log(`self-update · verified + integrated · ${plan.summary} · awaiting operator commit approval`)
    return { ok: true, runId, stageDir, applied: true, verified: true, awaitingCommit: true, changed, summary: plan.summary }
  } catch (e) {
    rollback(backups)
    log(`self-update · apply ERROR · ROLLED BACK · ${e.message}`)
    return { ok: false, runId, stageDir, applied: false, rolledBack: true, step: 'apply', error: e.message }
  }
}

/** Run git non-interactively inside the repo; returns { ok, out, err }. */
function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }
}

/**
 * Directive 1.13 (commit gate) — commit a verified self-update run to git, but
 * ONLY with the operator's explicit approval and ONLY after it was applied +
 * verified. Never pushes, never amends, never `git add .` — it stages just the
 * files this run changed. The commit is the operator's decision, not JARVIS's.
 * @param {{runId:string, approve?:boolean, message?:string, log?:(s:string)=>void}} opts
 */
export async function selfUpdateCommit({ runId, approve = false, message, log = () => {} } = {}) {
  if (!ENABLED()) return { ok: false, blocked: true, error: 'self-update disabled (set SELF_UPDATE_ENABLED=1)' }
  if (approve !== true) { log('self-update · commit REFUSED · operator approval required'); return { ok: false, error: 'commit requires explicit approve:true' } }
  if (!runId) return { ok: false, error: 'runId required' }

  const planPath = path.join(STAGE_ROOT, runId, '_plan.json')
  let rec
  try { rec = JSON.parse(fs.readFileSync(planPath, 'utf8')) }
  catch { return { ok: false, error: `unknown run ${runId}` } }
  if (!rec.applied || !rec.verified) return { ok: false, error: 'run was not applied + verified — nothing safe to commit' }
  if (rec.committed) return { ok: false, error: 'run already committed' }
  const files = (rec.files || []).map((f) => f.replace(/\\/g, '/'))
  if (files.length === 0) return { ok: false, error: 'run recorded no changed files' }
  if (files.some((f) => FORBIDDEN.some((rx) => rx.test('/' + f)))) return { ok: false, error: 'refusing to commit a protected path' }

  if (!git(['rev-parse', '--git-dir']).ok) return { ok: false, error: 'not a git repository' }

  // Stage only this run's files (never `git add .`), then commit — no push, no hooks bypass.
  const add = git(['add', '--', ...files])
  if (!add.ok) return { ok: false, step: 'git add', error: add.err || add.out }
  const msg = String(message || `self-update: ${rec.summary || rec.task || runId}`).slice(0, 200)
  const commit = git(['commit', '-m', msg, '--', ...files])
  if (!commit.ok) {
    // most common non-error: nothing staged (identical content). Report, don't throw.
    log(`self-update · commit noop/failed · ${(commit.err || commit.out).split('\n')[0]}`)
    return { ok: false, step: 'git commit', error: commit.err || commit.out }
  }
  const sha = git(['rev-parse', '--short', 'HEAD']).out
  rec.committed = true; rec.commit = sha
  try { fs.writeFileSync(planPath, JSON.stringify(rec, null, 2)) } catch { /* record best-effort */ }
  log(`self-update · committed ${files.length} file(s) · ${sha} · "${msg}" (NOT pushed — push is a separate manual step)`)
  return { ok: true, runId, committed: true, commit: sha, message: msg, files, pushed: false }
}

/** Restore every backed-up file to its pre-apply state. */
function rollback(backups) {
  for (const b of backups.reverse()) {
    try {
      if (b.existed) fs.writeFileSync(b.live, b.backup)
      else if (fs.existsSync(b.live)) fs.unlinkSync(b.live)
    } catch { /* best-effort restore */ }
  }
}

export const selfUpdateState = () => ({ enabled: ENABLED(), autoApply: AUTO_APPLY(), stageRoot: path.relative(ROOT, STAGE_ROOT) })
