import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars, Billboard, Text, Sparkles } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import * as THREE from 'three'
import { useStore } from '../../store/useStore'
import { AGENTS, SUN, type AgentCfg } from '../../solar'

// smoothstep easing
const ease = (x: number) => x * x * (3 - 2 * x)

// Front-of-sun "stage" a summoned agent flies to. In world space (system does not
// rotate as a whole, so this stays reliably toward the camera).
const STAGE = new THREE.Vector3(0, 2.4, 6.2)

// ── soft radial sprite texture (shared) — round glows instead of square points ─
let _soft: THREE.Texture | null = null
function softTexture() {
  if (_soft) return _soft
  const s = 128
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  const ctx = cv.getContext('2d')!
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.65)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
  _soft = new THREE.CanvasTexture(cv)
  _soft.needsUpdate = true
  return _soft
}

// ── the sun: animated GLSL plasma surface + corona + light ───────────────────
const SUN_VERT = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNormal;
  void main() {
    vPos = position;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const SUN_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vPos;
  varying vec3 vNormal;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uEdge;

  float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x),
                   mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                   mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float fbm(vec3 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.0; a*=0.5; } return v; }

  void main(){
    vec3 p = vPos * 2.6;
    float t = uTime * 0.16;
    float n  = fbm(p + vec3(t, t*0.55, -t));
    float n2 = fbm(p*2.3 - vec3(t*1.4, -t*0.8, t));
    float plasma = n*0.65 + n2*0.35;
    vec3 col = mix(uEdge, uMid, smoothstep(0.18, 0.6, plasma));
    col = mix(col, uHot, smoothstep(0.55, 0.92, plasma));
    // fresnel rim = corona lip
    float fres = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0,0.0,1.0)), 0.0), 2.2);
    col += uHot * fres * 0.7;
    col *= uIntensity;
    gl_FragColor = vec4(col, 1.0);
  }
