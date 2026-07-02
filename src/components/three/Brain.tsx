import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { C } from '../../theme'

// Procedural photoreal-ish golden brain: a high-detail icosphere whose vertices
// are displaced by layered trig noise to fake sulci/gyri, wrapped in an emissive
// gold physical material. No external GLTF asset required.
function makeBrainGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 24)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const noise = (x: number, y: number, z: number) => {
    // sum of sinusoids → convincing brain-fold ridges
    let n = 0
    n += Math.sin(x * 6.0 + Math.cos(y * 5.0)) * 0.5
    n += Math.sin(y * 7.0 + Math.cos(z * 6.0)) * 0.35
    n += Math.sin(z * 8.0 + Math.cos(x * 7.0)) * 0.28
    n += Math.sin((x + y + z) * 11.0) * 0.14
    return n
  }
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const nx = v.x, ny = v.y, nz = v.z
    // longitudinal fissure — flatten a valley down the center to read as two hemispheres
    const fissure = Math.exp(-(nx * nx) * 26) * -0.16
    const d = 1 + noise(nx, ny, nz) * 0.09 + fissure
    // slightly elongate front-to-back like a real brain
    v.multiplyScalar(d)
    v.z *= 1.15
    v.y *= 0.92
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

export function Brain() {
  const geo = useMemo(makeBrainGeometry, [])
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const grp = useRef<THREE.Group>(null!)
  const light = useRef<THREE.PointLight>(null!)

  useFrame((_, dt) => {
    if (grp.current) grp.current.rotation.y += dt * 0.05 // 0.05 rad/s per spec
    const s = useStore.getState()
    const nm = s.neuromods
    const drive = (nm.dopamine + nm.acetylcholine) / 2
    // emissive intensity modulated by neuromodulators; surges on voice/signal
    let target = 1.5 + drive * 1.1
    if (s.mood === 'voice' || s.speaking) target = 3.0
    if (s.mood === 'signal') target = 3.4
    let color: string = C.gold
    if (s.mood === 'signal') color = C.green
    if (s.mood === 'warn') color = C.amber
    if (s.mood === 'halt') { color = C.halt; target = 0.35 }
    if (mat.current) {
      mat.current.emissiveIntensity += (target - mat.current.emissiveIntensity) * Math.min(1, dt * 4)
      const c = new THREE.Color(color)
      mat.current.emissive.lerp(c, Math.min(1, dt * 5))
      mat.current.color.lerp(c, Math.min(1, dt * 5))
    }
    if (light.current) light.current.intensity = 1.2 + drive * 1.6
  })

  return (
    <group ref={grp}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial
          ref={mat}
          color={C.gold}
          emissive={C.gold}
          emissiveIntensity={1.5}
          roughness={0.25}
          metalness={0.6}
        />
      </mesh>
      <pointLight ref={light} color={C.gold} intensity={1.6} distance={9} decay={2} />
    </group>
  )
}
