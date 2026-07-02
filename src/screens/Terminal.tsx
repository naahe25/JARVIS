import { useEffect, useRef, useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

const QUICK = ['DISK CHECK', 'CLEAR CACHE', 'PROCESS LIST', 'NETWORK STATUS', 'SYSTEM INFO']

const FAKE: Record<string, string[]> = {
  'DISK CHECK': ['C:\\ SSD  238GB / 256GB  · 18GB free', 'D:\\ HDD  402GB / 500GB  · 98GB free', 'health: OK'],
  'CLEAR CACHE': ['clearing %TEMP%…', 'freed 2.4GB', 'done'],
  'PROCESS LIST': ['ollama.exe        3.9GB  glm-5.2:cloud', 'python.exe        2.1GB  brain_sim.py', 'node.exe          410MB  hermes-daemon', 'nats-server.exe    22MB  :4222'],
  'NETWORK STATUS': ['NATS :4222  ● up', 'Chatterbox :5002  ● up', 'Whisper :5003  ● up', 'Obsidian REST :27124  ● up'],
  'SYSTEM INFO': ['Ryzen 5 5600G · 6C/12T · 4.4GHz', 'RAM 16GB DDR4 · 61% used', 'GPU none · CPU inference via Ollama'],
}

export function Terminal() {
  const [lines, setLines] = useState<string[]>(['J.A.R.V.I.S. shell · JARVIS-PC child process', 'type a command or use JARVIS run <cmd>', ''])
  const [input, setInput] = useState('')
  const [hist, setHist] = useState<{ cmd: string; code: number; ms: number }[]>([])
  const emit = useStore((s) => s.emit)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => { boxRef.current?.scrollTo(0, boxRef.current.scrollHeight) }, [lines])

  const exec = (cmd: string) => {
    if (!cmd.trim()) return
    const out = FAKE[cmd.toUpperCase()] ?? [`'${cmd}' executed · exit 0`]
    setLines((l) => [...l, `boss@jarvis:~$ ${cmd}`, ...out, ''])
    setHist((h) => [{ cmd, code: 0, ms: Math.round(20 + Math.random() * 300) }, ...h].slice(0, 20))
    emit('agent', `JARVIS-PC · terminal · ${cmd}`)
    setInput('')
  }

  return (
    <ScreenFrame title="TERMINAL" sub="persistent shell · logged to Obsidian/TaskHistory"
      right={<div style={{ display: 'flex', gap: 6 }}>{QUICK.map((q) => (
        <button key={q} onClick={() => exec(q)} style={{ background: C.gold + '22', border: `1px solid ${C.gold}66`, color: C.goldBright, borderRadius: 20, padding: '3px 10px', fontFamily: F.display, fontSize: 8.5, cursor: 'pointer' }}>{q}</button>
      ))}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 14, height: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', background: C.bgTerminal, borderRadius: 8, boxShadow: `inset 0 0 0 1px ${C.goldBorder}`, overflow: 'hidden' }}>
          <div ref={boxRef} style={{ flex: 1, overflow: 'auto', padding: 14, fontFamily: F.mono, fontSize: 12, color: C.green, lineHeight: 1.5 }}>
            {lines.map((l, i) => <div key={i} style={{ color: l.startsWith('boss@') ? C.goldBright : C.green }}>{l}</div>)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderTop: `1px solid ${C.goldBorder}` }}>
            <span style={{ color: C.goldBright, fontFamily: F.mono, fontSize: 12 }}>boss@jarvis:~$</span>
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && exec(input)}
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: C.green, fontFamily: F.mono, fontSize: 12 }} />
          </div>
        </div>
        <Panel title="Command History" style={{ overflow: 'auto' }}>
          {hist.length === 0 && <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>no commands yet</span>}
          {hist.map((h, i) => (
            <div key={i} style={{ fontFamily: F.mono, fontSize: 9, padding: '3px 0', borderBottom: `1px solid ${C.goldBorder}55` }}>
              <div style={{ color: C.gold }}>{h.cmd}</div>
              <div style={{ color: C.goldDim, fontSize: 8 }}>exit {h.code} · {h.ms}ms</div>
            </div>
          ))}
        </Panel>
      </div>
    </ScreenFrame>
  )
}
