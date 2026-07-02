import { Canvas } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { Orb } from './Orb'

// Shared cinematic canvas. `mini` renders the compact persistent orb shown in
// the top-left on non-HOME screens; full renders the centrepiece.
export function OrbCanvas({ mini = false }: { mini?: boolean }) {
  return (
    <Canvas
      camera={{ position: [0, 0, mini ? 7.4 : 6.4], fov: 45 }}
      dpr={[1, mini ? 1.5 : 2]}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#080D1A']} />
      <ambientLight intensity={0.15} />
      <directionalLight position={[4, 6, 5]} intensity={0.5} color="#cfe" />
      <pointLight position={[-6, -3, -4]} intensity={0.4} color="#1b3a6b" />

      {!mini && <Stars radius={60} depth={40} count={1400} factor={3} saturation={0} fade speed={0.4} />}

      <Orb />

      <EffectComposer multisampling={mini ? 0 : 4}>
        <Bloom
          intensity={mini ? 0.7 : 1.25}
          luminanceThreshold={0.15}
          luminanceSmoothing={0.9}
          mipmapBlur
        />
        <ChromaticAberration
          blendFunction={BlendFunction.NORMAL}
          offset={new THREE.Vector2(0.0006, 0.0006)}
          radialModulation={false}
          modulationOffset={0}
        />
        <Vignette eskil={false} offset={0.25} darkness={0.85} />
      </EffectComposer>
    </Canvas>
  )
}
