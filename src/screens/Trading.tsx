import { useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Row, Sep, Pill } from '../components/ui/Bits'
import { LiveSignal } from '../components/panels/LiveSignal'
import { NextEntry } from '../components/panels/NextEntry'
import { VibeResearch } from '../components/panels/VibeResearch'
import { TradingViewChart } from '../components/panels/TradingViewChart'
import { useStore } from '../store/useStore'
import { busSend } from '../sim/liveBus'
import { TRADE_SYMBOLS } from '../db/symbols'
import { C, F } from '../theme'

// Honest empty-state shown until the real profile publishes onto the bus.
function Empty({ children }: { children: React.ReactNode }) {
  return <div style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim, padding: '10px 2px', lineHeight: 1.5 }}>{children}</div>
}

const TF = ['MN', 'W', 'D', 'H4', 'H1', 'M15', 'M5']
export function Trading() {
  const symbol = useStore((s) => s.symbol)
  const price = useStore((s) => s.price)
  const setSymbol = useStore((s) => s.setSymbol)
  const ms = useStore((s) => s.marketStructure)
  const strat = useStore((s) => s.strategy)
  const pine = useStore((s) => s.pineScript)
  const emit = useStore((s) => s.emit)
  const [tf, setTf] = useState('H1')

  // Switching the instrument re-targets the live chart AND tells the backend to
  // re-scan (JARVIS-MARKET / TradingView MCP mirror) for the new symbol.
  const pickSymbol = (s: string) => {
    if (s === symbol) return
    setSymbol(s)
    busSend('jarvis.tv.symbol', { symbol: s })
    emit('agent', `JARVIS-MARKET · focus → ${s}`)
  }

  const applyPine = () => {
    if (!pine) return
    const sent = busSend('jarvis.tv.apply', { symbol, script: pine })
    emit('agent', sent ? `JARVIS-PINESCRIPT · apply → chart (${symbol})` : 'JARVIS-PINESCRIPT · live bus offline — start server/bus.mjs to apply')
  }
  const copyPine = () => { if (pine) void navigator.clipboard?.writeText(pine) }

  return (
    <ScreenFrame title="TRADING" sub={`${symbol} · ${price} · LIVE TRADINGVIEW`}
      right={
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select value={symbol} onChange={(e) => pickSymbol(e.target.value)}
            style={{ background: C.bgTerminal, border: `1px solid ${C.gold}66`, color: C.goldBright, borderRadius: 6, padding: '3px 8px', fontFamily: F.display, fontSize: 10, outline: 'none', cursor: 'pointer' }}>
            {TRADE_SYMBOLS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div style={{ display: 'flex', gap: 6 }}>{TF.map((t) => <Pill key={t} active={t === tf} onClick={() => setTf(t)}>{t}</Pill>)}</div>
        </div>
      }>
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 14, height: '100%' }}>
        <Panel title={`Live Chart · ${symbol} · ${tf}`} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0 }}><TradingViewChart symbol={symbol} timeframe={tf} /></div>
        </Panel>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
          <LiveSignal />
          <NextEntry />
          <VibeResearch />
          <Panel title="Market Structure" right={<span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>JARVIS-MARKET</span>}>
            {ms ? (
              <>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                  {TF.map((t) => (
                    <span key={t} style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>{t}</span>
                  ))}
                </div>
                <Row label="DAILY BIAS" value={ms.bias ?? '—'} valueColor={ms.bias === 'BULLISH' ? C.green : ms.bias === 'BEARISH' ? C.red : C.goldDim} />
                <Row label="ORDER BLOCK" value={ms.orderBlock ? `${ms.orderBlock[0]} – ${ms.orderBlock[1]}` : '—'} />
                <Row label="FVG" value={ms.fvg ? `${ms.fvg[0]} – ${ms.fvg[1]}` : '—'} />
                <Row label="LIQUIDITY POOL" value={ms.liquidity ?? '—'} valueColor={C.cyan} />
              </>
            ) : (
              <Empty>Awaiting JARVIS-MARKET structure scan — no report on the bus yet.</Empty>
            )}
          </Panel>

          <Panel title="Strategy Status">
            {strat ? (
              <>
                <Row label="STRATEGY" value={strat.version} />
                <Row label="ACCURACY" value={`${strat.accuracy}%`} valueColor={C.goldBright} />
                <Sep />
                {strat.checklist.map((c) => (
                  <div key={c.label} style={{ fontFamily: F.mono, fontSize: 10, color: c.ok ? C.green : C.red }}>{c.ok ? '✓' : '✗'} {c.label}</div>
                ))}
                <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                  {Array.from({ length: strat.consensusTotal }).map((_, i) => {
                    const on = i < strat.consensusPassed
                    return <span key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: on ? C.green : C.goldDim, boxShadow: on ? `0 0 6px ${C.green}` : 'none' }} />
                  })}
                </div>
              </>
            ) : (
              <Empty>No strategy built yet — the consensus pipeline publishes here on each run.</Empty>
            )}
          </Panel>

          <Panel title="PineScript" right={<div style={{ display: 'flex', gap: 6 }}><Pill onClick={copyPine}>COPY</Pill><Pill active onClick={applyPine}>APPLY TO CHART</Pill></div>}>
            {pine ? (
              <pre style={{ margin: 0, fontFamily: F.mono, fontSize: 9, color: C.gold, overflow: 'auto', height: '100%', lineHeight: 1.5 }}>{pine}</pre>
            ) : (
              <Empty>No script generated yet — JARVIS-PINESCRIPT emits Pine v5 on signal confirmation.</Empty>
            )}
          </Panel>
        </div>
      </div>
    </ScreenFrame>
  )
}
