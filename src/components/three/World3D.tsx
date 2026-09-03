import { Suspense, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Stars, Text } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import * as THREE from 'three'
import { C, F, NAV } from '../../theme'
import type { Screen } from '../../theme'
import { useStore } from '../../store/useStore'
import { GlassPanel } from './GlassPanel'
import { PlexusSphere } from './PlexusSphere'
import { SUN } from '../../solar'

// ── world layout ────────────────────────────────────────────────────────────
// Screens sit on a cylinder around the operator. Moving to a screen is a
// rotation, not a page load, so the operator keeps their spatial bearings —
// which is the actual reason to make this 3D rather than a stack of tabs.
const RADIUS = 9.2
const PANEL_W = 7.4
const PANEL_H = 4.5
// DOM pixels per world unit for the Html overlay. 150 keeps text crisp without
// pushing the rasterised layer past texture size limits.
const PX_PER_UNIT = 150

const step = (i: number) => (i / NAV.length) * Math.PI * 2

function panelPosition(i: number): [number, number, number] {
  const a = step(i)
  return [Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS]
}

/**
 * Camera rig. Rotates the operator to face the active screen and pushes in.
 * Damped lerp rather than a tween library: it survives rapid screen changes
 * without queueing or fighting itself.
 */
function Rig({ index, engaged }: { index: number; engaged: boolean }) {
  const { camera } = useThree()
  const target = useRef(new THREE.Vector3())
  const look = useRef(new THREE.Vector3())
  // Unwrapped angle so 9 → 0 turns the short way instead of spinning all the
  // way back around the ring.
  const angle = useRef(0)

  useFrame((state, delta) => {
    const want = step(index)
    let d = want - angle.current
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    angle.current += d * Math.min(1, delta * 3.2)

    const a = angle.current
    // Stand back to see the whole ring when disengaged (HOME); push in to read.
    const dist = engaged ? RADIUS - 5.6 : RADIUS - 2.2
    const height = engaged ? 0.15 : 1.5
    const drift = Math.sin(state.clock.elapsedTime * 0.25) * 0.06

    target.current.set(Math.sin(a) * dist, height + drift, -Math.cos(a) * dist)
    camera.position.lerp(target.current, Math.min(1, delta * 3))

    look.current.set(Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS)
    camera.lookAt(look.current)
  })
  return null
}

