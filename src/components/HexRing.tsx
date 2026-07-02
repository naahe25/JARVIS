import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { PROFILES, C, F } from '../theme'
import { useStore } from '../store/useStore'

// Ten hexagonal profile-node cards in a radial circle around the orb, joined to
// JARVIS-CORE by a gold spiderweb. Rendered as a crisp DOM/SVG overlay above the
// 3D canvas so the labels and status dots stay pixel-sharp.
export function HexRing() {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1200, h: 800 })

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const cx = size.w * 0.5
  const cy = size.h * 0.42
  const radius = Math.min(size.w, size.h) * 0.42

  const pts = PROFILES.map((p) => {
    const rad = ((p.angle - 90) * Math.PI) / 180
    return { p, x: cx + Math.cos(rad) * radius, y: cy + Math.sin(rad) * radius }
  })
  const core = pts[0]

  return (
    <div ref={box} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* gold spiderweb from CORE to the nine sub-agents */}
      <svg width={size.w} height={size.h} style={{ position: 'absolute', inset: 0 }}>
        {pts.slice(1).map(({ x, y }, i) => (
          <line key={i} x1={core.x} y1={core.y} x2={x} y2={y}
            stroke={C.gold} strokeWidth={1} strokeOpacity={0.4} />
        ))}
      </svg>

      {pts.map(({ p, x, y }, i) => (
        <HexCard key={p.id} p={p} x={x} y={y} idx={i} />
      ))}
    </div>
  )
}

function HexCard({ p, x, y, idx }: { p: (typeof PROFILES)[number]; x: number; y: number; idx: number }) {
  const step = useStore((s) => s.step)
  const w = p.primary ? 116 : 84
  const h = p.primary ? 100 : 90
  // deterministic-ish "activity" flicker per node
  const active = Math.sin(step * 0.01 + idx * 1.7) > -0.3
  const hex = 'polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0% 50%)'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.15 + idx * 0.04, type: 'spring', stiffness: 140, damping: 16 }}
      style={{
        position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h,
        clipPath: hex,
        background: `linear-gradient(180deg, ${C.glass}f2, #0a0f18f2)`,
        border: 'none',
        boxShadow: p.primary
          ? `inset 0 0 0 1.5px ${C.goldBright}, 0 0 24px ${C.goldBright}44`
          : `inset 0 0 0 1px ${C.goldBorder}`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 4,
      }}
    >
      <div style={{
        fontFamily: F.display, fontWeight: 700, fontSize: p.primary ? 10 : 8.5,
        color: p.primary ? C.goldBright : C.gold, textAlign: 'center', lineHeight: 1.1,
        padding: '0 6px', letterSpacing: 0.3,
      }}>
        {p.name}
      </div>
      <div style={{ display: 'flex', gap: 5 }}>
        <Dot color={C.green} />
        <Dot color={active ? C.green : C.goldDim} />
        <Dot color={C.red} x />
      </div>
      <div style={{ fontFamily: F.mono, fontSize: 7, color: C.goldDim, textAlign: 'center', lineHeight: 1.25 }}>
        {p.lines[0]}<br />{p.lines[1]}
      </div>
    </motion.div>
  )
}

function Dot({ color, x }: { color: string; x?: boolean }) {
  return (
    <span style={{
      width: 8, height: 8, borderRadius: '50%', background: color + '22',
      border: `1px solid ${color}`, display: 'inline-flex', alignItems: 'center',
      justifyContent: 'center', fontSize: 6, color, lineHeight: 1,
    }}>
      {x ? '×' : '✓'}
    </span>
  )
}
