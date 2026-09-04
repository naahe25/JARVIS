import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars, Text } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { AnimatePresence, motion } from 'framer-motion'
import * as THREE from 'three'
import { C, F, NAV } from '../../theme'
import type { Screen } from '../../theme'
import { useStore } from '../../store/useStore'
import { GlassPanel } from './GlassPanel'
import { PlexusSphere } from './PlexusSphere'
import { SUN } from '../../solar'

// ── architecture ────────────────────────────────────────────────────────────
// A real WebGL world renders *behind* the interface: the JARVIS core, a star
// field, a ground grid, and a ring of holographic panels — one per screen —
// that the camera physically turns to as you navigate.
//
// The active screen itself is a DOM layer above the canvas, given depth with
// CSS 3D. That split is deliberate: drei's <Html transform> rasterises DOM
// into the scene and mangles the layout of dense, scrolling, chart-heavy
// panels (it blew a panel to 125,000px wide here). Keeping the screens as
// ordinary DOM means every chart, input and scroll region behaves natively,
// while the depth cues still come from a genuine 3D scene.

const RADIUS = 9.2
const PANEL_W = 7.4
const PANEL_H = 4.5

const step = (i: number) => (i / NAV.length) * Math.PI * 2

/**
 * Camera rig. Turns the operator to face the active screen's panel.
 * Damped lerp rather than a tween: it survives rapid screen changes without
 * queueing or fighting itself.
 */
function Rig({ index }: { index: number }) {
  const { camera } = useThree()
  const target = useRef(new THREE.Vector3())
  const look = useRef(new THREE.Vector3())
  // Unwrapped angle so 9 → 0 turns the short way round the ring.
  const angle = useRef(0)

  useFrame((state, delta) => {
    const want = step(index)
    let d = want - angle.current
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    angle.current += d * Math.min(1, delta * 2.6)

    const a = angle.current
    const t = state.clock.elapsedTime
    // Sit inside the ring, looking outward at the active panel. Slow drift so
    // the world reads as alive rather than paused.
    const dist = 3.1 + Math.sin(t * 0.2) * 0.12
    target.current.set(Math.sin(a) * dist, 0.6 + Math.sin(t * 0.27) * 0.09, -Math.cos(a) * dist)
    camera.position.lerp(target.current, Math.min(1, delta * 2.4))

    look.current.set(Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS)
    camera.lookAt(look.current)
  })
  return null
}

/** Slowly rotating ground grid — gives the ring a floor and a sense of scale. */
function Floor() {
  const g = useRef<THREE.Group>(null)
  useFrame((_, d) => { if (g.current) g.current.rotation.y += d * 0.012 })
  return (
    <group ref={g} position={[0, -3.1, 0]}>
      <gridHelper args={[48, 48, C.cyanDim, C.goldBorder]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[RADIUS - 0.06, RADIUS + 0.06, 128]} />
        <meshBasicMaterial color={C.gold} transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

/**
 * The holographic body of one screen, out in the world. The active one is a
 * lit frame behind the DOM panel; the others are dormant markers you can see
 * in your peripheral vision as the camera turns.
 */
function RingPanel({ index, screen, active }: { index: number; screen: Screen; active: boolean }) {
  const pos = useMemo(() => {
    const a = step(index)
    return [Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS] as [number, number, number]
  }, [index])

  return (
    <group position={pos} rotation={[0, step(index), 0]}>
      <GlassPanel
        width={PANEL_W}
        height={PANEL_H}
        focus={active ? 1 : 0}
        bob={index * 1.7}
        color={active ? C.gold : C.cyan}
      >
        {!active && (
          <>
            <Text
              position={[0, 0.2, 0.02]}
              fontSize={0.42}
              color={C.gold}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.18}
              fillOpacity={0.5}
            >
              {screen}
            </Text>
            <Text
              position={[0, -0.4, 0.02]}
              fontSize={0.15}
              color={C.cyanDim}
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.1}
            >
              {`SECTOR ${String(index + 1).padStart(2, '0')}`}
            </Text>
          </>
        )}
      </GlassPanel>
    </group>
  )
}

