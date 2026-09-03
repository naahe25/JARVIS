import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { C } from '../../theme'

/**
 * A holographic glass slab used as the physical body of every screen in the 3D
 * world. Deliberately built from cheap primitives (one rounded plane + one line
 * loop + four corner ticks) rather than a GLTF: ten of these are on screen at
 * once, so per-panel cost has to stay near zero.
 */
export interface GlassPanelProps {
  width: number
  height: number
  /** 0 = dormant/far, 1 = the focused screen. Drives glow, not geometry. */
  focus?: number
  color?: string
  /** Phase offset for the idle bob so panels never move in lockstep. */
  bob?: number
  children?: React.ReactNode
}

// A rounded rectangle — sharp corners read as "browser window"; the slight
// radius plus corner ticks is what makes it read as a HUD element.
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

export function GlassPanel({
  width,
  height,
  focus = 0,
  color = C.cyan,
  bob = 0,
  children,
}: GlassPanelProps) {
  const group = useRef<THREE.Group>(null)
  const fill = useRef<THREE.MeshBasicMaterial>(null)
  const edge = useRef<THREE.LineBasicMaterial>(null)
  const tick = useRef<THREE.LineBasicMaterial>(null)

  const geo = useMemo(() => new THREE.ShapeGeometry(roundedRect(width, height, 0.14)), [width, height])
  const outline = useMemo(() => {
    const pts = roundedRect(width, height, 0.14).getPoints(64)
    return new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)))
  }, [width, height])

  // Corner ticks — the detail that sells "targeting reticle" over "flat card".
  const ticks = useMemo(() => {
    const w = width / 2
    const h = height / 2
    const t = 0.22
    const seg: number[] = []
    const corner = (sx: number, sy: number) => {
      seg.push(sx * w, sy * (h - t), 0, sx * w, sy * h, 0)
      seg.push(sx * (w - t), sy * h, 0, sx * w, sy * h, 0)
    }
    corner(1, 1); corner(-1, 1); corner(1, -1); corner(-1, -1)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
    return g
  }, [width, height])

  // Dispose GPU geometry on unmount — three does not GC these automatically.
  useMemo(() => () => { geo.dispose(); outline.dispose(); ticks.dispose() }, [geo, outline, ticks])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (group.current && bob) {
      group.current.position.y = Math.sin(t * 0.6 + bob) * 0.045
    }
    // Focused panels glow, dormant ones recede. A per-frame material tweak is
    // far cheaper than swapping materials or re-mounting the panel.
    if (fill.current) fill.current.opacity = 0.06 + focus * 0.1
    if (edge.current) edge.current.opacity = 0.18 + focus * 0.62
    if (tick.current) tick.current.opacity = 0.25 + focus * 0.6
  })

  return (
    <group ref={group}>
      <mesh geometry={geo} renderOrder={-1}>
        <meshBasicMaterial
          ref={fill}
          color={C.glass}
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineLoop geometry={outline}>
        <lineBasicMaterial ref={edge} color={color} transparent opacity={0.3} />
      </lineLoop>
      <lineSegments geometry={ticks}>
        <lineBasicMaterial ref={tick} color={C.gold} transparent opacity={0.25} />
      </lineSegments>
      {children}
    </group>
  )
}
