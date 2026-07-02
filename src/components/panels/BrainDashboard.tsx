import { Panel } from '../ui/Panel'
import { Bar } from '../ui/Bits'
import { Spark } from '../ui/Spark'
import { useStore } from '../../store/useStore'
import { C, F, PHASES } from '../../theme'

export function BrainDashboard() {
  const nm = useStore((s) => s.neuromods)
  const step = useStore((s) => s.step)
  const phaseIndex = useStore((s) => s.phaseIndex)
  const predErr = useStore((s) => s.predErr)
  const concepts = useStore((s) => s.concepts)
  const phase = PHASES[phaseIndex]
  const nextAt = phase.until === Infinity ? step : phase.until
  const prevAt = phaseIndex > 0 ? PHASES[phaseIndex - 1].until : 0
  const prog = Math.min(1, (step - prevAt) / (nextAt - prevAt || 1))

  const mods: [string, number, string][] = [
    ['DOPAMINE', nm.dopamine, C.gold],
    ['ACETYLCHOLINE', nm.acetylcholine, C.gold],
    ['NOREPINEPHRINE', nm.norepinephrine, C.cyan],
    ['SEROTONIN', nm.serotonin, C.amber],
  ]

  return (
    <Panel title="Brain Dashboard" coord="X−340" style={{ width: 210 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {mods.map(([label, val, color]) => (
          <div key={label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 3 }}>
              <span>{label}</span><span style={{ color }}>{(val * 100).toFixed(0)}%</span>
            </div>
            <Bar value={val} color={color} height={5} />
          </div>
        ))}
      </div>

      <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>phase</span>
        <span style={{ fontFamily: F.display, fontSize: 11, color: C.goldBright }}>{phase.name} PHASE</span>
      </div>
      <div style={{ marginTop: 4 }}>
        <Bar value={prog} color={C.goldBright} height={4} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 8, color: C.goldDim, marginTop: 2 }}>
          <span>progress · ×{phase.plasticity}</span><span>{step.toLocaleString()}</span>
        </div>
      </div>

      <div style={{ marginTop: 10, fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>Top 5 Concepts</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
        {concepts.slice(0, 5).map((c, i) => (
          <div key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.mono, fontSize: 8, color: C.gold }}>
              <span>{c.label}</span><span style={{ color: C.goldDim }}>{(c.strength * 100) | 0}</span>
            </div>
            <Bar value={c.strength} color={C.gold} height={3} />
          </div>
        ))}
      </div>

      <div style={{ marginTop: 8, fontFamily: F.mono, fontSize: 8, color: C.goldDim }}>prediction error</div>
      <Spark data={predErr} color={C.gold} height={34} />
    </Panel>
  )
}
