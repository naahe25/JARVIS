import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Pill } from '../components/ui/Bits'
import { useStore } from '../store/useStore'
import { pc, type VaultGroup } from '../db/pc'
import { C, F } from '../theme'

// Stable colour per folder so the vault tree + graph stay visually consistent.
const FOLDER_COLORS = [C.cyan, C.gold, C.green, C.amber, C.white]
const folderColor = (i: number) => FOLDER_COLORS[i % FOLDER_COLORS.length]

// Neuro-symbolic knowledge graph (Graphifyy vision): the SYMBOLIC layer is the
// Obsidian vault (folders/notes, outer shell); the NEURAL layer is the brain's
// live Concept Layer (inner core, nodes sized/pulsing by concept strength). Edges
// bind each concept to a note (symbol grounding) + concept↔concept topology.
// Concept nodes stream from the store, so the graph breathes with the brain.
function Graph({ groups }: { groups: VaultGroup[] }) {
  // symbolic: one node per real vault note, stable positions on an outer shell.
  // Cap at GRAPH_CAP nodes/folder so a large auto-generated folder can't flood the
  // scene (perf); the Vault list still shows every note.
  const GRAPH_CAP = 40
  const notes = useMemo(() => {
    const arr: { pos: THREE.Vector3; color: string }[] = []
    const capped = groups.map((f) => Math.min(f.notes.length, GRAPH_CAP))
    const total = Math.max(1, capped.reduce((a, n) => a + n, 0))
    let k = 0
    groups.forEach((f, gi) => {
      for (let i = 0; i < Math.min(f.notes.length, GRAPH_CAP); i++) {
        const a = (k / total) * Math.PI * 2, b = (k % 3 - 1) * 0.9
        arr.push({ pos: new THREE.Vector3(Math.cos(a) * 4.2, b, Math.sin(a) * 4.2), color: folderColor(gi) })
        k++
      }
    })
    return arr
  }, [groups])

  // neural: concept nodes, deterministic inner-ring positions by index (stable as
  // strengths update), coloured cyan (the Concept-Layer identity colour)
  const concepts = useStore((s) => s.concepts)
  const conceptNodes = concepts.map((c, i) => {
    const n = Math.max(1, concepts.length)
    const a = (i / n) * Math.PI * 2
    return { pos: new THREE.Vector3(Math.cos(a) * 1.9, Math.sin(a * 1.7) * 0.7, Math.sin(a) * 1.9), strength: c.strength }
  })

  const grp = useRef<THREE.Group>(null!)
  const core = useRef<THREE.Group>(null!)
  useFrame((state, dt) => {
    if (grp.current) grp.current.rotation.y += dt * 0.15
    if (core.current) {
      const t = state.clock.elapsedTime
      core.current.children.forEach((c, i) => {
        const s = 0.9 + Math.sin(t * 2 + i) * 0.12 + (conceptNodes[i]?.strength ?? 0.5) * 0.5
        c.scale.setScalar(s)
      })
    }
  })

  return (
    <group ref={grp}>
      {/* symbolic note nodes */}
      {notes.map((n, i) => (
        <mesh key={`note-${i}`} position={n.pos}>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshBasicMaterial color={n.color} toneMapped={false} />
        </mesh>
      ))}
      {/* neural concept nodes (pulse by strength) */}
      <group ref={core}>
        {conceptNodes.map((c, i) => (
          <mesh key={`concept-${i}`} position={c.pos}>
            <sphereGeometry args={[0.13 + c.strength * 0.12, 16, 16]} />
            <meshBasicMaterial color={C.cyan} toneMapped={false} transparent opacity={0.55 + c.strength * 0.45} />
          </mesh>
        ))}
      </group>
      {/* symbol grounding: each concept → a note; + concept↔concept topology */}
      {conceptNodes.map((c, i) => {
        const note = notes[i % Math.max(1, notes.length)]
        const next = conceptNodes[(i + 1) % Math.max(1, conceptNodes.length)]
        const ground = note ? new THREE.BufferGeometry().setFromPoints([c.pos, note.pos]) : null
        const topo = next ? new THREE.BufferGeometry().setFromPoints([c.pos, next.pos]) : null
        return (
          <group key={`edge-${i}`}>
            {ground && <line><primitive object={ground} attach="geometry" /><lineBasicMaterial color={C.gold} transparent opacity={0.18} /></line>}
            {topo && <line><primitive object={topo} attach="geometry" /><lineBasicMaterial color={C.cyan} transparent opacity={0.3} /></line>}
          </group>
        )
      })}
    </group>
  )
}

