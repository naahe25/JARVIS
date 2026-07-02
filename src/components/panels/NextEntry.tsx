import { Panel } from '../ui/Panel'
import { Row } from '../ui/Bits'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

function Arc({ value }: { value: number }) {
  const r = 34, cx = 44, cy = 44, circ = 2 * Math.PI * r
  return (
    <svg width={88} height={88}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.goldBorder} strokeWidth={6} />
      <circle
        cx={cx} cy={cy} r={r} fill="none" stroke={C.goldBright} strokeWidth={6} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - value / 100)}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: 'stroke-dashoffset .4s ease', filter: `drop-shadow(0 0 4px ${C.goldBright})` }}
      />
      <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle"
        fontFamily={F.display} fontSize={17} fill={value >= 75 ? C.goldBright : C.gold}>{Math.round(value)}</text>
      <text x={cx} y={cy + 15} textAnchor="middle" fontFamily={F.mono} fontSize={7} fill={C.goldDim}>CONF</text>
    </svg>
  )
}

export function NextEntry() {
  const ne = useStore((s) => s.nextEntry)
  const forming = ne.confidence >= 75

  return (
    <Panel title="Next Entry Point" labelSize={12} coord="X+340" style={{ width: 264 }}
      glow={forming ? 'pulseBorder 1.4s ease infinite' : undefined}>
      {ne.scanning ? (
        <div style={{ textAlign: 'center', padding: '18px 0', fontFamily: F.mono, fontSize: 10, color: C.goldDim, animation: 'pulseGold 2s infinite' }}>
          SCANNING FOR SETUP…
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Arc value={ne.confidence} />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 14, marginBottom: 4,
              color: ne.direction === 'BUY' ? C.green : C.red }}>{ne.direction}</div>
            <Row label="ZONE" value={`${ne.entryLow}–${ne.entryHigh}`} />
            <Row label="TP" value={ne.tp} valueColor={C.green} />
            <Row label="SL" value={ne.sl} valueColor={C.red} />
            <Row label="R:R" value={`1 : ${ne.rr}`} />
          </div>
        </div>
      )}
      {forming && (
        <div style={{ marginTop: 8, textAlign: 'center', fontFamily: F.display, fontSize: 9, color: C.goldBright, letterSpacing: 1 }}>
          ⚡ SETUP FORMING — CONFIDENCE ≥ 75%
        </div>
      )}
    </Panel>
  )
}
