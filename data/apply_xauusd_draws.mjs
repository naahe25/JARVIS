#!/usr/bin/env node
/**
 * Applies data/xauusd_draw_commands.json to the live TradingView chart.
 * Each entry is { id, tool:'draw_shape', args:{ shape, ... } } and is mapped
 * to the real `tv draw shape` CLI via spawnSync (array args, no shell quoting).
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const root = 'C:/Users/NAAHE/Desktop/JARVIS'
const cli  = `${root}/tradingview-mcp-jackson/src/cli/index.js`
const cmdsPath = `${root}/data/xauusd_draw_commands.json`
const logPath  = `${root}/data/xauusd_draw_apply.log`

if (!existsSync(cmdsPath)) {
  console.error('No draw commands found at', cmdsPath); process.exit(1)
}
const cmds = JSON.parse(readFileSync(cmdsPath, 'utf8'))
const log = []
const ok = []
const now = Math.floor(Date.now()/1000)

function run(args) {
  try {
    const r = spawnSync('node', [cli, ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    if (r.status !== 0) {
      return { ok: false, error: (r.stderr || r.stdout || r.error?.message || '').toString().slice(0, 300) }
    }
    return { ok: true, out: (r.stdout || '').trim() }
  } catch (e) {
    return { ok: false, error: (e.message || '').toString().slice(0, 200) }
  }
}

for (const c of cmds) {
  const a = c.args || {}
  const overrides = a.options ? JSON.stringify(a.options) : undefined
  let argv
  switch (a.shape) {
    case 'horizontal_line':
      argv = ['draw', 'shape', '-t', 'horizontal_line', '-p', String(a.price), '--overrides', overrides]
      break
    case 'text': {
      const t = a.point?.time ? Math.floor(new Date(a.point.time).getTime()/1000) : now
      argv = ['draw', 'shape', '-t', 'text', '-p', String(a.point?.price ?? a.price), '--time', String(t),
              '--text', a.options?.text || '', '--overrides', overrides]
      break
    }
    case 'rectangle': {
      const t1 = a.point?.time ? Math.floor(new Date(a.point.time).getTime()/1000) : now
      argv = ['draw', 'shape', '-t', 'rectangle', '-p', String(a.point?.price), '--time', String(t1),
              '--price2', String(a.point2?.price), '--time2', String(now), '--overrides', overrides]
      break
    }
    case 'trend_line': {
      const t1 = Math.floor(new Date(a.point.time || now*1000).getTime()/1000)
      const t2 = Math.floor(new Date(a.point2?.time || now*1000).getTime()/1000)
      argv = ['draw', 'shape', '-t', 'trend_line', '-p', String(a.point?.price), '--time', String(t1),
              '--price2', String(a.point2?.price), '--time2', String(t2), '--overrides', overrides]
      break
    }
    default:
      log.push(`SKIP ${c.id}: unknown shape ${a.shape}`)
      continue
  }
  const r = run(argv)
  if (r.ok) { ok.push(c.id); log.push(`OK   ${c.id} ${a.shape}`) }
  else { log.push(`FAIL ${c.id} ${a.shape}: ${r.error}`) }
}

writeFileSync(logPath, log.join('\n') + '\n')
console.log(`Applied ${ok.length}/${cmds.length} draw commands`)
console.log(`Log -> ${logPath}`)
if (ok.length < cmds.length) {
  console.log('Failures:')
  log.filter(l => l.startsWith('FAIL')).slice(0, 10).forEach(l => console.log('  ' + l))
}