`

function Sun() {
  const matRef = useRef<THREE.ShaderMaterial>(null!)
  const grp = useRef<THREE.Group>(null!)
  const coronaA = useRef<THREE.Sprite>(null!)
  const coronaB = useRef<THREE.Sprite>(null!)
  const light = useRef<THREE.PointLight>(null!)
  const dimRef = useRef(1)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 1 },
      uHot: { value: new THREE.Color(SUN.hot) },
      uMid: { value: new THREE.Color(SUN.mid) },
      uEdge: { value: new THREE.Color(SUN.edge) },
    }),
    [],
  )
  const tex = softTexture()

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    // when CORE itself is the speaker the sun IS the focus — it brightens and
    // stays; it only recedes when one of the planets is summoned to the front.
    const a = useStore.getState().activeAgent
    const eclipsed = a != null && a !== 'core'
    const target = a === 'core' ? 1.18 : eclipsed ? 0.34 : 1
    dimRef.current += (target - dimRef.current) * Math.min(1, dt * 3)
    const d = dimRef.current
    uniforms.uTime.value = t
    uniforms.uIntensity.value = d
    if (grp.current) {
      grp.current.rotation.y += dt * 0.04
      const s = 0.72 + d * 0.28 // recede a touch when an agent takes the stage
      grp.current.scale.setScalar(s)
    }
    if (coronaA.current) {
      const pulse = 1 + Math.sin(t * 0.9) * 0.03
      coronaA.current.scale.setScalar(5.4 * pulse * d)
      ;(coronaA.current.material as THREE.SpriteMaterial).opacity = 0.5 * d
    }
    if (coronaB.current) {
      const pulse = 1 + Math.sin(t * 0.6 + 1.5) * 0.05
      coronaB.current.scale.setScalar(8.6 * pulse * d)
      ;(coronaB.current.material as THREE.SpriteMaterial).opacity = 0.22 * d
    }
    if (light.current) light.current.intensity = 2.6 * d
  })

  return (
    <group>
      {/* plasma body */}
      <group ref={grp}>
        <mesh>
          <sphereGeometry args={[1.7, 96, 96]} />
          <shaderMaterial ref={matRef} uniforms={uniforms} vertexShader={SUN_VERT} fragmentShader={SUN_FRAG} toneMapped={false} />
        </mesh>
      </group>
      {/* layered corona halos */}
      <sprite ref={coronaA} scale={5.4}>
        <spriteMaterial map={tex} color={SUN.mid} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite ref={coronaB} scale={8.6}>
        <spriteMaterial map={tex} color={SUN.edge} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {/* the star's light */}
      <pointLight ref={light} position={[0, 0, 0]} intensity={2.6} distance={60} decay={1.3} color={SUN.hot} />
    </group>
  )
}

// ── a faint elliptical orbit path ────────────────────────────────────────────
function OrbitPath({ cfg }: { cfg: AgentCfg }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = []
    const N = 128
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * cfg.radius, Math.sin(a) * cfg.radius * Math.sin(cfg.incl), Math.sin(a) * cfg.radius))
    }
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [cfg])
  return (
    <lineLoop geometry={geo}>
      <lineBasicMaterial color={cfg.color} transparent opacity={0.14} toneMapped={false} />
    </lineLoop>
  )
}

// ── one agent-planet ─────────────────────────────────────────────────────────
function Planet({ cfg }: { cfg: AgentCfg }) {
  const group = useRef<THREE.Group>(null!)   // position only
  const body = useRef<THREE.Group>(null!)    // scaled for focus + spin
  const coreMat = useRef<THREE.MeshStandardMaterial>(null!)
  const glowMat = useRef<THREE.SpriteMaterial>(null!)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null!)
  const label = useRef<THREE.Group>(null!)
  const focus = useRef(0)
  const [hover, setHover] = useState(false)

  const activeAgent = useStore((s) => s.activeAgent)
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  const isFocus = activeAgent === cfg.id
  const anyFocus = activeAgent != null

  const tex = softTexture()
  const orbit = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const ang = cfg.phase + t * cfg.speed
    orbit.set(
      Math.cos(ang) * cfg.radius,
      Math.sin(ang) * cfg.radius * Math.sin(cfg.incl),
      Math.sin(ang) * cfg.radius,
    )

    focus.current += ((isFocus ? 1 : 0) - focus.current) * Math.min(1, dt * 3.5)
    const f = ease(focus.current)

    if (group.current) group.current.position.lerpVectors(orbit, STAGE, f)

    // every agent settles to the same comfortable stage size, so a big planet
    // doesn't eclipse the frame when summoned.
    const baseScale = cfg.size * (hover ? 1.14 : 1)
    const scale = THREE.MathUtils.lerp(baseScale, 1.02, f)
    if (body.current) {
      body.current.scale.setScalar(scale)
      body.current.rotation.y += dt * 0.35
    }

    // spotlight: fade non-focused planets when someone is summoned
    const dim = anyFocus && !isFocus ? 0.16 : 1
    if (coreMat.current) coreMat.current.emissiveIntensity += ((0.55 + f * 1.1) * dim - coreMat.current.emissiveIntensity) * Math.min(1, dt * 4)
    if (glowMat.current) glowMat.current.opacity += ((0.45 + f * 0.4 + (hover ? 0.15 : 0)) * dim - glowMat.current.opacity) * Math.min(1, dt * 4)
    if (ringMat.current) ringMat.current.opacity += (0.7 * dim - ringMat.current.opacity) * Math.min(1, dt * 4)

    // lift the label above the (growing) body
    if (label.current) label.current.position.y = scale + 0.35 + f * 0.3
  })

  return (
    <group
      ref={group}
      onClick={(e) => { e.stopPropagation(); setActiveAgent(isFocus ? null : cfg.id) }}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto' }}
    >
      <group ref={body}>
        {/* planet body — lit by the sun + self-emissive glow */}
        <mesh>
          <sphereGeometry args={[1, 48, 48]} />
          <meshStandardMaterial ref={coreMat} color={cfg.color} emissive={cfg.color} emissiveIntensity={0.55} roughness={0.45} metalness={0.15} />
        </mesh>
        {/* atmospheric glow */}
        <sprite scale={3.4}>
          <spriteMaterial ref={glowMat} map={tex} color={cfg.color} transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
        {/* optional ring */}
        {cfg.ring && (
          <mesh rotation={[Math.PI / 2.2, 0.35, 0]}>
            <torusGeometry args={[1.7, 0.055, 12, 80]} />
            <meshBasicMaterial ref={ringMat} color={cfg.color} transparent opacity={0.7} toneMapped={false} />
          </mesh>
        )}
      </group>

      {/* billboarded label — hidden for the other worlds while one is summoned */}
      {(!anyFocus || isFocus) && (
        <group ref={label} position={[0, cfg.size + 0.35, 0]}>
          <Billboard>
            <Text fontSize={0.24} color={cfg.color} anchorX="center" anchorY="middle" letterSpacing={0.14} outlineWidth={0.004} outlineColor="#05070F">
              {cfg.short}
            </Text>
          </Billboard>
        </group>
      )}
    </group>
  )
}

// ── gentle mouse-parallax camera ─────────────────────────────────────────────
function CameraRig() {
  const target = useMemo(() => new THREE.Vector3(0, 0.2, 0), [])
  useFrame(({ camera, pointer }) => {
    camera.position.x += (pointer.x * 2.4 - camera.position.x) * 0.028
    camera.position.y += (6.0 + pointer.y * 1.4 - camera.position.y) * 0.028
    camera.lookAt(target)
  })
  return null
}

function System() {
  return (
    <group>
      <Sun />
      {AGENTS.map((cfg) => (
        <group key={cfg.id}>
          <OrbitPath cfg={cfg} />
          <Planet cfg={cfg} />
        </group>
      ))}
    </group>
  )
}

// ── the mounted canvas ───────────────────────────────────────────────────────
export function SolarCanvas() {
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  return (
    <Canvas
      camera={{ position: [0, 6, 13.5], fov: 42 }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false, toneMapping: THREE.ACESFilmicToneMapping }}
      onPointerMissed={() => setActiveAgent(null)}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#05070F']} />
      <ambientLight intensity={0.12} />

      <Stars radius={90} depth={60} count={2600} factor={3.2} saturation={0} fade speed={0.4} />
      <Sparkles count={60} scale={[26, 16, 26]} size={2.4} speed={0.25} opacity={0.35} color="#9fd0ff" />

      <CameraRig />
      <System />

      <EffectComposer multisampling={2}>
        <Bloom intensity={1.35} luminanceThreshold={0.18} luminanceSmoothing={0.9} mipmapBlur />
        <ChromaticAberration blendFunction={BlendFunction.NORMAL} offset={new THREE.Vector2(0.0007, 0.0007)} radialModulation={false} modulationOffset={0} />
        <Vignette eskil={false} offset={0.2} darkness={0.92} />
      </EffectComposer>
    </Canvas>
  )
}
