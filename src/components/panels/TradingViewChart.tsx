import { useEffect, useRef } from 'react'
import { tvSymbol, TV_INTERVAL } from '../../db/symbols'
import { C } from '../../theme'

// ── Live TradingView chart (Task 1.10) ───────────────────────────────────────
// A real, interactive TradingView Advanced Chart embed — live candles, drawing
// tools, indicators, timeframe control — for the primary instrument (XAUUSD by
// default). Free, no API key, no login: TradingView's own widget script pulls
// the market data. This replaces the fake sine-wave canvas so Boss can actually
// analyse gold. The widget is re-created whenever the symbol or timeframe
// changes (the embed has no imperative re-config API).
//
// Zero-cost / local-first note: this is the ONE place JARVIS reaches the public
// internet for live prices — everything else stays on the machine.

declare global {
  interface Window { TradingView?: any }
}

const SCRIPT_SRC = 'https://s3.tradingview.com/tv.js'
let scriptPromise: Promise<void> | null = null

function loadTvScript(): Promise<void> {
  if (window.TradingView) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT_SRC
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { scriptPromise = null; reject(new Error('tv.js failed to load (offline?)')) }
    document.head.appendChild(s)
  })
  return scriptPromise
}

export function TradingViewChart({ symbol, timeframe }: { symbol: string; timeframe: string }) {
  const holderRef = useRef<HTMLDivElement>(null)
  const containerId = useRef(`tv_${Math.random().toString(36).slice(2)}`)
  const errRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let disposed = false
    const showErr = (msg: string) => { if (errRef.current) errRef.current.textContent = msg }

    loadTvScript().then(() => {
      if (disposed || !window.TradingView || !holderRef.current) return
      holderRef.current.innerHTML = `<div id="${containerId.current}" style="height:100%;width:100%"></div>`
      showErr('')
      // eslint-disable-next-line no-new
      new window.TradingView.widget({
        container_id: containerId.current,
        symbol: tvSymbol(symbol),
        interval: TV_INTERVAL[timeframe] ?? '60',
        autosize: true,
        timezone: 'Etc/UTC',
        theme: 'dark',
        style: '1',                 // candles
        locale: 'en',
        toolbar_bg: C.bgTerminal,
        enable_publishing: false,
        hide_side_toolbar: false,   // keep drawing tools — Boss analyses manually too
        allow_symbol_change: true,
        withdateranges: true,
        details: true,
        studies: ['STD;EMA', 'STD;RSI'],  // sensible defaults for FX/gold analysis
        overrides: {
          'paneProperties.background': C.bgTerminal,
          'paneProperties.backgroundType': 'solid',
        },
      })
    }).catch((e) => showErr(`Live chart unavailable — ${e.message}. Analysis panels still run on JARVIS data.`))

    return () => { disposed = true }
  }, [symbol, timeframe])

  return (
    <div style={{ position: 'relative', height: '100%', width: '100%' }}>
      <div ref={holderRef} style={{ height: '100%', width: '100%' }} />
      <div ref={errRef} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 20, fontFamily: 'monospace', fontSize: 11, color: C.goldDim, pointerEvents: 'none' }} />
    </div>
  )
}
