import { useEffect } from 'react'
import { AppFrame } from './components/layout/Shell'
import { startEngine, stopEngine } from './sim/engine'
import { connectLiveBus } from './sim/liveBus'
import { useStore } from './store/useStore'
import { C } from './theme'

export default function App() {
  const halted = useStore((s) => s.halted)
  const mood = useStore((s) => s.mood)

  useEffect(() => {
    // Start the in-browser simulation immediately, then try the real bus.
    // If the live bus connects, the sim stands down and real NATS state takes over.
    startEngine()
    connectLiveBus(() => stopEngine())
    const boot = document.getElementById('boot')
    if (boot) { boot.style.opacity = '0'; setTimeout(() => boot.remove(), 600) }
  }, [])

  return (
    <div style={{ height: '100%', position: 'relative' }}>
      <AppFrame />
      {/* global cinematic overlays */}
      <div className="vignette-overlay" />
      <div className="crt-overlay" />
      {/* mood edge-glow */}
      <div style={{
        pointerEvents: 'none', position: 'fixed', inset: 0, zIndex: 48,
        boxShadow: halted ? `inset 0 0 120px ${C.halt}` :
          mood === 'signal' ? `inset 0 0 120px ${C.green}22` :
          mood === 'warn' ? `inset 0 0 120px ${C.amber}22` : 'none',
        transition: 'box-shadow .6s ease',
      }} />
    </div>
  )
}
