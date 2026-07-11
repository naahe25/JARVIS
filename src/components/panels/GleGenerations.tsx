import { useEffect } from 'react'
import { Panel } from '../ui/Panel'
import { Spark } from '../ui/Spark'
import { dbReady } from '../../db/client'
import { fetchGenerations } from '../../db/gle'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

// BRAIN-screen panel for the Genetic Learning Engine (Layer 1b). Plots best/mean
// fitness per generation from MongoDB `gle_generations` (written by
// brain/genetic/run.py) and live-updates via the bus (`jarvis.gle.generation`,
// stored in `gleGenerations`). Degrades to a clear CTA when the DB / runner is down.
export function GleGenerations() {
  const gens = useStore((s) => s.gleGenerations)
  const setGleGenerations = useStore((s) => s.setGleGenerations)

  // one-time history load; live updates arrive via the bus → store slice
  useEffect(() => {
    if (!dbReady()) return
    fetchGenerations(200).then((rows) => {
      if (rows.length) setGleGenerations(rows)
    }).catch(() => {})
  }, [setGleGenerations])

  const latest = gens[gens.length - 1]
  const best = gens.map((g) => g.best_fitness ?? 0)
  const mean = gens.map((g) => g.mean_fitness ?? 0)

  const stat = (label: string, value: string) => (
    <div style={{ flex: 1 }}>
      <div style={{ fontFamily: F.mono, fontSize: 8, letterSpacing: 1, color: C.goldDim }}>{label}</div>
      <div style={{ fontFamily: F.mono, fontSize: 14, color: C.white }}>{value}</div>
    </div>
  )

  return (
    <Panel title="Genetic Learning Engine · fitness evolution">
      {!dbReady() ? (
        <Empty text="GLE offline · set MONGODB_URI, then run  python -m brain.genetic.run" />
      ) : gens.length === 0 ? (
        <Empty text="No generations yet · start the GLE runner:  python -m brain.genetic.run" />
      ) : (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 8 }}>
            {stat('GENERATION', String(latest?.generation ?? 0))}
            {stat('BEST FITNESS', (latest?.best_fitness ?? 0).toFixed(3))}
            {stat('DIVERSITY', (latest?.diversity ?? 0).toFixed(3))}
            {stat('MUTATION Pm', (latest?.mutation_pm ?? 0).toFixed(3))}
            {stat('POP', String(latest?.population ?? 0))}
          </div>
          <div style={{ fontFamily: F.mono, fontSize: 8, letterSpacing: 1, color: C.gold, marginBottom: 2 }}>
            BEST FITNESS  (WinRate × ProfitFactor − MaxDrawdown)
          </div>
          <Spark data={best} color={C.gold} height={44} fill />
          <div style={{ fontFamily: F.mono, fontSize: 8, letterSpacing: 1, color: C.goldDim, margin: '6px 0 2px' }}>
            MEAN FITNESS
          </div>
          <Spark data={mean} color={C.cyan} height={30} />
        </>
      )}
    </Panel>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div style={{
      fontFamily: F.mono, fontSize: 10, letterSpacing: 1, color: C.goldDim,
      padding: '18px 8px', textAlign: 'center', lineHeight: 1.6,
    }}>
      {text}
    </div>
  )
}
