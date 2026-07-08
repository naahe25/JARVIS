import { BrainDashboard } from '../components/panels/BrainDashboard'
import { ContextFabric } from '../components/panels/ContextFabric'
import { WorkerLanes } from '../components/panels/WorkerLanes'
import { OutputPanel } from '../components/panels/OutputPanel'
import { C, F } from '../theme'

// The HUD — the Data Command Center (directive rev 3). Holds the non-trading
// operational panels; the LIVE SIGNAL + NEXT ENTRY trading panels now live on the
// TRADING tab. HOME stays a pure Holographic-Plexus constellation.
export function Hud() {
  return (
    <div style={{ position: 'absolute', inset: 0, overflowY: 'auto', background: C.bg, padding: '18px 20px 28px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
        <span style={{ fontFamily: F.display, fontSize: 20, letterSpacing: 6, color: C.gold, fontWeight: 700 }}>HUD</span>
        <span style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 3, color: C.goldDim }}>DATA COMMAND CENTER</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <BrainDashboard />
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
