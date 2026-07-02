import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshTransmissionMaterial, Text } from '@react-three/drei'
import * as THREE from 'three'
import { Brain } from './Brain'
import { useStore } from '../../store/useStore'
import { C, F } from '../../theme'

function Halo({ tilt, speed, radius }: { tilt: number; speed: number; radius: number }) {
  const ref = useRef<THREE.Mesh>(null!)
  useFrame((_, dt) => {
    if (!ref.current) return
    const mult = useStore.getState().mood === 'voice' || useStore.getState().speaking ? 3 : 1
    ref.current.rotation.z += dt * speed * mult
  })
  return (
    <mesh ref={ref} rotation={[THREE.MathUtils.degToRad(tilt), 0, 0]}>
      <torusGeometry args={[radius, 0.012, 16, 160]} />
      <meshBasicMaterial color={C.goldBright} transparent opacity={0.6} toneMapped={false} />
    </mesh>
  )
}

export function Orb() {
  const ring = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    // halts stop the rings
    if (ring.current && !useStore.getState().halted) ring.current.rotation.y += dt * 0.06
  })
  return (
    <group>
      {/* glass shell — does not rotate */}
      <mesh>
        <sphereGeometry args={[2.05, 64, 64]} />
        <MeshTransmissionMaterial
          transmission={1}
          thickness={0.6}
          roughness={0.05}
          ior={1.2}
          chromaticAberration={0.04}
          color={C.glassOrb}
          transparent
          opacity={0.4}
          distortion={0.1}
          distortionScale={0.2}
          temporalDistortion={0.1}
          backside
        />
      </mesh>

      {/* inner golden brain */}
      <group scale={1.05}>
        <Brain />
      </group>

      {/* J.A.R.V.I.S. / CORE labels at the equator */}
      <Text position={[0, 0.15, 2.12]} fontSize={0.34} color={C.goldBright} font={undefined}
        anchorX="center" anchorY="middle" letterSpacing={0.14} outlineWidth={0}>
        J.A.R.V.I.S.
      </Text>
      <Text position={[0, -0.28, 2.12]} fontSize={0.16} color={C.gold}
        anchorX="center" anchorY="middle" letterSpacing={0.3}>
        CORE
      </Text>

      {/* three concentric torus halos */}
      <group ref={ring}>
        <Halo tilt={0} speed={0.2} radius={2.5} />
        <Halo tilt={45} speed={0.35} radius={2.72} />
        <Halo tilt={90} speed={0.5} radius={2.94} />
      </group>
    </group>
  )
}
