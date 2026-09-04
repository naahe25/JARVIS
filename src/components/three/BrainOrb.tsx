import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import * as THREE from 'three'
import { C } from '../../theme'

// The HOME hero: a glass sphere holding a glowing golden brain, wrapped by
// three thin halo rings at different tilts. Motion is slow and deliberate —
// this is the calm centre of the room, not an attention-grabbing animation.

/**
 * An anatomical-looking brain built from folded point layers. Procedural
 * rather than a GLTF: no asset to load or dispose, and it stays legible at the
 * ~280px the hero is actually rendered at.
 */
function BrainMesh() {
  const group = useRef<THREE.Group>(null)

  const positions = useMemo(() => {
    const pts: number[] = []
    const COUNT = 7000

    for (let i = 0; i < COUNT; i++) {
      // Even sphere distribution (golden-angle spiral), then deformed into a
      // brain-ish envelope and pushed into gyrus-like folds.
      const t = i / COUNT
      const phi = Math.acos(1 - 2 * t)
      const theta = Math.PI * (1 + Math.sqrt(5)) * i

      let x = Math.sin(phi) * Math.cos(theta)
      let y = Math.sin(phi) * Math.sin(theta)
      const z = Math.cos(phi)

      // Brain proportions: longer front-to-back, narrower across.
      x *= 1.12
      y *= 0.86

      // Folds — layered sine ridges are what read as cortex rather than sphere.
      const fold =
        0.055 * Math.sin(y * 9 + z * 7) +
        0.042 * Math.sin(x * 11 - y * 6) +
        0.03 * Math.sin(z * 14 + x * 5)
      const r = 1 + fold

      // Longitudinal fissure: push points away from the x≈0 midline.
      const gap = 0.09
      const side = x >= 0 ? 1 : -1
      const xg = x * r + side * gap * (1 - Math.min(1, Math.abs(x) * 2.4))

      // Flatten the underside so it sits like a brain, not a ball.
      const yg = (y * r) * (y < 0 ? 0.78 : 1)

      pts.push(xg, yg, z * 0.95 * r)
    }
    return new Float32Array(pts)
  }, [])

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [positions])

  useFrame((state, d) => {
    if (!group.current) return
    group.current.rotation.y += d * 0.09
    // Barely-there breathing so it reads as alive while still feeling calm.
    const s = 1 + Math.sin(state.clock.elapsedTime * 0.8) * 0.012
    group.current.scale.setScalar(s)
  })

  return (
    <group ref={group} scale={1.42}>
      <points geometry={geo}>
        <pointsMaterial
          size={0.021}
          color={C.gold}
          transparent
          opacity={1}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {/* Inner emissive core: the soft light that makes the shell glow. */}
      <mesh>
        <sphereGeometry args={[0.72, 24, 24]} />
        <meshBasicMaterial color={C.goldBright} transparent opacity={0.07} />
      </mesh>
    </group>
  )
}

/** One halo ring at a fixed tilt, rotating slowly on its own axis. */
function Halo({ tilt, radius, speed, color, opacity }: {
  tilt: [number, number, number]
  radius: number
  speed: number
  color: string
  opacity: number
}) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_, d) => { if (ref.current) ref.current.rotation.z += d * speed })
  return (
    <mesh ref={ref} rotation={tilt}>
      <ringGeometry args={[radius, radius + 0.012, 128]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} />
    </mesh>
  )
}

/** The glass shell the brain sits inside. */
function GlassShell() {
  return (
    <mesh>
      <sphereGeometry args={[1.62, 48, 48]} />
      <meshPhysicalMaterial
        color={C.glassOrb}
        transparent
        opacity={0.13}
        roughness={0.12}
        metalness={0}
        transmission={0.6}
        thickness={0.5}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function Scene() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <pointLight position={[2, 3, 3]} intensity={26} color={C.goldBright} distance={14} />
      <pointLight position={[-3, -2, -2]} intensity={10} color={C.cyan} distance={14} />
      <BrainMesh />
      <GlassShell />
      {/* Three rings, three tilts — deliberately different axes so they read
          as orbits rather than one thick band. */}
      <Halo tilt={[Math.PI / 2.1, 0.22, 0]} radius={1.74} speed={0.16} color={C.gold} opacity={0.55} />
      <Halo tilt={[Math.PI / 2.6, -0.7, 0.5]} radius={1.90} speed={-0.11} color={C.goldBright} opacity={0.35} />
      <Halo tilt={[Math.PI / 1.7, 0.9, -0.4]} radius={2.06} speed={0.07} color={C.cyan} opacity={0.24} />
      <EffectComposer multisampling={2}>
        <Bloom intensity={1.05} luminanceThreshold={0.12} luminanceSmoothing={0.9} mipmapBlur />
      </EffectComposer>
    </>
  )
}

export function BrainOrb({ size = 280 }: { size?: number }) {
  return (
    <div style={{ width: size, height: size, pointerEvents: 'none' }} aria-hidden>
      <Canvas
        camera={{ position: [0, 0, 4.9], fov: 45 }}
        dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 2)]}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
        style={{ width: '100%', height: '100%' }}
      >
        <Scene />
      </Canvas>
    </div>
  )
}
