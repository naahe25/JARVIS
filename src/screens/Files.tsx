import { useEffect, useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { pc, probePc, type DirEntry } from '../db/pc'
import { C, F } from '../theme'

// Real dual-drive explorer over JARVIS-PC (server/pc/server.mjs). Directories
// lazy-load on expand via the `list` op; files preview via `read`. When the PC
// server is offline, an honest banner shows instead of any mock tree.
function fmtSize(n: number): string {
  if (!n) return ''
  if (n < 1024) return `${n}B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)}KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)}MB`
  return `${(n / 1024 ** 3).toFixed(1)}GB`
}
const codeExt = /\.(tsx?|jsx?|mjs|py|json|ya?ml|md|css|html|sh)$/i
const sep = (p: string) => (p.includes('\\') ? '\\' : '/')
const join = (dir: string, name: string) => dir.replace(/[\\/]$/, '') + sep(dir) + name

function DirNode({ dir, name, depth, onPick }: { dir: string; name: string; depth: number; onPick: (file: string) => void }) {
  const [open, setOpen] = useState(false)
  const [entries, setEntries] = useState<DirEntry[] | null>(null)
  const [err, setErr] = useState('')
  const toggle = async () => {
    const next = !open; setOpen(next)
    if (next && entries === null) {
      try { const r = await pc.list(dir); setEntries(r.entries.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name))) }
      catch (e: any) { setErr(e.message || 'read failed') }
    }
  }
  return (
    <div>
      <div onClick={toggle} style={{ display: 'flex', gap: 8, padding: '2px 0', paddingLeft: depth * 14, cursor: 'pointer', fontFamily: F.mono, fontSize: 11, color: C.gold }}>
        <span style={{ color: C.goldDim }}>{open ? '▾' : '▸'}</span>
        <span style={{ flex: 1 }}>📁 {name}</span>
      </div>
      {open && err && <div style={{ paddingLeft: (depth + 1) * 14, fontFamily: F.mono, fontSize: 9, color: C.red }}>{err}</div>}
      {open && entries?.map((e) => e.dir
        ? <DirNode key={e.name} dir={join(dir, e.name)} name={e.name} depth={depth + 1} onPick={onPick} />
        : (
          <div key={e.name} onClick={() => onPick(join(dir, e.name))}
            style={{ display: 'flex', gap: 8, padding: '2px 0', paddingLeft: (depth + 1) * 14, cursor: 'pointer', fontFamily: F.mono, fontSize: 11, color: C.white }}>
            <span style={{ color: C.goldDim }}>·</span>
            <span style={{ flex: 1 }}>📄 {e.name}</span>
            <span style={{ color: C.goldDim }}>{fmtSize(e.size)}</span>
            <span style={{ color: C.goldDim, width: 90, textAlign: 'right' }}>{e.mtime ? new Date(e.mtime).toLocaleDateString() : ''}</span>
          </div>
        ))}
    </div>
  )
}

export function Files() {
  const [online, setOnline] = useState<boolean | null>(null)
  const [preview, setPreview] = useState<{ file: string; content: string; truncated?: boolean } | null>(null)
  const [cmd, setCmd] = useState('')
  const [ops, setOps] = useState<string[]>([])
  const emit = useStore((s) => s.emit)
  const speak = useStore((s) => s.speak)

  useEffect(() => { probePc().then(setOnline) }, [])

  const pick = async (file: string) => {
    try {
      if (codeExt.test(file) || file.length) {
        const r = await pc.read(file)
        setPreview({ file, content: r.content.slice(0, 4000), truncated: r.truncated })
      }
    } catch (e: any) { setPreview({ file, content: `— cannot read: ${e.message} —` }) }
  }

  // Natural-language command bar → JARVIS-PC. The Hermes/PC layer plans the
  // concrete op; here we log the request and hand it to the bus via the daemon.
  const run = () => {
    if (!cmd.trim()) return
    const line = `${new Date().toLocaleTimeString().slice(0, 8)}  ${cmd}`
    setOps((o) => [line, ...o].slice(0, 10))
    emit('agent', `JARVIS-PC ⟵ "${cmd}"`)
    speak(`Boss, on it. ${cmd}`)
    setCmd('')
  }

  const roots = ['C:\\', 'D:\\']

  return (
    <ScreenFrame title="FILES" sub="JARVIS-PC · live dual-drive explorer">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
        {online === false && (
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.red, padding: '6px 10px', borderRadius: 6, boxShadow: `inset 0 0 0 1px ${C.red}55` }}>
            JARVIS-PC control server offline (:3003). Start it with <span style={{ color: C.gold }}>node server/pc/server.mjs</span> — live file access resumes instantly.
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="e.g. move all screenshots from desktop to HDD/Screenshots"
            style={{ flex: 1, background: C.glass, border: `1px solid ${C.goldBorder}`, borderRadius: 6, padding: '8px 12px', color: C.white, fontFamily: F.mono, fontSize: 11, outline: 'none' }} />
          <button onClick={run} style={{ background: C.gold + '22', border: `1px solid ${C.gold}`, color: C.goldBright, borderRadius: 6, padding: '0 16px', fontFamily: F.display, fontSize: 11, cursor: 'pointer' }}>EXECUTE</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, flex: 1, minHeight: 0 }}>
          {roots.map((r) => (
            <Panel key={r} title={`Drive · ${r}`} style={{ overflow: 'auto' }}>
              {online === null ? <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>connecting…</span>
                : <DirNode dir={r} name={r} depth={0} onPick={pick} />}
            </Panel>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, height: 140 }}>
          <Panel title="Preview" style={{ overflow: 'auto' }}>
            {preview ? (
              <div style={{ fontFamily: F.mono, fontSize: 10, color: C.gold }}>
                {preview.file}{preview.truncated && <span style={{ color: C.amber }}> · truncated</span>}
                <pre style={{ marginTop: 6, color: C.white, fontSize: 9, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{preview.content}</pre>
              </div>
            ) : <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>select a file to preview</span>}
          </Panel>
          <Panel title="Recent Operations" style={{ overflow: 'auto' }}>
            {ops.length === 0 && <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>no operations yet</span>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {ops.map((o, i) => <div key={i} style={{ fontFamily: F.mono, fontSize: 8.5, color: C.goldDim }}>{o}</div>)}
            </div>
          </Panel>
        </div>
      </div>
    </ScreenFrame>
  )
}
