import { motion } from 'framer-motion'
import type { CSSProperties, ReactNode } from 'react'
import { C, F } from '../../theme'

interface Props {
  title?: string
  right?: ReactNode
  children: ReactNode
  style?: CSSProperties
  accent?: boolean // bright-gold border (LIVE SIGNAL importance)
  glow?: string // custom animation e.g. flash
  labelSize?: number
  coord?: string // small cyan coordinate marker
}

// Frosted dark-glass panel — the canonical container for every HUD element.
export function Panel({ title, right, children, style, accent, glow, labelSize = 11, coord }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{
        position: 'relative',
        borderRadius: 8,
        background: 'linear-gradient(180deg, rgba(13,21,32,0.82), rgba(8,12,22,0.86))',
        backdropFilter: 'blur(9px)',
        WebkitBackdropFilter: 'blur(9px)',
        boxShadow: accent
          ? `inset 0 0 0 1px ${C.goldBright}, 0 0 22px ${C.goldBright}22`
          : `inset 0 0 0 1px ${C.goldBorder}`,
        padding: 12,
        overflow: 'hidden',
        animation: glow,
        ...style,
      }}
    >
      {coord && (
        <span style={{ position: 'absolute', top: -14, left: 2, fontFamily: F.mono, fontSize: 8, color: C.cyanDim }}>
          {coord}
        </span>
      )}
      {(title || right) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          {title && (
            <div style={{
              fontFamily: F.display, fontWeight: 700, fontSize: labelSize,
              letterSpacing: 1.2, color: accent ? C.goldBright : C.gold, textTransform: 'uppercase',
            }}>
              {title}
            </div>
          )}
          {right}
        </div>
      )}
      {children}
    </motion.div>
  )
}
