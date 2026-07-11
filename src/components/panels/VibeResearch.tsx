import { Panel } from '../ui/Panel'
import { Row, Sep, Pill } from '../ui/Bits'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

// VIBE RESEARCH panel (Directive 3.5) — lives in the TRADING tab. Shows the
// current Vibe-Trading run status, the active alpha factors under consideration,
// the trade-journal behavioural profile summary, and a clearly-labelled
// LIVE BROKER TRADING indicator (ON green / OFF red) matching SETTINGS exactly.
function pct(n: number | null): string {
  return n == null ? '—' : `${(n * 100).toFixed(0)}%`
}

export function VibeResearch() {
  const vibe = useStore((s) => s.vibe)
  const bp = vibe.behaviorProfile
  const engineColor = vibe.enabled ? C.green : vibe.installed ? C.amber : C.goldDim
  const engineText = vibe.enabled ? 'ENABLED' : vibe.installed ? 'INSTALLED · DISABLED' : 'NOT INSTALLED'

  return (
    <Panel
      title="Vibe Research"
      labelSize={12}
      coord="X+340"
      right={
        <span style={{
          fontFamily: F.mono, fontSize: 9, letterSpacing: 1,
          color: vibe.liveBrokerTrading ? C.green : C.red,
          boxShadow: `inset 0 0 0 1px ${vibe.liveBrokerTrading ? C.green : C.red}`,
          borderRadius: 4, padding: '2px 6px',
        }}>
          LIVE BROKER {vibe.liveBrokerTrading ? 'ON' : 'OFF'}
        </span>
      }
    >
      <Row label="ENGINE" value={engineText} valueColor={engineColor} />
      <Row label="RUN STATUS" value={vibe.lastRun ? `${vibe.lastRun.tool} · ${vibe.lastRun.ok ? 'ok' : 'err'}` : 'idle'}
        valueColor={vibe.lastRun?.ok === false ? C.red : C.white} />
      {vibe.killEngaged && (
        <Row label="KILL SWITCH" value="ENGAGED" valueColor={C.red} />
      )}

      <Sep />
      <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 6 }}>ALPHA FACTORS UNDER CONSIDERATION</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
        {vibe.activeFactors.length
          ? vibe.activeFactors.map((f) => <Pill key={f} active>{f}</Pill>)
          : <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>none active — awaiting factor_analysis</span>}
      </div>

      <Sep />
      <div style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim, marginBottom: 6 }}>BEHAVIOURAL PROFILE · analyze_trade_journal</div>
      {bp ? (
        <>
          <Row label="DISPOSITION EFFECT" value={pct(bp.disposition)} valueColor={C.cyan} />
          <Row label="OVERTRADING" value={pct(bp.overtrading)} valueColor={C.cyan} />
          <Row label="MOMENTUM CHASING" value={pct(bp.momentumChasing)} valueColor={C.cyan} />
          <Row label="ANCHORING" value={pct(bp.anchoring)} valueColor={C.cyan} />
        </>
      ) : (
        <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>
          no journal analysed — export broker history &amp; run analyze_trade_journal
        </span>
      )}
    </Panel>
  )
}