export function Research() {
  const [groups, setGroups] = useState<VaultGroup[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading')
  const [root, setRoot] = useState('')
  const [sel, setSel] = useState<{ name: string; path: string } | null>(null)
  const [md, setMd] = useState('')
  const [noteState, setNoteState] = useState<'idle' | 'loading' | 'error'>('idle')

  // Load the real vault tree from the PC control server (filesystem-backed, so it
  // works whether or not Obsidian itself is running). Honest offline state if the
  // PC server is down — no placeholder notes.
  useEffect(() => {
    let alive = true
    pc.vaultTree()
      .then((t) => {
        if (!alive) return
        if (!t.ok || t.groups.length === 0) { setStatus('offline'); return }
        setGroups(t.groups); setRoot(t.root ?? ''); setStatus('ready')
        // auto-select the first note
        const first = t.groups.find((g) => g.notes.length)?.notes[0]
        if (first) setSel({ name: first.name, path: first.path })
      })
      .catch(() => { if (alive) setStatus('offline') })
    return () => { alive = false }
  }, [])

  // Fetch the selected note's real markdown content.
  useEffect(() => {
    if (!sel) return
    let alive = true
    setNoteState('loading')
    pc.vaultRead(sel.path)
      .then((n) => { if (!alive) return; if (n.ok) { setMd(n.content ?? ''); setNoteState('idle') } else { setMd(''); setNoteState('error') } })
      .catch(() => { if (alive) { setMd(''); setNoteState('error') } })
    return () => { alive = false }
  }, [sel])

  const sub = status === 'ready' ? `Obsidian vault · ${root}` : status === 'loading' ? 'Obsidian vault · loading…' : 'Obsidian vault · PC server offline'

  return (
    <ScreenFrame title="RESEARCH" sub={sub}
      right={<div style={{ display: 'flex', gap: 6 }}>{['NEW NOTE', 'SUMMARIZE', 'LINK STRATEGY', 'EXPORT PDF', '→ GERMANY'].map((a) => <Pill key={a}>{a}</Pill>)}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 1.4fr', gap: 14, height: '100%' }}>
        <Panel title="Vault" style={{ overflow: 'auto' }}>
          {status === 'offline' && (
            <div style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim, lineHeight: 1.5 }}>
              vault unreachable — start the PC control server:<br /><span style={{ color: C.amber }}>node server/pc/server.mjs</span>
            </div>
          )}
          {status === 'loading' && <div style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>loading vault…</div>}
          {status === 'ready' && groups.map((f, gi) => (
            <div key={f.folder} style={{ marginBottom: 8 }}>
              <div style={{ fontFamily: F.mono, fontSize: 10, color: folderColor(gi), marginBottom: 3 }}>📁 {f.folder}</div>
              {f.notes.map((n) => (
                <div key={n.path} onClick={() => setSel({ name: n.name, path: n.path })} style={{ fontFamily: F.mono, fontSize: 10, paddingLeft: 14, color: sel?.path === n.path ? C.goldBright : C.goldDim, cursor: 'pointer' }}>· {n.name}</div>
              ))}
            </div>
          ))}
        </Panel>
        <Panel title="Neuro-Symbolic Graph · Obsidian + Concept Layer" style={{ padding: 0, overflow: 'hidden' }}>
          <Canvas camera={{ position: [0, 0, 9], fov: 50 }}>
            <color attach="background" args={['#0a0f18']} />
            <Graph groups={groups} />
          </Canvas>
        </Panel>
        <Panel title={sel?.name ?? 'No note selected'} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, minHeight: 0 }}>
          <textarea value={md} onChange={(e) => setMd(e.target.value)}
            placeholder={noteState === 'loading' ? 'loading note…' : noteState === 'error' ? 'could not read note' : sel ? '' : 'select a note'}
            style={{ background: C.bgTerminal, border: `1px solid ${C.goldBorder}`, borderRadius: 6, color: C.gold, fontFamily: F.mono, fontSize: 10, padding: 8, resize: 'none', outline: 'none' }} />
          <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: 8, overflow: 'auto', fontFamily: F.mono, fontSize: 10, color: C.white, whiteSpace: 'pre-wrap' }}>
            {md.replace(/^# (.*)$/gm, '◆ $1').replace(/\[\[(.*?)\]\]/g, '🔗$1').replace(/- \[x\]/g, '☑').replace(/- \[ \]/g, '☐')}
          </div>
        </Panel>
      </div>
    </ScreenFrame>
  )
}
