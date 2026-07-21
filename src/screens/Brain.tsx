import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Text } from '@react-three/drei'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Bar } from '../components/ui/Bits'
import { Spark } from '../components/ui/Spark'
import { GleGenerations } from '../components/panels/GleGenerations'
import { useStore } from '../store/useStore'
import { C, F, PHASES } from '../theme'

const REGIONS: { name: string; color: string; pos: [number, number, number] }[] = [
  { name: 'Brainstem', color: C.red, pos: [0, -2.2, 0] },
  { name: 'Reflex Arc', color: C.red, pos: [0.8, -1.8, 0.4] },
  { name: 'Sensory Cortex', color: '#4488ff', pos: [-1.8, 0.6, 1] },
  { name: 'Motor Cortex', color: '#4488ff', pos: [1.8, 0.6, 1] },
  { name: 'Cerebellum', color: C.green, pos: [0, -1.2, -1.6] },
  { name: 'Association Ctx', color: C.gold, pos: [0, 1.4, 0] },
  { name: 'Feature Layer', color: C.gold, pos: [-1, 1, -0.8] },
  { name: 'Concept Layer', color: C.cyan, pos: [1, 1.2, -0.6] },
  { name: 'Predictive Layer', color: C.cyan, pos: [-1.4, -0.2, 1.2] },
  { name: 'Working Memory', color: '#a060ff', pos: [1.4, -0.2, 1.2] },
  { name: 'Pattern Sep', color: '#a060ff', pos: [-0.8, 0.2, -1.4] },
  { name: 'Global Workspace', color: '#ffffff', pos: [0, 0.4, 0.6] },
  { name: 'Meta Controller', color: '#ffffff', pos: [0.6, 1.8, 0.2] },
  { name: 'ACC', color: C.amber, pos: [-0.6, 1.8, 0.6] },
  { name: 'Frontoinsular', color: C.amber, pos: [1.2, 0.2, -1.2] },
]

function RegionCluster({ region, idx }: { region: (typeof REGIONS)[number]; idx: number }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(() => {
    const act = useStore.getState().regionActivity[idx] ?? 0.3
    if (ref.current) ref.current.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
      if (m) m.opacity = 0.35 + act * 0.65
    })
  })
  return (
    <group position={region.pos} ref={ref}>
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7]}>
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshBasicMaterial color={region.color} transparent opacity={0.6} toneMapped={false} />
        </mesh>
      ))}
      <Text position={[0, 0.6, 0]} fontSize={0.16} color={region.color} anchorX="center">{region.name}</Text>
    </group>
  )
}

export function BrainScreen() {
  const nm = useStore((s) => s.neuromods)
  const step = useStore((s) => s.step)
  const phaseIndex = useStore((s) => s.phaseIndex)
  const predErr = useStore((s) => s.predErr)
  const concepts = useStore((s) => s.concepts)
  const mem = useStore((s) => s.memoryFormations)

  const mods: [string, number, string][] = [
    ['DOPAMINE', nm.dopamine, C.gold], ['ACETYLCHOLINE', nm.acetylcholine, C.gold],
    ['NOREPINEPHRINE', nm.norepinephrine, C.cyan], ['SEROTONIN', nm.serotonin, C.amber],
  ]

  return (
    <ScreenFrame title="BRAIN" sub="1,156,800 neurons · 15 regions · 1.5B synapses">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, height: '100%', minHeight: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 14, flex: 1, minHeight: 0 }}>
        <Panel title="Region Activity · 3D" style={{ padding: 0, overflow: 'hidden' }}>
          <Canvas camera={{ position: [0, 0, 8], fov: 50 }}>
            <color attach="background" args={['#070b14']} />
            <ambientLight intensity={0.5} />
            {REGIONS.map((r, i) => <RegionCluster key={r.name} region={r} idx={i} />)}
            <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.6} />
            <EffectComposer><Bloom intensity={0.9} luminanceThreshold={0.1} mipmapBlur /></EffectComposer>
          </Canvas>
        </Panel>

        <Panel title="Neuromodulators · last 500 steps">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {mods.map(([label, val, color]) => (
              <div key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 9, color, marginBottom: 3 }}>
                  <span>{label}</span><span>{(val * 100).toFixed(0)}%</span>
                </div>
                <Spark data={predErr.map((p) => (p + val) / 2)} color={color} height={30} />
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Developmental Phase">
          <div style={{ display: 'flex', gap: 3, marginBottom: 10 }}>
            {PHASES.map((p, i) => (
              <div key={p.name} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ height: 8, background: i === phaseIndex ? C.goldBright : i < phaseIndex ? C.gold : C.goldBorder, borderRadius: 2, boxShadow: i === phaseIndex ? `0 0 8px ${C.goldBright}` : 'none' }} />
                <div style={{ fontFamily: F.mono, fontSize: 7, color: i === phaseIndex ? C.goldBright : C.goldDim, marginTop: 3 }}>{p.name}</div>
              </div>
            ))}
          </div>
          <table style={{ width: '100%', fontFamily: F.mono, fontSize: 10 }}>
            <tbody>
              {[['STEP COUNT', step.toLocaleString()], ['PHASE', PHASES[phaseIndex].name], ['PLASTICITY', `×${PHASES[phaseIndex].plasticity}`], ['MEMORIES', String(mem)], ['PRUNING EVENTS', String((step / 500000 | 0))]].map(([k, v]) => (
                <tr key={k}><td style={{ color: C.goldDim, padding: '3px 0' }}>{k}</td><td style={{ color: C.white, textAlign: 'right' }}>{v}</td></tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Concept Layer · top 20" style={{ overflow: 'auto' }}>
          {[...concepts, ...concepts, ...concepts].slice(0, 20).map((c, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 9, color: C.gold }}>
                <span>{c.label}</span><span style={{ color: C.goldDim }}>{(c.strength * 100) | 0}%</span>
              </div>
              <Bar value={c.strength} color={C.cyan} height={4} />
            </div>
          ))}
        </Panel>
      </div>

      <SelfImprovementLoop />

      <GleGenerations />
      </div>
    </ScreenFrame>
  )
}

