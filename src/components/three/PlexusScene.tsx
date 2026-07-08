import { useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars, Billboard, Text } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { SUN, ROW_NODES, type RowNode } from '../../solar'
import { PlexusSphere } from './PlexusSphere'

// Layout: Sun fixed dead-centre (slightly up), 10 plexus profile-nodes in a
// perfectly even horizontal row below it. No orbits, no rings, no panels.
const SUN_Y = 1.1
const ROW_Y = -3.0
const ROW_SPAN = 12.6           // total width the 10 nodes span
const NODE_R = 0.52

function rowX(i: number, n: number) {
  return -ROW_SPAN / 2 + (ROW_SPAN * i) / (n - 1)
}

// ── the central Sun as a large plexus sphere ─────────────────────────────────
function Sun() {
  return (
    <group position={[0, SUN_Y, 0]}>
      <PlexusSphere
        radius={2.5}
        count={520}
        color={SUN.mid}
        hot={SUN.hot}
        linkDist={0.34}
        maxLines={900}
        pointSize={0.11}
        isSun
        spin={0.08}
      />
    </group>
  )
}

// ── one profile-node in the row ──────────────────────────────────────────────
function ProfileNode({ node, i, n }: { node: RowNode; i: number; n: number }) {
  const grp = useRef<THREE.Group>(null!)
  const [hover, setHover] = useState(false)
  const activeAgent = useStore((s) => s.activeAgent)
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  const isActive = activeAgent === node.id
  const x = rowX(i, n)

  useFrame((state, dt) => {
    if (!grp.current) return
    const t = state.clock.elapsedTime
    // gentle bob; lift + enlarge when active or hovered
    const lift = (isActive ? 0.5 : 0) + (hover ? 0.16 : 0)
    grp.current.position.y = ROW_Y + Math.sin(t * 0.9 + i) * 0.06 + lift
    const target = NODE_R * (1 + (isActive ? 0.5 : 0) + (hover ? 0.12 : 0))
    const cur = grp.current.scale.x
    grp.current.scale.setScalar(cur + (target - cur) * Math.min(1, dt * 6))
  })

  return (
    <group
      ref={grp}
      position={[x, ROW_Y, 0]}
      scale={NODE_R}
      onClick={(e) => { e.stopPropagation(); setActiveAgent(isActive ? null : node.id) }}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto' }}
    >
      {/* the node itself is a mini plexus sphere in the profile's colour */}
      <PlexusSphere
        radius={1}
        count={120}
        color={node.color}
        hot={node.hot}
        linkDist={0.55}
        maxLines={130}
        pointSize={0.13}
        agentId={node.id}
        spin={0.22}
      />
      {/* label below the node (constant world size via billboard) */}
      <group position={[0, -1.5, 0]}>
        <Billboard>
          <Text fontSize={0.5} color={node.color} anchorX="center" anchorY="middle" letterSpacing={0.12} outlineWidth={0.01} outlineColor="#05070F">
            {node.short}
          </Text>
        </Billboard>
      </group>
    </group>
  )
}

function ProfileRow() {
  const n = ROW_NODES.length
  return (
    <group>
      {ROW_NODES.map((node, i) => (
        <ProfileNode key={node.id} node={node} i={i} n={n} />
      ))}
    </group>
  )
}

// gentle mouse-parallax
function CameraRig() {
  const target = new THREE.Vector3(0, SUN_Y * 0.4, 0)
  useFrame(({ camera, pointer }) => {
    camera.position.x += (pointer.x * 1.4 - camera.position.x) * 0.03
    camera.position.y += (0.6 + pointer.y * 0.9 - camera.position.y) * 0.03
    camera.lookAt(target)
  })
  return null
}

// enable anisotropic filtering globally for crisp sprites (spec: no pixelation)
function Quality() {
  const { gl } = useThree()
  gl.outputColorSpace = THREE.SRGBColorSpace
  return null
}

export function PlexusCanvas() {
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  return (
    <Canvas
      camera={{ position: [0, 0.6, 13], fov: 46 }}
      dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 2)]}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => setActiveAgent(null)}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#05070F']} />
      <ambientLight intensity={0.2} />
      <Stars radius={90} depth={60} count={2200} factor={3} saturation={0} fade speed={0.3} />
      <Quality />
      <CameraRig />
      <Sun />
      <ProfileRow />
      <EffectComposer multisampling={4}>
        <Bloom intensity={1.15} luminanceThreshold={0.12} luminanceSmoothing={0.9} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.9} />
      </EffectComposer>
    </Canvas>
  )
}
