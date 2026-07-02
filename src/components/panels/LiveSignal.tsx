import { AnimatePresence, motion } from 'framer-motion'
import { Panel } from '../ui/Panel'
import { Row, Sep, Bar } from '../ui/Bits'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

export function LiveSignal() {
  const sig = useStore((s) => s.signal)
  const status = useStore((s) => s.signalStatus)
  const active = status === 'MONITORING'
  const glow =
    status === 'TP HIT' ? 'flashGreen .5s ease 3' :
    status === 'SL HIT' ? 'flashRed .5s ease 3' : undefined

  return (
    <Panel
      title="Live Signal"
      accent
      labelSize={13}
      glow={glow}
      coord="X+340"
      style={{ width: 264, minHeight: 224 }}
      right={
        <span style={{
          width: 9, height: 9, borderRadius: '50%',
          background: active ? C.green : '#555',
          boxShadow: active ? `0 0 8px ${C.green}` : 'none',
          animation: active ? 'pulseGold 1.4s infinite' : undefined,
        }} />
      }
    >
      <AnimatePresence mode="wait">
        {sig ? (
          <motion.div key={sig.id + status} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div style={{
              width: '100%', textAlign: 'center', padding: '8px 0', borderRadius: 6, marginBottom: 8,
              fontFamily: F.display, fontWeight: 700, fontSize: 16, letterSpacing: 2,
              color: sig.direction === 'BUY' ? C.green : C.red,
              background: sig.direction === 'BUY' ? C.darkGreen : C.darkRed,
              boxShadow: `inset 0 0 0 1px ${sig.direction === 'BUY' ? C.green : C.red}55`,
            }}>
              {sig.direction}
            </div>
            <div style={{ textAlign: 'center', fontFamily: F.display, fontSize: 12, color: C.gold, marginBottom: 8 }}>{sig.symbol}</div>

            <Row label="ENTRY" value={sig.entry} />
            <Row label="TP" value={<span>{sig.tp} <span style={{ color: C.green }}>+{sig.tpPct}%</span></span>} />
            <Row label="SL" value={<span>{sig.sl} <span style={{ color: C.red }}>−{sig.slPct}%</span></span>} />
            <Sep />
            <Row label="R:R" value={`1 : ${sig.rr}`} />
            <Row label="ACCURACY" value={`${sig.accuracy}%`} valueColor={C.goldBright} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 0' }}>
              <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>CONFIDENCE</span>
              <div style={{ flex: 1 }}><Bar value={sig.confidence / 100} color={C.goldBright} height={5} /></div>
              <span style={{ fontFamily: F.mono, fontSize: 10, color: C.white }}>{sig.confidence}</span>
            </div>
            <div style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim, marginTop: 4 }}>
              {new Date(sig.timestamp).toLocaleTimeString()}
            </div>

            <div style={{ textAlign: 'center', marginTop: 8, fontFamily: F.display, fontSize: 10, letterSpacing: 1.5,
              color: status === 'TP HIT' ? C.green : status === 'SL HIT' ? C.red : C.amber,
              animation: active ? 'pulseGold 1.6s infinite' : undefined }}>
              {status}
            </div>
          </motion.div>
        ) : (
          <motion.div key="await" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 170, gap: 10 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#555', animation: 'pulseGold 1.6s infinite' }} />
            <span style={{ fontFamily: F.display, fontSize: 12, color: C.goldDim, letterSpacing: 1.5 }}>AWAITING NEXT SIGNAL</span>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  )
}
