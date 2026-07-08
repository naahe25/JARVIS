import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'

// ── soft round point sprite (shared) — glowing dots, not squares ──────────────
let _dot: THREE.Texture | null = null
function dotTexture() {
  if (_dot) return _dot
  const s = 64
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  const ctx = cv.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  const t = new THREE.CanvasTexture(cv)
  t.anisotropy = 8
  t.needsUpdate = true
  _dot = t
  return t
}

export interface PlexusProps {
  radius: number
  count: number
  color: string            // edge / line colour
  hot: string              // dense-core colour
  linkDist?: number        // 0..1 fraction of radius: connect points closer than this
  maxLines?: number
  pointSize?: number
  isSun?: boolean          // reacts to any speaking
  agentId?: string         // reacts strongly when this agent is active
  spin?: number            // rad/s
}

// A glowing particle-network sphere: a dense illuminated core of nodes with thin
// geometric links diffusing toward the edge. Nodes drift/rotate/pulse; the whole
// mesh is audio-reactive — it scales, ripples and flares glow when JARVIS talks or
// this node's agent is summoned.
export function PlexusSphere({
  radius, count, color, hot,
  linkDist = 0.42, maxLines = 520, pointSize = 0.09,
  isSun = false, agentId, spin = 0.12,
}: PlexusProps) {
  const grp = useRef<THREE.Group>(null!)
  const ptsMat = useRef<THREE.PointsMaterial>(null!)
  const lineMat = useRef<THREE.LineBasicMaterial>(null!)
  const react = useRef(0) // smoothed audio-reactivity 0..1

  const { pointsGeo, linesGeo } = useMemo(() => {
    const cHot = new THREE.Color(hot)
    const cEdge = new THREE.Color(color)
    const pos: number[] = []
    const col: number[] = []
    const verts: THREE.Vector3[] = []
    for (let i = 0; i < count; i++) {
      // random direction (uniform on sphere)
      const u = Math.random() * 2 - 1
      const th = Math.random() * Math.PI * 2
      const sq = Math.sqrt(1 - u * u)
      const dir = new THREE.Vector3(sq * Math.cos(th), sq * Math.sin(th), u)
      // bias toward the core: t small ⇒ dense bright centre
      const t = Math.pow(Math.random(), 1.7)
      const v = dir.multiplyScalar(radius * t)
      verts.push(v)
      pos.push(v.x, v.y, v.z)
      const c = cHot.clone().lerp(cEdge, t)
      col.push(c.r, c.g, c.b)
    }
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))

    // proximity links
    const thr = linkDist * radius
    const lp: number[] = []
    const lc: number[] = []
    let n = 0
    outer: for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        if (verts[i].distanceTo(verts[j]) < thr) {
          lp.push(verts[i].x, verts[i].y, verts[i].z, verts[j].x, verts[j].y, verts[j].z)
          const ci = cHot.clone().lerp(cEdge, (verts[i].length() + verts[j].length()) / (2 * radius))
          lc.push(ci.r, ci.g, ci.b, ci.r, ci.g, ci.b)
          if (++n >= maxLines) break outer
        }
      }
    }
    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3))
    lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3))
    return { pointsGeo: pg, linesGeo: lg }
  }, [radius, count, color, hot, linkDist, maxLines])

  const tex = dotTexture()

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const s = useStore.getState()

    // target reactivity: talking (Sun) or this agent summoned (planet)
    const talking = s.speaking
    const wf = s.waveform
    const level = talking && wf.length ? Math.min(1, (wf.reduce((a, b) => a + b, 0) / wf.length) * 1.6) : 0
    const active = isSun ? talking : s.activeAgent === agentId
    const target = (active ? 0.55 : 0) + level * (active ? 0.9 : isSun ? 0.35 : 0)
    react.current += (Math.min(1, target) - react.current) * Math.min(1, dt * 6)
    const r = react.current

    if (grp.current) {
      grp.current.rotation.y += dt * spin
      grp.current.rotation.x = Math.sin(t * 0.15) * 0.12
      // breathe + flare on audio
      const scale = 1 + Math.sin(t * 0.8) * 0.015 + r * 0.16
      grp.current.scale.setScalar(scale)
    }
    if (ptsMat.current) {
      ptsMat.current.size = pointSize * (1 + r * 0.9 + Math.sin(t * 2) * 0.03)
      ptsMat.current.opacity = 0.85 + r * 0.15
    }
    if (lineMat.current) lineMat.current.opacity = 0.16 + r * 0.5
  })

  return (
    <group ref={grp}>
      <points geometry={pointsGeo}>
        <pointsMaterial
          ref={ptsMat}
          map={tex}
          size={pointSize}
          vertexColors
          transparent
          opacity={0.9}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
      <lineSegments geometry={linesGeo}>
        <lineBasicMaterial
          ref={lineMat}
          vertexColors
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </lineSegments>
    </group>
  )
}
