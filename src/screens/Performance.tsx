import { useMemo } from 'react'
import { ScreenFrame, DataSourceBadge } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Row, Pill, Bar } from '../components/ui/Bits'
import { Spark } from '../components/ui/Spark'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

export function Performance() {
  const history = useStore((s) => s.history)
  const bp = useStore((s) => s.vibe.behaviorProfile)

  const { equity, wins, losses, months, maxDD, sharpe } = useMemo(() => {
    const chron = [...history].sort((a, b) => a.timestamp - b.timestamp)
    let acc = 0
    const equity = chron.map((h) => (acc += h.pnlPct))
    const wins = history.filter((h) => h.status === 'TP HIT').length
    const losses = history.filter((h) => h.status === 'SL HIT').length
    const mMap: Record<string, number> = {}
    chron.forEach((h) => {
      const k = new Date(h.timestamp).toLocaleString('en', { month: 'short' })
      mMap[k] = (mMap[k] || 0) + h.pnlPct
    })
    const months = Object.entries(mMap)

    // real max drawdown (peak-to-trough on the cumulative equity curve, in % pts)
    let peak = 0, maxDD = 0
    for (const e of equity) { peak = Math.max(peak, e); maxDD = Math.min(maxDD, e - peak) }

    // per-trade Sharpe = mean(return) / stdev(return)
    const rs = chron.map((h) => h.pnlPct)
    const mean = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0
    const variance = rs.length ? rs.reduce((a, b) => a + (b - mean) ** 2, 0) / rs.length : 0
    const std = Math.sqrt(variance) || 1
    const sharpe = mean / std

    return { equity, wins, losses, months, maxDD, sharpe }
  }, [history])

  const total = wins + losses || 1
  const wr = (wins / total) * 100
  const grossW = history.filter((h) => h.pnlPct > 0).reduce((a, b) => a + b.pnlPct, 0)
  const grossL = Math.abs(history.filter((h) => h.pnlPct < 0).reduce((a, b) => a + b.pnlPct, 0)) || 1
  const pf = (grossW / grossL).toFixed(2)
  const trend = equity[equity.length - 1] >= (equity[0] ?? 0)

  return (
    <ScreenFrame title="PERFORMANCE" sub={<DataSourceBadge />}
      right={<div style={{ display: 'flex', gap: 6 }}>{['7D', '30D', '90D', 'ALL'].map((d, i) => <Pill key={d} active={i === 3}>{d}</Pill>)}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'minmax(0,1fr) minmax(0,1fr) auto', gap: 14, height: '100%', overflowY: 'auto' }}>
        <Panel title="Equity Curve" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            <Spark data={equity.length ? equity : [0, 0]} color={trend ? C.green : C.red} height={180} fill />
          </div>
        </Panel>

        <Panel title="Outcome Split" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
          <Donut wins={wins} losses={losses} />
          <div>
            <Row label="TP HIT" value={`${wins} · ${wr.toFixed(0)}%`} valueColor={C.green} />
            <Row label="SL HIT" value={`${losses} · ${(100 - wr).toFixed(0)}%`} valueColor={C.red} />
          </div>
        </Panel>

        <Panel title="Monthly Return %" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 8, padding: '10px 4px' }}>
            {months.map(([m, v]) => {
              const mx = Math.max(...months.map(([, x]) => Math.abs(x)), 1)
              return (
                <div key={m} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{ width: '70%', height: `${(Math.abs(v) / mx) * 80}%`, background: v >= 0 ? C.green : C.red, boxShadow: `0 0 8px ${v >= 0 ? C.green : C.red}66`, borderRadius: 2 }} />
                  <span style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim }}>{m}</span>
                </div>
              )
            })}
          </div>
        </Panel>

        <Panel title="Statistics">
          <div style={{ columns: 2, columnGap: 20 }}>
            <Row label="TOTAL SIGNALS" value={String(history.length)} />
            <Row label="WIN RATE" value={`${wr.toFixed(1)}%`} valueColor={C.green} />
            <Row label="LOSS RATE" value={`${(100 - wr).toFixed(1)}%`} valueColor={C.red} />
            <Row label="PROFIT FACTOR" value={pf} valueColor={C.goldBright} />
            <Row label="AVG WINNER" value={`+${(grossW / (wins || 1)).toFixed(2)}%`} valueColor={C.green} />
            <Row label="AVG LOSER" value={`−${(grossL / (losses || 1)).toFixed(2)}%`} valueColor={C.red} />
            <Row label="SHARPE" value={sharpe.toFixed(2)} valueColor={C.goldBright} />
            <Row label="MAX DD" value={`${maxDD.toFixed(1)}%`} valueColor={C.red} />
          </div>
        </Panel>

        <div style={{ gridColumn: '1 / -1' }}>
          <BehavioralDiagnostics bp={bp} />
        </div>
      </div>
    </ScreenFrame>
  )
}

// Directive 3.7 — Behavioural Diagnostics, sourced from Vibe-Trading's
// analyze_trade_journal (the operator's real broker-export behavioural profile).
function BehavioralDiagnostics({ bp }: { bp: ReturnType<typeof useStore.getState>['vibe']['behaviorProfile'] }) {
  const bias = (label: string, v: number | null, hint: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>{label}</span>
        <span style={{ fontFamily: F.mono, fontSize: 10, color: v == null ? C.goldDim : v > 0.5 ? C.red : C.green }}>
          {v == null ? '—' : `${(v * 100).toFixed(0)}%`}
        </span>
      </div>
      <Bar value={v ?? 0} color={v == null ? C.goldDim : v > 0.5 ? C.red : C.green} height={5} />
      <span style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim }}>{hint}</span>
    </div>
  )
  return (
    <Panel title="Behavioural Diagnostics · Vibe-Trading Journal">
      {bp ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 18 }}>
          {bias('DISPOSITION EFFECT', bp.disposition, 'selling winners too early')}
          {bias('OVERTRADING', bp.overtrading, 'excess trade frequency')}
          {bias('MOMENTUM CHASING', bp.momentumChasing, 'buying into extended moves')}
          {bias('ANCHORING', bp.anchoring, 'fixation on entry price')}
        </div>
      ) : (
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim, padding: '4px 0' }}>
          No journal analysed yet, Boss. Export your broker trade history and run Vibe-Trading's
          <span style={{ color: C.gold }}> analyze_trade_journal</span> — the four bias scores populate here.
        </div>
      )}
    </Panel>
  )
}

function Donut({ wins, losses }: { wins: number; losses: number }) {
  const total = wins + losses || 1
  const wr = wins / total
  const r = 46, c = 2 * Math.PI * r
  return (
    <svg width={120} height={120}>
      <circle cx={60} cy={60} r={r} fill="none" stroke={C.red} strokeWidth={16} />
      <circle cx={60} cy={60} r={r} fill="none" stroke={C.green} strokeWidth={16}
        strokeDasharray={c} strokeDashoffset={c * (1 - wr)} transform="rotate(-90 60 60)"
        style={{ filter: `drop-shadow(0 0 5px ${C.green})` }} />
      <text x={60} y={60} textAnchor="middle" dominantBaseline="middle" fontFamily={F.display} fontSize={20} fill={C.green}>{(wr * 100).toFixed(0)}%</text>
    </svg>
  )
}
