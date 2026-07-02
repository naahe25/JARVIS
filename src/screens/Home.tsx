import { OrbCanvas } from '../components/three/Scene'
import { HexRing } from '../components/HexRing'
import { StatusBox } from '../components/panels/StatusBox'
import { BrainDashboard } from '../components/panels/BrainDashboard'
import { ContextFabric } from '../components/panels/ContextFabric'
import { LiveSignal } from '../components/panels/LiveSignal'
import { NextEntry } from '../components/panels/NextEntry'
import { WorkerLanes } from '../components/panels/WorkerLanes'
import { OutputPanel } from '../components/panels/OutputPanel'

// The primary operational view — the full cinematic 3D control room.
export function Home() {
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0 }}><OrbCanvas /></div>
      <HexRing />

      <div style={{ position: 'absolute', left: '50%', top: '60%', transform: 'translateX(-50%)' }}>
        <StatusBox />
      </div>

      <div style={{ position: 'absolute', left: 16, top: 64 }}><BrainDashboard /></div>

      <div style={{ position: 'absolute', right: 16, top: 20 }}><ContextFabric /></div>
      <div style={{ position: 'absolute', right: 16, top: 226 }}><LiveSignal /></div>
      <div style={{ position: 'absolute', right: 16, top: 470 }}><NextEntry /></div>

      <div style={{ position: 'absolute', left: 16, right: 332, bottom: 14 }}><WorkerLanes /></div>
      <div style={{ position: 'absolute', right: 16, bottom: 14 }}><OutputPanel /></div>
    </div>
  )
}
