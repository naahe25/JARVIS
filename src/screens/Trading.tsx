import { useEffect, useRef } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { Row, Sep, Pill } from '../components/ui/Bits'
import { LiveSignal } from '../components/panels/LiveSignal'
import { NextEntry } from '../components/panels/NextEntry'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

// Fake candlestick chart on a canvas so the TRADING view is alive without the
// real TradingView MCP mirror connected.
function ChartCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  const price = useStore((s) => s.price)
  const dataRef = useRef<number[]>(Array.from({ length: 90 }, (_, i) => 2400 + Math.sin(i / 6) * 24 + Math.random() * 8))
  useEffect(() => {
    dataRef.current.push(price); if (dataRef.current.length > 120) dataRef.current.shift()
    const cv = ref.current; if (!cv) return
    const ctx = cv.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    const w = cv.clientWidth, h = cv.clientHeight
    cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    // grid
    ctx.strokeStyle = C.goldBorder + '55'; ctx.lineWidth = 1
    for (let i = 0; i <= 8; i++) { const y = (i / 8) * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke() }
    for (let i = 0; i <= 12; i++) { const x = (i / 12) * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke() }
    const d = dataRef.current
    const max = Math.max(...d), min = Math.min(...d), span = max - min || 1
    // candles
    const cw = w / d.length
    d.forEach((v, i) => {
      const prev = d[i - 1] ?? v
      const up = v >= prev
      const y1 = h - ((prev - min) / span) * (h - 20) - 10
      const y2 = h - ((v - min) / span) * (h - 20) - 10
      ctx.strokeStyle = up ? C.green : C.red
      ctx.fillStyle = (up ? C.green : C.red) + '55'
      ctx.beginPath(); ctx.moveTo(i * cw + cw / 2, Math.min(y1, y2) - 4); ctx.lineTo(i * cw + cw / 2, Math.max(y1, y2) + 4); ctx.stroke()
      ctx.fillRect(i * cw + 1, Math.min(y1, y2), cw - 2, Math.abs(y2 - y1) || 1)
    })
    // last price line
    const ly = h - ((d[d.length - 1] - min) / span) * (h - 20) - 10
    ctx.strokeStyle = C.goldBright; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(w, ly); ctx.stroke(); ctx.setLineDash([])
  }, [price])
  return <canvas ref={ref} style={{ width: '100%', height: '100%' }} />
}

const TF = ['MN', 'W', 'D', 'H4', 'H1', 'M15', 'M5']
export function Trading() {
  const symbol = useStore((s) => s.symbol)
  const price = useStore((s) => s.price)
  return (
    <ScreenFrame title="TRADING" sub={`${symbol} · ${price} · MCP MIRROR`}
      right={<div style={{ display: 'flex', gap: 6 }}>{TF.map((t, i) => <Pill key={t} active={i > 1}>{t}</Pill>)}</div>}>
      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: 14, height: '100%' }}>
        <Panel title="Live Chart · TradingView MCP" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, minHeight: 0 }}><ChartCanvas /></div>
        </Panel>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
          <LiveSignal />
          <NextEntry />
          <Panel title="Market Structure">
            <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              {TF.map((t, i) => (
                <span key={t} style={{ fontFamily: F.mono, fontSize: 9, color: i % 3 === 0 ? C.green : i % 3 === 1 ? C.red : C.goldDim }}>
                  {t} {i % 3 === 0 ? '▲' : i % 3 === 1 ? '▼' : '→'}
                </span>
              ))}
            </div>
            <Row label="H4 ORDER BLOCK" value="2412.80 – 2416.20" />
            <Row label="FVG" value="2408.10 – 2410.55" />
            <Row label="LIQUIDITY POOL" value="2401.00" valueColor={C.cyan} />
            <Row label="DAILY BIAS" value="BULLISH" valueColor={C.green} />
          </Panel>

          <Panel title="Strategy Status">
            <Row label="STRATEGY" value="v3.4 · ICT-CONFLUENCE" />
            <Row label="ACCURACY" value="86.4%" valueColor={C.goldBright} />
            <Sep />
            {['BOS confirmed', 'FVG tapped', 'HTF bias aligned', 'News window clear', 'RR ≥ 1.5'].map((c, i) => (
              <div key={c} style={{ fontFamily: F.mono, fontSize: 10, color: i < 4 ? C.green : C.red }}>{i < 4 ? '✓' : '✗'} {c}</div>
            ))}
            <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: i < 7 ? C.green : C.goldDim, boxShadow: i < 7 ? `0 0 6px ${C.green}` : 'none' }} />
              ))}
            </div>
          </Panel>

          <Panel title="PineScript" right={<div style={{ display: 'flex', gap: 6 }}><Pill>COPY</Pill><Pill active>APPLY TO CHART</Pill></div>}>
            <pre style={{ margin: 0, fontFamily: F.mono, fontSize: 9, color: C.gold, overflow: 'auto', height: '100%', lineHeight: 1.5 }}>
{`//@version=5
strategy("JARVIS ICT v3.4", overlay=true)
bias = ta.ema(close,50) > ta.ema(close,200)
fvg  = low > high[2]
long = bias and fvg and bos
if long
    strategy.entry("L", strategy.long)
    strategy.exit("X","L", limit=tp, stop=sl)
plotshape(long, style=shape.triangleup,
  color=color.lime, location=location.belowbar)`}
            </pre>
          </Panel>
        </div>
      </div>
    </ScreenFrame>
  )
}
