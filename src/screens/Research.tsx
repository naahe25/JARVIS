import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Pill } from '../components/ui/Bits'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

const FOLDERS = [
  { name: 'JARVIS/Research', color: C.cyan, notes: ['Steganography Survey', 'Adversarial ML Notes', 'Satellite Image Classification'] },
  { name: 'JARVIS/Germany', color: C.gold, notes: ['TU9 Application Plan', 'TU Munich CS Masters', 'APS Certificate'] },
  { name: 'JARVIS/Strategies', color: C.green, notes: ['ICT Confluence v3.4', 'Liquidity Model'] },
  { name: 'JARVIS/Signals', color: C.amber, notes: ['Signal Journal', 'Outcome Log'] },
]

// Neuro-symbolic knowledge graph (Graphifyy vision): the SYMBOLIC layer is the
// Obsidian vault (folders/notes, outer shell); the NEURAL layer is the brain's
// live Concept Layer (inner core, nodes sized/pulsing by concept strength). Edges
// bind each concept to a note (symbol grounding) + concept↔concept topology.
// Concept nodes stream from the store, so the graph breathes with the brain.
function Graph() {
  // symbolic: one node per note, stable positions on an outer shell
  const notes = useMemo(() => {
    const arr: { pos: THREE.Vector3; color: string }[] = []
    let k = 0
    const total = FOLDERS.reduce((a, f) => a + f.notes.length, 0)
    FOLDERS.forEach((f) => f.notes.forEach(() => {
      const a = (k / total) * Math.PI * 2, b = (k % 3 - 1) * 0.9
      arr.push({ pos: new THREE.Vector3(Math.cos(a) * 4.2, b, Math.sin(a) * 4.2), color: f.color })
      k++
    }))
    return arr
  }, [])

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
  const [sel, setSel] = useState('TU9 Application Plan')
  const [md, setMd] = useState('# TU9 Application Plan\n\n**Prime directive:** German Masters at TU9 (TU Munich priority).\n\n- [ ] APS certificate\n- [ ] IELTS 7.0\n- [x] Shortlist: TUM, RWTH, KIT\n- [ ] arXiv preprint · steganography + adversarial ML\n\n[[Adversarial ML Notes]] links to [[Satellite Image Classification]].')

  return (
    <ScreenFrame title="RESEARCH" sub="Obsidian vault · Local REST :27124"
      right={<div style={{ display: 'flex', gap: 6 }}>{['NEW NOTE', 'SUMMARIZE', 'LINK STRATEGY', 'EXPORT PDF', '→ GERMANY'].map((a) => <Pill key={a}>{a}</Pill>)}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 1.4fr', gap: 14, height: '100%' }}>
        <Panel title="Vault" style={{ overflow: 'auto' }}>
          {FOLDERS.map((f) => (
            <div key={f.name} style={{ marginBottom: 8 }}>
              <div style={{ fontFamily: F.mono, fontSize: 10, color: f.color, marginBottom: 3 }}>📁 {f.name}</div>
              {f.notes.map((n) => (
                <div key={n} onClick={() => setSel(n)} style={{ fontFamily: F.mono, fontSize: 10, paddingLeft: 14, color: sel === n ? C.goldBright : C.goldDim, cursor: 'pointer' }}>· {n}</div>
              ))}
            </div>
          ))}
        </Panel>
        <Panel title="Neuro-Symbolic Graph · Obsidian + Concept Layer" style={{ padding: 0, overflow: 'hidden' }}>
          <Canvas camera={{ position: [0, 0, 9], fov: 50 }}>
            <color attach="background" args={['#0a0f18']} />
            <Graph />
          </Canvas>
        </Panel>
        <Panel title={sel} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, minHeight: 0 }}>
          <textarea value={md} onChange={(e) => setMd(e.target.value)}
            style={{ background: C.bgTerminal, border: `1px solid ${C.goldBorder}`, borderRadius: 6, color: C.gold, fontFamily: F.mono, fontSize: 10, padding: 8, resize: 'none', outline: 'none' }} />
          <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 6, padding: 8, overflow: 'auto', fontFamily: F.mono, fontSize: 10, color: C.white, whiteSpace: 'pre-wrap' }}>
            {md.replace(/^# (.*)$/gm, '◆ $1').replace(/\[\[(.*?)\]\]/g, '🔗$1').replace(/- \[x\]/g, '☑').replace(/- \[ \]/g, '☐')}
          </div>
        </Panel>
      </div>
    </ScreenFrame>
  )
}
