import type { CSSProperties, ReactNode } from 'react'
import { C, F } from '../../theme'

// Progress bar with a coloured fill (neuromodulators, confidence, etc.)
export function Bar({ value, color = C.gold, height = 6 }: { value: number; color?: string; height?: number }) {
  return (
    <div style={{ width: '100%', height, background: '#0a0f18', borderRadius: 3, overflow: 'hidden', boxShadow: `inset 0 0 0 1px ${C.goldBorder}` }}>
      <div style={{
        width: `${Math.max(0, Math.min(100, value * 100))}%`, height: '100%',
        background: `linear-gradient(90deg, ${color}66, ${color})`,
        boxShadow: `0 0 8px ${color}88`, transition: 'width .25s ease',
      }} />
    </div>
  )
}

// Pill tag (CONTEXT FABRIC / filters)
export function Pill({ children, active, color = C.gold, onClick }: { children: ReactNode; active?: boolean; color?: string; onClick?: () => void }) {
  return (
    <span
      onClick={onClick}
      style={{
        fontFamily: F.mono, fontSize: 9, padding: '3px 8px', borderRadius: 5,
        background: active ? color + '22' : C.pill,
        color: active ? C.goldBright : C.goldDim,
        boxShadow: `inset 0 0 0 1px ${active ? color : C.goldBorder}`,
        whiteSpace: 'nowrap', cursor: onClick ? 'pointer' : 'default',
      }}
    >
      {children}
    </span>
  )
}

// Labelled data row: muted-gold label left, bright value right
export function Row({ label, value, valueColor = C.white, mono = true }: { label: string; value: ReactNode; valueColor?: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0' }}>
      <span style={{ fontFamily: F.mono, fontSize: 10, color: C.goldDim }}>{label}</span>
      <span style={{ fontFamily: mono ? F.mono : F.display, fontSize: 11, color: valueColor }}>{value}</span>
    </div>
  )
}

export function Sep({ style }: { style?: CSSProperties }) {
  return <div style={{ height: 1, background: C.goldBorder, margin: '8px 0', ...style }} />
}