// ── Directive 3.11 v3 — the closed self-improvement loop, made visible ────────
// Live proof the brain is learning from reality: real rewards flowing into
// R-STDP, LLM answers to the brain's own questions, persistent concepts it
// journaled, and the last evolution weight-set applied to the live network.
function SelfImprovementLoop() {
  const rewardLog = useStore((s) => s.rewardLog)
  const lastReward = useStore((s) => s.lastReward)
  const appliedEliteGen = useStore((s) => s.appliedEliteGen)
  const cognitiveLog = useStore((s) => s.cognitiveLog)
  const brainConcepts = useStore((s) => s.brainConcepts)
  const predErr = useStore((s) => s.predErr)

  const live = rewardLog.length > 0 || cognitiveLog.length > 0 || appliedEliteGen >= 0
  const errTrend = predErr[predErr.length - 1] - predErr[0]

  return (
    <Panel title="Self-Improvement Loop · reward → R-STDP · brain ↔ LLM · GLE → weights">
      {!live && (
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim, padding: '4px 0' }}>
          Loop wired, awaiting live traffic, Boss — rewards, cognitive answers, and applied
          elites appear here the moment the brain + daemon are running together.
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 4 }}>REWARD FEED (R-STDP)</div>
          <div style={{ fontFamily: F.display, fontSize: 15, color: lastReward >= 0 ? C.green : C.red }}>
            {lastReward >= 0 ? '+' : ''}{lastReward.toFixed(2)}
          </div>
          {rewardLog.slice(0, 4).map((r, i) => (
            <div key={i} style={{ fontFamily: F.mono, fontSize: 8, color: r.reward >= 0 ? C.green : C.red }}>
              {r.reward >= 0 ? '+' : ''}{r.reward.toFixed(2)} · {r.source}
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 4 }}>PREDICTION ERROR TREND</div>
          <Spark data={predErr} color={errTrend <= 0 ? C.green : C.amber} height={34} />
          <div style={{ fontFamily: F.mono, fontSize: 8, color: errTrend <= 0 ? C.green : C.amber }}>
            {errTrend <= 0 ? 'falling — the brain is learning' : 'rising — novel conditions'}
          </div>
        </div>
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 4 }}>BRAIN ↔ LLM ESCALATION</div>
          {cognitiveLog.length === 0 && <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>no queries yet</div>}
          {cognitiveLog.slice(-3).map((c, i) => (
            <div key={i} style={{ fontFamily: F.mono, fontSize: 8, color: C.cyan, marginBottom: 3 }}>
              step {c.step ?? '—'} · {c.answer.slice(0, 60)}…
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 4 }}>EVOLUTION → LIVE WEIGHTS</div>
          <div style={{ fontFamily: F.display, fontSize: 15, color: appliedEliteGen >= 0 ? C.goldBright : C.goldDim }}>
            {appliedEliteGen >= 0 ? `gen ${appliedEliteGen}` : '—'}
          </div>
          <div style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim, marginBottom: 6 }}>last elite applied</div>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>CONCEPTS JOURNALED</div>
          {brainConcepts.slice(0, 3).map((c, i) => (
            <div key={i} style={{ fontFamily: F.mono, fontSize: 8, color: C.gold }}>{c.label} · step {c.step}</div>
          ))}
          {brainConcepts.length === 0 && <div style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim }}>none yet</div>}
        </div>
      </div>
    </Panel>
  )
}
