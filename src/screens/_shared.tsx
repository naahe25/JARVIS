import type { ReactNode } from 'react'
import { C, F } from '../theme'
import { useStore } from '../store/useStore'

// Honest provenance badge (Directive 1.11): tells the operator whether the
// numbers on screen come from real MongoDB Atlas, the live bus, or the in-browser
// simulation — never lets a screen imply real data when it's simulated.
export function DataSourceBadge() {
  const src = useStore((s) => s.dataSource)
  const meta = src === 'db'
    ? { label: 'MongoDB Atlas · trade_signals', color: C.green }
    : src === 'live'
      ? { label: 'LIVE BUS · realtime', color: C.goldBright }
      : { label: 'SIMULATION · no live source connected', color: C.amber }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: F.mono, fontSize: 10, color: meta.color }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: meta.color, boxShadow: `0 0 6px ${meta.color}` }} />
      {meta.label}
    </span>
  )
}

// Common wrapper for the eight non-HOME full-screen views. Leaves room top-left
// for the persistent miniaturized orb rendered by the Shell.
export function ScreenFrame({ title, sub, right, children }: { title: string; sub?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '18px 20px 20px 96px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontFamily: F.display, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: C.goldBright, textShadow: `0 0 14px ${C.goldBright}55` }}>{title}</h1>
        {sub && <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>{sub}</span>}
        <div style={{ flex: 1 }} />
        {right}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    </div>
  )
}
