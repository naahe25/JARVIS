import { useEffect, useState } from 'react'
import { Panel } from '../ui/Panel'
import { Spark } from '../ui/Spark'
import { dbReady } from '../../db/client'
import { fetchGenerations, subscribeGenerations, type GleGeneration } from '../../db/gle'
import { C, F } from '../../theme'

// BRAIN-screen panel for the Genetic Learning Engine (Layer 1b). Plots best/mean
// fitness per generation from Supabase `gle_generations` (written by
// brain/genetic/run.py) and live-updates via realtime. Degrades to a clear
// call-to-action when the DB or the GLE runner isn't up yet.
export function GleGenerations() {
  const [gens, setGens] = useState<GleGeneration[]>([])

  useEffect(() => {
    if (!dbReady) return
    let unsub = () => {}
    fetchGenerations(200).then((rows) => {
      setGens(rows)
      unsub = subscribeGenerations((row) => setGens((prev) => [...prev, row].slice(-200)))
    }).catch(() => {})
    return () => unsub()
  }, [])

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
      {!dbReady ? (
        <Empty text="GLE offline · configure Supabase, then run  python -m brain.genetic.run" />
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