/** Slowly rotating reference grid — gives the ring a ground plane. */
function Floor() {
  const g = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (g.current) g.current.rotation.y += d * 0.012 })
  return (
    <group ref={g} position={[0, -3.1, 0]}>
      <gridHelper args={[46, 46, C.cyanDim, C.goldBorder]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[RADIUS - 0.05, RADIUS + 0.05, 128]} />
        <meshBasicMaterial color={C.gold} transparent opacity={0.28} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/**
 * One screen in the world. The React screen is mounted through drei's <Html
 * transform> so every existing panel, chart and handler keeps working exactly
 * as before — this is a new stage for the app, not a rewrite of it.
 *
 * Only the focused screen mounts its DOM. Ten live screens at once would mean
 * ten sets of subscriptions and charts all rendering off-camera.
 */
function ScreenPanel({
  index,
  screen,
  active,
  View,
  onSelect,
}: {
  index: number
  screen: Screen
  active: boolean
  View: () => JSX.Element
  onSelect: (s: Screen) => void
}) {
  const [hover, setHover] = useState(false)
  const pos = useMemo(() => panelPosition(index), [index])
  const rotY = useMemo(() => step(index), [index])
  const focus = active ? 1 : hover ? 0.5 : 0

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <GlassPanel
        width={PANEL_W}
        height={PANEL_H}
        focus={focus}
        bob={index * 1.7}
        color={active ? C.gold : C.cyan}
      >
        {/* Dormant face: label only. Cheap, and it reads as a closed panel. */}
        {!active && (
          <group
            onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto' }}
            onClick={(e) => { e.stopPropagation(); onSelect(screen) }}
          >
            {/* Invisible hit plane — the text alone is a frustrating target. */}
            <mesh>
              <planeGeometry args={[PANEL_W, PANEL_H]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <Text
              position={[0, 0.25, 0.02]}
              fontSize={0.46}
              color={hover ? C.goldBright : C.gold}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.18}
            >
              {screen}
            </Text>
            <Text
              position={[0, -0.42, 0.02]}
              fontSize={0.17}
              color={hover ? C.cyan : C.cyanDim}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.1}
            >
              {hover ? 'ENGAGE' : `SECTOR ${String(index + 1).padStart(2, '0')}`}
            </Text>
          </group>
        )}

        {/* Active face: the real, fully interactive screen. */}
        {active && (
          <Html
            transform
            position={[0, 0, 0.03]}
            style={{
              width: PANEL_W * PX_PER_UNIT,
              height: PANEL_H * PX_PER_UNIT,
              // Glassmorphism: translucent fill + blur + 1px light border.
              background: 'rgba(13, 21, 32, 0.62)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: `1px solid ${C.gold}44`,
              borderRadius: 14,
              overflow: 'hidden',
              boxShadow: `0 0 60px ${C.cyan}22, inset 0 0 40px #00000066`,
            }}
            // Keep pointer/wheel events inside the panel instead of letting
            // them fall through to the canvas and spin the camera.
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <div style={{ width: '100%', height: '100%', position: 'relative', color: C.white, fontFamily: F.mono }}>
              <View />
            </div>
          </Html>
        )}
      </GlassPanel>
    </group>
  )
}

/** The central JARVIS core the ring orbits around. */
function Core() {
  return (
    <PlexusSphere
      radius={2.0}
      count={260}
      color={SUN.mid}
      hot={SUN.hot}
      linkDist={0.42}
      maxLines={460}
      pointSize={0.12}
      isSun
      spin={0.1}
    />
  )
}

export function World3D({ screens }: { screens: Record<Screen, () => JSX.Element> }) {
  const screen = useStore((s) => s.screen)
  const setScreen = useStore((s) => s.setScreen)
  const index = Math.max(0, NAV.indexOf(screen))
  // HOME is the "stand back and see the whole ring" view.
  const engaged = screen !== 'HOME'

  const reduced = typeof window !== 'undefined'
    && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return (
    <Canvas
      camera={{ position: [0, 1.5, 0], fov: 60, near: 0.1, far: 120 }}
      dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 2)]}
      gl={{ antialias: true, alpha: false, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <color attach="background" args={[C.bg]} />
      {/* Exponential fog: atmosphere, and it culls the far side of the ring. */}
      <fogExp2 attach="fog" args={[C.bg, 0.038]} />

      <ambientLight intensity={0.35} />
      <pointLight position={[0, 4, 0]} intensity={18} color={C.gold} distance={30} />
      <pointLight position={[0, -3, 0]} intensity={8} color={C.cyan} distance={26} />

      <Suspense fallback={null}>
        <Stars radius={70} depth={40} count={1400} factor={3} saturation={0} fade speed={0.4} />
        <Core />
        <Floor />
        {NAV.map((s, i) => (
          <ScreenPanel
            key={s}
            index={i}
            screen={s}
            active={s === screen}
            View={screens[s]}
            onSelect={setScreen}
          />
        ))}
      </Suspense>

      {!reduced && <Rig index={index} engaged={engaged} />}

      <EffectComposer multisampling={2}>
        <Bloom intensity={0.72} luminanceThreshold={0.18} luminanceSmoothing={0.9} mipmapBlur />
        <ChromaticAberration
          offset={new THREE.Vector2(0.0004, 0.0004)}
          radialModulation={false}
          modulationOffset={0}
        />
        <Vignette eskil={false} offset={0.28} darkness={0.72} />
      </EffectComposer>
    </Canvas>
  )
}
