import { useStore } from '../../store/useStore'
import { C, F, PHASES } from '../../theme'

// Frosted status box directly beneath the central orb.
export function StatusBox() {
  const status = useStore((s) => s.status)
  const mood = useStore((s) => s.mood)
  const phaseIndex = useStore((s) => s.phaseIndex)
  const color = mood === 'signal' ? C.green : mood === 'warn' ? C.amber : mood === 'halt' ? C.red : C.white
  return (
    <div style={{
      width: 240, padding: '8px 0', borderRadius: 4,
      background: 'rgba(8,12,22,0.7)', backdropFilter: 'blur(6px)',
      boxShadow: `inset 0 0 0 1px ${C.goldBorder}`, textAlign: 'center',
    }}>
      <div style={{ fontFamily: F.mono, fontSize: 22, color, letterSpacing: 2 }}>{status}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 2 }}>
        <span style={{ fontFamily: F.display, fontSize: 9, color: C.goldDim }}>JARVIS-CORE</span>
        <span style={{ fontFamily: F.display, fontSize: 9, color: C.goldBright }}>{PHASES[phaseIndex].name} PHASE</span>
      </div>
    </div>
  )
}
