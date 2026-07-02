import { Panel } from '../ui/Panel'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

const COLS: { header: string; cells: { label: string; key?: string }[] }[] = [
  { header: 'MARKET DATA', cells: [{ label: 'TRADINGVIEW MCP', key: 'market:TRADINGVIEW MCP' }, { label: 'PRICE FEED' }] },
  { header: 'STRATEGY BUILD', cells: [{ label: 'ENTRY CONDITIONS', key: 'strategy:ENTRY CONDITIONS' }, { label: 'MTF FILTER' }] },
  { header: 'VALIDATION', cells: [{ label: 'BACKTEST ENGINE', key: 'validation:BACKTEST ENGINE' }, { label: 'MONTE CARLO' }] },
  { header: 'SIGNAL OUTPUT', cells: [{ label: 'ENTRY PRICE', key: 'signal:ENTRY PRICE' }, { label: 'PC EXEC', key: 'control:PC EXEC' }] },
  { header: 'BRAIN STATE', cells: [{ label: 'STDP LEARNING', key: 'brain:STDP LEARNING' }, { label: 'R-STDP' }] },
  { header: 'SYSTEM', cells: [{ label: 'NATS SYNC' }, { label: 'CHATTERBOX' }] },
]

export function WorkerLanes() {
  const lanes = useStore((s) => s.lanes)
  return (
    <Panel title="Worker Lanes" coord="Y−180" style={{ width: '100%', height: 108 }}
      right={<span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>≣ 6 LANES</span>}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 0, height: 62 }}>
        {COLS.map((col, i) => (
          <div key={i} style={{ borderRight: i < 5 ? `1px solid ${C.goldBorder}55` : 'none', padding: '0 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontFamily: F.display, fontSize: 8, color: C.gold, letterSpacing: 0.5 }}>{col.header}</div>
            {col.cells.map((cell, j) => {
              const on = cell.key ? lanes[cell.key] : false
              return (
                <div key={j} style={{
                  fontFamily: F.mono, fontSize: 8.5, padding: '2px 5px', borderRadius: 3,
                  background: on ? C.gold + '33' : 'transparent',
                  color: on ? C.goldBright : C.goldDim,
                  boxShadow: on ? `inset 0 0 0 1px ${C.gold}55` : 'none',
                }}>
                  {cell.label}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </Panel>
  )
}
