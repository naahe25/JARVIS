#!/usr/bin/env node
/**
 * Applies data/xauusd_draw_commands.json to the live TradingView chart.
 * Each entry is { id, tool:'draw_shape', args:{ shape, ... } } and is mapped
 * to the real `tv draw shape` CLI.
 */
import { execSync } from 'node:child_process'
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

function run(args) {
  try {
    const out = execSync(`node "${cli}" ${args}`, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    return { ok: true, out: out.trim() }
  } catch (e) {
    return { ok: false, error: (e.stderr || e.message || '').toString().slice(0, 200) }
  }
}

const shellescape = (s) => `"${String(s).replace(/"/g, '\\"')}"`

for (const c of cmds) {
  const a = c.args || {}
  const overrides = a.options ? JSON.stringify(a.options) : '{}'
  let argv
  switch (a.shape) {
    case 'horizontal_line':
      argv = `draw shape -t horizontal_line -p ${a.price} --overrides '${overrides.replace(/'/g, "\\'")}'`
      break
    case 'text':
      argv = `draw shape -t text -p ${a.price} --time ${Math.floor(new Date(a.point?.time || Date.now()).getTime()/1000)} --text ${shellescape(a.options?.text || '')} --overrides '${overrides.replace(/'/g, "\\'")}'`
      break
    case 'rectangle': {
      // rect needs price + price2 (point.time is for x-axis anchor, we approximate "now" for current visible zone)
      const t1 = a.point?.time ? Math.floor(new Date(a.point.time).getTime()/1000) : Math.floor(Date.now()/1000)
      argv = `draw shape -t rectangle -p ${a.point?.price} --time ${t1} --price2 ${a.point2?.price} --time2 ${Math.floor(Date.now()/1000)} --overrides '${overrides.replace(/'/g, "\\'")}'`
      break
    }
    case 'trend_line':
      argv = `draw shape -t trend_line -p ${a.point?.price} --time ${Math.floor(new Date(a.point.time||Date.now()).getTime()/1000)} --price2 ${a.point2?.price} --time2 ${Math.floor(new Date(a.point2?.time||Date.now()).getTime()/1000)} --overrides '${overrides.replace(/'/g, "\\'")}'`
      break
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
  console.log('First 10 failures:')
  log.filter(l => l.startsWith('FAIL')).slice(0, 10).forEach(l => console.log('  ' + l))
}
