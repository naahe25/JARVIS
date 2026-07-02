import type { ReactNode } from 'react'
import { C, F } from '../theme'

// Common wrapper for the eight non-HOME full-screen views. Leaves room top-left
// for the persistent miniaturized orb rendered by the Shell.
export function ScreenFrame({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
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
