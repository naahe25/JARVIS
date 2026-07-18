import { useMemo, useState } from 'react'
import { ScreenFrame, DataSourceBadge } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Pill } from '../components/ui/Bits'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

const FILTERS = ['ALL', 'BUY', 'SELL', 'TP HIT', 'SL HIT', 'ACTIVE'] as const

export function Signals() {
  const history = useStore((s) => s.history)
  const live = useStore((s) => s.signal)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL')

  const rows = useMemo(() => {
    const all = live ? [live, ...history] : history
    return all.filter((r) =>
      filter === 'ALL' ? true :
      filter === 'ACTIVE' ? r.status === 'MONITORING' :
      filter === 'BUY' || filter === 'SELL' ? r.direction === filter :
      r.status === filter)
  }, [history, live, filter])

  const wins = history.filter((h) => h.status === 'TP HIT').length
  const total = history.length || 1
  const wr = ((wins / total) * 100).toFixed(1)
  const totalP = history.reduce((a, b) => a + b.pnlPct, 0).toFixed(2)
  const avgRR = (history.reduce((a, b) => a + b.rr, 0) / total).toFixed(2)
  const best = Math.max(...history.map((h) => h.pnlPct), 0).toFixed(2)
  const worst = Math.min(...history.map((h) => h.pnlPct), 0).toFixed(2)

  const stat = (label: string, val: string, color: string = C.white) => (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontFamily: F.display, fontSize: 16, color }}>{val}</div>
      <div style={{ fontFamily: F.mono, fontSize: 8, color: C.goldDim }}>{label}</div>
    </div>
  )

  const cols = ['TIME', 'SYMBOL', 'DIR', 'ENTRY', 'TP', 'SL', 'R:R', 'ACC', 'OUTCOME', 'P/L%']
  return (
    <ScreenFrame title="SIGNALS" sub={<DataSourceBadge />}
      right={<div style={{ display: 'flex', gap: 6 }}>{FILTERS.map((f) => <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>{f}</Pill>)}</div>}>
      <Panel style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-around', paddingBottom: 12, borderBottom: `1px solid ${C.goldBorder}`, marginBottom: 8 }}>
          {stat('SIGNALS', String(history.length))}
          {stat('WIN RATE', `${wr}%`, C.green)}
          {stat('AVG R:R', avgRR, C.goldBright)}
          {stat('TOTAL P/L', `${totalP}%`, Number(totalP) >= 0 ? C.green : C.red)}
          {stat('BEST', `+${best}%`, C.green)}
          {stat('WORST', `${worst}%`, C.red)}
        </div>
        <div style={{ overflow: 'auto', flex: 1 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: F.mono, fontSize: 10 }}>
            <thead>
              <tr>{cols.map((c) => <th key={c} style={{ position: 'sticky', top: 0, background: C.glass, textAlign: 'left', padding: '6px 8px', color: C.goldDim, fontWeight: 400, borderBottom: `1px solid ${C.goldBorder}` }}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={cols.length} style={{ ...td, textAlign: 'center', color: C.goldDim, padding: '28px 8px' }}>
                    No signals yet, Boss. They land here the moment the daemon confirms one — set
                    <span style={{ color: C.gold }}> MONGODB_URI</span> to persist history across sessions.
                  </td>
                </tr>
              )}
              {rows.map((r) => {
                const active = r.status === 'MONITORING'
                const border = r.status === 'TP HIT' ? C.green : r.status === 'SL HIT' ? C.red : C.goldBright
                return (
                  <tr key={r.id + r.timestamp} style={{
                    borderLeft: `3px solid ${border}`,
                    animation: active ? 'pulseBorder 1.6s infinite' : undefined,
                  }}>
                    <td style={td}>{new Date(r.timestamp).toLocaleString().slice(0, 17)}</td>
                    <td style={{ ...td, color: C.gold }}>{r.symbol}</td>
                    <td style={{ ...td, color: r.direction === 'BUY' ? C.green : C.red }}>{r.direction}</td>
                    <td style={td}>{r.entry}</td>
                    <td style={{ ...td, color: C.green }}>{r.tp}</td>
                    <td style={{ ...td, color: C.red }}>{r.sl}</td>
                    <td style={td}>{r.rr}</td>
                    <td style={td}>{r.accuracy}%</td>
                    <td style={{ ...td, color: r.status === 'TP HIT' ? C.green : r.status === 'SL HIT' ? C.red : C.amber }}>{r.status}</td>
                    <td style={{ ...td, color: r.pnlPct >= 0 ? C.green : C.red }}>{r.pnlPct > 0 ? '+' : ''}{r.pnlPct}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </ScreenFrame>
  )
}
const td: React.CSSProperties = { padding: '5px 8px', color: '#fff', borderBottom: '1px solid #1a2030' }
