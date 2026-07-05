import { BrainDashboard } from '../components/panels/BrainDashboard'
import { ContextFabric } from '../components/panels/ContextFabric'
import { LiveSignal } from '../components/panels/LiveSignal'
import { NextEntry } from '../components/panels/NextEntry'
import { WorkerLanes } from '../components/panels/WorkerLanes'
import { OutputPanel } from '../components/panels/OutputPanel'
import { C, F } from '../theme'

// The intelligence deck — every operational panel that used to crowd the HOME
// orb now lives here, on one clean board, leaving HOME as the pure constellation.
export function Deck() {
  return (
    <div style={{ position: 'absolute', inset: 0, overflowY: 'auto', background: C.bg, padding: '18px 20px 28px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
        <span style={{ fontFamily: F.display, fontSize: 20, letterSpacing: 6, color: C.gold, fontWeight: 700 }}>DECK</span>
        <span style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 3, color: C.goldDim }}>OPERATIONAL INTELLIGENCE</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <BrainDashboard />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <LiveSignal />
          <NextEntry />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minWidth: 320 }}>
          <ContextFabric />
          <OutputPanel />
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <WorkerLanes />
      </div>
    </div>
  )
}
