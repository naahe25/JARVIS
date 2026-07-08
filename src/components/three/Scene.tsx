import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { PlexusSphere } from './PlexusSphere'
import { SUN } from '../../solar'

// The compact persistent plexus orb shown top-left on non-HOME screens — the same
// Holographic-Plexus core as HOME, miniaturised. Audio-reactive (it flares when
// JARVIS speaks) so the operator always sees the system is alive.
export function OrbCanvas({ mini = true }: { mini?: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 0, 6.6], fov: 45 }}
      dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 2)]}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ width: '100%', height: '100%' }}
    >
      <ambientLight intensity={0.2} />
      <PlexusSphere radius={2.2} count={mini ? 160 : 320} color={SUN.mid} hot={SUN.hot} linkDist={0.4} maxLines={mini ? 260 : 600} pointSize={0.13} isSun spin={0.14} />
      <EffectComposer multisampling={mini ? 2 : 4}>
        <Bloom intensity={mini ? 0.8 : 1.15} luminanceThreshold={0.12} luminanceSmoothing={0.9} mipmapBlur />
        <Vignette eskil={false} offset={0.3} darkness={0.7} />
      </EffectComposer>
    </Canvas>
  )
}
