import { useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

type Node = { name: string; size?: string; date?: string; children?: Node[]; kind?: 'code' | 'img' | 'pdf' | 'text' }

const SSD: Node = { name: 'C:\\ (256GB SSD)', children: [
  { name: 'JARVIS', children: [
    { name: 'frontend', children: [{ name: 'App.tsx', size: '4.1KB', date: '2026-07-02', kind: 'code' }, { name: 'package.json', size: '812B', date: '2026-07-02', kind: 'code' }] },
    { name: 'hermes', children: [{ name: 'jarvis-core.yaml', size: '2.2KB', date: '2026-07-01', kind: 'text' }, { name: 'SOUL.md', size: '6.8KB', date: '2026-07-01', kind: 'text' }] },
  ] },
  { name: 'Ollama', children: [{ name: 'models.log', size: '44KB', date: '2026-07-02', kind: 'text' }] },
  { name: 'Windows', size: '—', date: '2025-01-10' },
] }

const HDD: Node = { name: 'D:\\ (500GB HDD)', children: [
  { name: 'ModelWeights', children: [{ name: 'hermes-4-14b-q4km.gguf', size: '9.4GB', date: '2026-06-14' }, { name: 'gemma4-12b.gguf', size: '7.1GB', date: '2026-06-14' }] },
  { name: 'BrainState', children: [{ name: 'checkpoint_2145000.npz', size: '1.2GB', date: '2026-07-02' }, { name: 'neuromod_history.parquet', size: '340MB', date: '2026-07-02' }] },
  { name: 'ObsidianVault', children: [{ name: 'JARVIS', children: [{ name: 'MarketAnalysis', size: '—' }, { name: 'Strategies', size: '—' }, { name: 'Germany', size: '—' }] }] },
  { name: 'Screenshots', children: [{ name: 'chart_2026-07-02.png', size: '2.1MB', date: '2026-07-02', kind: 'img' }] },
] }

function Tree({ node, depth = 0, onPick }: { node: Node; depth?: number; onPick: (n: Node) => void }) {
  const [open, setOpen] = useState(depth < 2)
  const folder = !!node.children
  return (
    <div>
      <div onClick={() => (folder ? setOpen(!open) : onPick(node))}
        style={{ display: 'flex', gap: 8, padding: '2px 0', paddingLeft: depth * 14, cursor: 'pointer', fontFamily: F.mono, fontSize: 11, color: folder ? C.gold : C.white }}>
        <span style={{ color: C.goldDim }}>{folder ? (open ? '▾' : '▸') : '·'}</span>
        <span style={{ flex: 1 }}>{folder ? '📁' : '📄'} {node.name}</span>
        {node.size && <span style={{ color: C.goldDim }}>{node.size}</span>}
        {node.date && <span style={{ color: C.goldDim, width: 78, textAlign: 'right' }}>{node.date}</span>}
      </div>
      {folder && open && node.children!.map((c, i) => <Tree key={i} node={c} depth={depth + 1} onPick={onPick} />)}
    </div>
  )
}

export function Files() {
  const [picked, setPicked] = useState<Node | null>(null)
  const [cmd, setCmd] = useState('')
  const emit = useStore((s) => s.emit)
  const speak = useStore((s) => s.speak)
  const [ops, setOps] = useState<string[]>(['09:14:22  move *.png → D:\\Screenshots  (14 files)', '09:02:10  compress ObsidianVault → vault.zip'])

  const run = () => {
    if (!cmd.trim()) return
    const line = `${new Date().toLocaleTimeString().slice(0, 8)}  ${cmd}`
    setOps((o) => [line, ...o].slice(0, 10))
    emit('agent', `JARVIS-PC · ${cmd}`)
    speak(`Boss, executing. ${cmd}`)
    setCmd('')
  }

  return (
    <ScreenFrame title="FILES" sub="JARVIS-PC · dual-drive explorer">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()}
            placeholder="e.g. move all screenshots from desktop to HDD/Screenshots"
            style={{ flex: 1, background: C.glass, border: `1px solid ${C.goldBorder}`, borderRadius: 6, padding: '8px 12px', color: C.white, fontFamily: F.mono, fontSize: 11, outline: 'none' }} />
          <button onClick={run} style={{ background: C.gold + '22', border: `1px solid ${C.gold}`, color: C.goldBright, borderRadius: 6, padding: '0 16px', fontFamily: F.display, fontSize: 11, cursor: 'pointer' }}>EXECUTE</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, flex: 1, minHeight: 0 }}>
          <Panel title="SSD · C:\" style={{ overflow: 'auto' }}><Tree node={SSD} onPick={setPicked} /></Panel>
          <Panel title="HDD · D:\" style={{ overflow: 'auto' }}><Tree node={HDD} onPick={setPicked} /></Panel>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, height: 120 }}>
          <Panel title="Preview">
            {picked ? (
              <div style={{ fontFamily: F.mono, fontSize: 11, color: C.gold }}>
                {picked.name} <span style={{ color: C.goldDim }}>· {picked.size} · {picked.date}</span>
                <pre style={{ marginTop: 6, color: C.white, fontSize: 10 }}>{picked.kind === 'code' ? 'export const JARVIS = "online"\n// syntax-highlighted preview' : picked.kind === 'img' ? '🖼  [ thumbnail render ]' : '— file preview —'}</pre>
              </div>
            ) : <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>select a file to preview</span>}
          </Panel>
          <Panel title="Recent Operations">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {ops.map((o, i) => <div key={i} style={{ fontFamily: F.mono, fontSize: 8.5, color: C.goldDim }}>{o}</div>)}
            </div>
          </Panel>
        </div>
      </div>
    </ScreenFrame>
  )
}