/** The JARVIS core the ring orbits. */
function Core() {
  return (
    <PlexusSphere
      radius={1.5}
      count={220}
      color={SUN.mid}
      hot={SUN.hot}
      linkDist={0.44}
      maxLines={380}
      pointSize={0.11}
      isSun
      spin={0.1}
    />
  )
}

/** The live 3D environment. Pure background — never intercepts pointer events. */
export function WorldCanvas() {
  const screen = useStore((s) => s.screen)
  const index = Math.max(0, NAV.indexOf(screen))

  return (
    <Canvas
      camera={{ position: [0, 0.6, 3.1], fov: 60, near: 0.1, far: 120 }}
      dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 2)]}
      gl={{ antialias: true, alpha: false, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      <color attach="background" args={[C.bg]} />
      {/* Exponential fog: atmosphere, and it culls the far side of the ring. */}
      <fogExp2 attach="fog" args={[C.bg, 0.05]} />

      <ambientLight intensity={0.4} />
      <pointLight position={[0, 4, 0]} intensity={20} color={C.gold} distance={32} />
      <pointLight position={[0, -3, 0]} intensity={9} color={C.cyan} distance={28} />

      <Suspense fallback={null}>
        <Stars radius={70} depth={40} count={1500} factor={3} saturation={0} fade speed={0.4} />
        <Core />
        <Floor />
        {NAV.map((s, i) => (
          <RingPanel key={s} index={i} screen={s} active={s === screen} />
        ))}
      </Suspense>

      <Rig index={index} />

      <EffectComposer multisampling={2}>
        <Bloom intensity={0.85} luminanceThreshold={0.15} luminanceSmoothing={0.9} mipmapBlur />
        <ChromaticAberration
          offset={new THREE.Vector2(0.0005, 0.0005)}
          radialModulation={false}
          modulationOffset={0}
        />
        <Vignette eskil={false} offset={0.26} darkness={0.76} />
      </EffectComposer>
    </Canvas>
  )
}

/**
 * The full 3D shell: living world behind, glass screen in front.
 * The screen enters with a CSS-3D swing matched to the camera's turn, so the
 * DOM layer and the WebGL layer read as one continuous move.
 */
export function World3D({ screens }: { screens: Record<Screen, () => JSX.Element> }) {
  const screen = useStore((s) => s.screen)
  const View = screens[screen]

  const reduced = typeof window !== 'undefined'
    && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <WorldCanvas />

      {/* Screen layer. perspective on the parent is what makes the swing read
          as rotation in depth rather than a flat skew. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          perspective: 1800,
          perspectiveOrigin: '50% 50%',
          padding: '18px 20px 20px',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.section
            key={screen}
            initial={reduced ? { opacity: 0 } : { opacity: 0, rotateY: 22, z: -280, x: 90 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, rotateY: 0, z: 0, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, rotateY: -18, z: -220, x: -70 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 0.9 }}
            style={{
              position: 'absolute',
              inset: '18px 20px 20px',
              transformStyle: 'preserve-3d',
              pointerEvents: 'auto',
              // Glassmorphism: translucent fill, real blur, 1px light border.
              background: 'linear-gradient(160deg, rgba(13,21,32,0.80) 0%, rgba(8,13,26,0.68) 100%)',
              backdropFilter: 'blur(18px) saturate(140%)',
              WebkitBackdropFilter: 'blur(18px) saturate(140%)',
              border: `1px solid ${C.gold}38`,
              borderRadius: 16,
              boxShadow: `0 24px 70px -20px #000A, 0 0 90px -30px ${C.cyan}66, inset 0 1px 0 ${C.white}12`,
              overflow: 'hidden',
              fontFamily: F.mono,
            }}
          >
            {/* Top hairline: the sheen that sells a pane of glass. */}
            <div
              aria-hidden
              style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 1,
                background: `linear-gradient(90deg, transparent, ${C.gold}88, transparent)`,
              }}
            />
            <div style={{ position: 'absolute', inset: 0, overflow: 'auto' }}>
              <View />
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
    </div>
  )
}
