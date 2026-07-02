import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Pill } from '../components/ui/Bits'
import { C, F } from '../theme'

const FOLDERS = [
  { name: 'JARVIS/Research', color: C.cyan, notes: ['Steganography Survey', 'Adversarial ML Notes', 'Satellite Image Classification'] },
  { name: 'JARVIS/Germany', color: C.gold, notes: ['TU9 Application Plan', 'TU Munich CS Masters', 'APS Certificate'] },
  { name: 'JARVIS/Strategies', color: C.green, notes: ['ICT Confluence v3.4', 'Liquidity Model'] },
  { name: 'JARVIS/Signals', color: C.amber, notes: ['Signal Journal', 'Outcome Log'] },
]

function Graph() {
  const nodes = useMemo(() => {
    const arr: { pos: THREE.Vector3; color: string }[] = []
    FOLDERS.forEach((f) => f.notes.forEach(() => {
      arr.push({ pos: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6), color: f.color })
    }))
    return arr
  }, [])
  const grp = useRef<THREE.Group>(null!)
  useFrame((_, dt) => { if (grp.current) grp.current.rotation.y += dt * 0.15 })
  return (
    <group ref={grp}>
      {nodes.map((n, i) => (
        <mesh key={i} position={n.pos}>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshBasicMaterial color={n.color} toneMapped={false} />
        </mesh>
      ))}
      {nodes.map((n, i) => nodes.slice(i + 1).filter(() => Math.random() < 0.12).map((m, j) => {
        const g = new THREE.BufferGeometry().setFromPoints([n.pos, m.pos])
        return <line key={`${i}-${j}`}><primitive object={g} attach="geometry" /><lineBasicMaterial color={C.gold} transparent opacity={0.25} /></line>
      }))}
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
        <Panel title="Knowledge Graph" style={{ padding: 0, overflow: 'hidden' }}>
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
