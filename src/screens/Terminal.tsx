import { useEffect, useRef, useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { pc, probePc } from '../db/pc'
import { C, F } from '../theme'

// Real persistent shell over JARVIS-PC (server/pc/server.mjs `terminal`/`disk`
// ops). Quick-command buttons map to real OS commands; DISK CHECK uses the
// dedicated `disk` op. Every command is logged to Obsidian/TaskHistory by the
// server. Honest offline banner when the PC server is down.
const QUICK: { label: string; op: 'disk' | 'terminal'; cmd?: string }[] = [
  { label: 'DISK CHECK', op: 'disk' },
  { label: 'PROCESS LIST', op: 'terminal', cmd: 'tasklist /FO TABLE /NH | sort /R /+65 2>NUL | head -15 || ps aux' },
  { label: 'NETWORK STATUS', op: 'terminal', cmd: 'netstat -ano -p tcp | findstr "4222 5002 5003 27124 3002 3003" 2>NUL || ss -tlnp' },
  { label: 'SYSTEM INFO', op: 'terminal', cmd: 'systeminfo | findstr /C:"OS Name" /C:"Total Physical Memory" 2>NUL || uname -a' },
  { label: 'GPU / CPU', op: 'terminal', cmd: 'wmic cpu get name 2>NUL || lscpu | head -5' },
]

export function Terminal() {
  const [lines, setLines] = useState<string[]>(['J.A.R.V.I.S. shell · JARVIS-PC child process (:3003)', 'type a real command, or use a quick-command button', ''])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState<boolean | null>(null)
  const [hist, setHist] = useState<{ cmd: string; code: number; ms: number }[]>([])
  const emit = useStore((s) => s.emit)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => { probePc().then(setOnline) }, [])
  useEffect(() => { boxRef.current?.scrollTo(0, boxRef.current.scrollHeight) }, [lines])

  const append = (arr: string[]) => setLines((l) => [...l, ...arr])

  const runCmd = async (cmd: string) => {
    if (!cmd.trim() || busy) return
    append([`boss@jarvis:~$ ${cmd}`]); setInput(''); setBusy(true)
    emit('agent', `JARVIS-PC · terminal · ${cmd}`)
    const t0 = performance.now()
    try {
      const r = await pc.terminal(cmd)
      const out = [r.stdout, r.stderr].filter(Boolean).join('\n').split('\n').slice(0, 400)
      append([...(out.length ? out : [`(exit ${r.code})`]), ''])
      setHist((h) => [{ cmd, code: r.code, ms: Math.round(performance.now() - t0) }, ...h].slice(0, 20))
      setOnline(true)
    } catch (e: any) {
      append([`✗ ${e.message}`, ''])
      setHist((h) => [{ cmd, code: -1, ms: Math.round(performance.now() - t0) }, ...h].slice(0, 20))
      setOnline(false)
    } finally { setBusy(false) }
  }

  const runQuick = async (q: (typeof QUICK)[number]) => {
    if (busy) return
    if (q.op === 'disk') {
      append([`boss@jarvis:~$ disk`]); setBusy(true)
      const t0 = performance.now()
      try { const r = await pc.disk(); append([...r.raw.split('\n').filter(Boolean), '']); setOnline(true) }
      catch (e: any) { append([`✗ ${e.message}`, '']); setOnline(false) }
      finally { setBusy(false) }
      setHist((h) => [{ cmd: 'disk', code: 0, ms: Math.round(performance.now() - t0) }, ...h].slice(0, 20))
    } else { void runCmd(q.cmd!) }
  }

  return (
    <ScreenFrame title="TERMINAL" sub="persistent shell · JARVIS-PC · logged to Obsidian/TaskHistory"
      right={<div style={{ display: 'flex', gap: 6 }}>{QUICK.map((q) => (
        <button key={q.label} onClick={() => runQuick(q)} disabled={busy} style={{ background: C.gold + '22', border: `1px solid ${C.gold}66`, color: C.goldBright, borderRadius: 20, padding: '3px 10px', fontFamily: F.display, fontSize: 8.5, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.5 : 1 }}>{q.label}</button>
      ))}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 14, height: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', background: C.bgTerminal, borderRadius: 8, boxShadow: `inset 0 0 0 1px ${C.goldBorder}`, overflow: 'hidden' }}>
          {online === false && (
            <div style={{ fontFamily: F.mono, fontSize: 9.5, color: C.red, padding: '6px 14px', borderBottom: `1px solid ${C.goldBorder}` }}>
              PC control server offline (:3003) — start <span style={{ color: C.gold }}>node server/pc/server.mjs</span>
            </div>
          )}
          <div ref={boxRef} style={{ flex: 1, overflow: 'auto', padding: 14, fontFamily: F.mono, fontSize: 12, color: C.green, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
            {lines.map((l, i) => <div key={i} style={{ color: l.startsWith('boss@') ? C.goldBright : l.startsWith('✗') ? C.red : C.green }}>{l}</div>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderTop: `1px solid ${C.goldBorder}` }}>
            <span style={{ color: C.goldBright, fontFamily: F.mono, fontSize: 12 }}>boss@jarvis:~$</span>
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && runCmd(input)}
              placeholder={busy ? 'running…' : ''}
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: C.green, fontFamily: F.mono, fontSize: 12 }} />
          </div>
        </div>
        <Panel title="Command History" style={{ overflow: 'auto' }}>
          {hist.length === 0 && <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>no commands yet</span>}
          {hist.map((h, i) => (
            <div key={i} style={{ fontFamily: F.mono, fontSize: 9, padding: '3px 0', borderBottom: `1px solid ${C.goldBorder}55` }}>
              <div style={{ color: C.gold }}>{h.cmd}</div>
              <div style={{ color: h.code === 0 ? C.goldDim : C.red, fontSize: 8 }}>exit {h.code} · {h.ms}ms</div>
            </div>
          ))}
        </Panel>
      </div>
    </ScreenFrame>
  )
}
