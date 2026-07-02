import { useStore } from '../../store/useStore'
import { C, F, PHASES } from '../../theme'

export function StatusBar() {
  const symbol = useStore((s) => s.symbol)
  const price = useStore((s) => s.price)
  const step = useStore((s) => s.step)
  const phaseIndex = useStore((s) => s.phaseIndex)
  const voiceText = useStore((s) => s.voiceText)
  const speaking = useStore((s) => s.speaking)
  const waveform = useStore((s) => s.waveform)
  const phase = PHASES[phaseIndex]

  const Sep = () => <span style={{ color: C.goldBorder }}>│</span>

  return (
    <div style={{
      height: 32, minHeight: 32, background: C.bgStatusBar, borderTop: `1px solid ${C.goldBorder}`,
      display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', fontSize: 12, zIndex: 20,
    }}>
      <span style={{ fontFamily: F.display, letterSpacing: 3, color: C.gold, fontWeight: 700 }}>JARVIS</span>
      <Sep />
      <span style={{ fontFamily: F.mono, fontSize: 12 }}>
        <span style={{ color: C.gold }}>{symbol}</span> <span style={{ color: C.white }}>{price}</span>
      </span>
      <Sep />
      <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, display: 'flex', alignItems: 'center', gap: 4 }}>
        MODEL
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.green, boxShadow: `0 0 5px ${C.green}` }} />
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.gold }} />
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: C.goldDim }} />
      </span>
      <Sep />
      <span style={{ fontFamily: F.display, fontSize: 9, color: C.gold }}>NATS</span>
      <span style={{ fontFamily: F.mono, fontSize: 9, color: C.green, animation: 'pulseGold 2s infinite' }}>Syncing</span>
      <Sep />
      <span style={{ fontFamily: F.mono, fontSize: 11, color: C.goldBright }}>{step.toLocaleString()}</span>
      <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>phase</span>
      <span style={{ fontFamily: F.display, fontSize: 10, color: C.goldBright }}>{phase.name}</span>

      <div style={{ flex: 1 }} />
      <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, maxWidth: 340, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
        {speaking ? voiceText : 'idle…'}
      </span>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 18 }}>
        {waveform.map((h, i) => (
          <span key={i} style={{ width: 2, height: `${Math.max(8, h * 100)}%`, background: C.goldBright, opacity: speaking ? 1 : 0.4 }} />
        ))}
      </div>
    </div>
  )
}
