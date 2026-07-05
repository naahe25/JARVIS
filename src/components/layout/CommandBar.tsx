import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../../store/useStore'
import { NAV, C, F } from '../../theme'
import type { Screen } from '../../theme'

// A JARVIS voice/command line. Press "/" (or click the mic) to issue commands
// like "go to brain", "halt", "analyze". Stand-in for the Whisper STT pipeline.
export function CommandBar() {
  const [open, setOpen] = useState(false)
  const [val, setVal] = useState('')
  const setScreen = useStore((s) => s.setScreen)
  const setHalted = useStore((s) => s.setHalted)
  const setStatus = useStore((s) => s.setStatus)
  const speak = useStore((s) => s.speak)
  const emit = useStore((s) => s.emit)
  const converse = useStore((s) => s.converse)

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === '/' && !open) { e.preventDefault(); setOpen(true) }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open])

  const run = () => {
    const raw = val.trim()
    if (!raw) return
    const c = raw.toLowerCase()

    if (c.includes('halt')) {
      setHalted(true); setStatus('HALTED', 'halt'); speak('Boss, trading is halted for the session.')
      emit('agent', 'command · HALT')
    } else if (c.includes('resume')) {
      setHalted(false); setStatus('IDLE', 'normal'); speak('Boss, systems resumed. All profiles nominal.')
      emit('agent', 'command · RESUME')
    } else {
      // navigate only on explicit intent ("go to brain") or a bare screen name —
      // otherwise the message is a real question for the live AI.
      const navIntent = /^(go to|open|show|navigate to)\s+/.test(c)
      const bare = NAV.find((n) => n.toLowerCase() === c)
      const target = bare || (navIntent ? NAV.find((n) => c.includes(n.toLowerCase())) : undefined)
      if (target) {
        setScreen(target as Screen); speak(`Boss, opening ${target.toLowerCase()}.`); emit('agent', `nav → ${target}`)
      } else {
        // summon the responsible profile on HOME and stream a live reply
        setScreen('HOME')
        void converse(raw)
      }
    }
    setVal(''); setOpen(false)
  }

  return (
    <>
      <button onClick={() => setOpen(true)} title="Command (/)"
        style={{ position: 'fixed', bottom: 44, right: 24, zIndex: 60, width: 40, height: 40, borderRadius: '50%', background: C.gold + '22', border: `1px solid ${C.gold}`, color: C.goldBright, fontSize: 16, cursor: 'pointer', boxShadow: `0 0 16px ${C.goldBright}44` }}>
        🎙
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            style={{ position: 'fixed', bottom: 90, left: '50%', transform: 'translateX(-50%)', zIndex: 70, width: 520, maxWidth: '80vw' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(8,12,22,0.95)', border: `1px solid ${C.goldBright}`, borderRadius: 10, padding: '12px 16px', boxShadow: `0 0 30px ${C.goldBright}33` }}>
              <span style={{ color: C.goldBright, fontFamily: F.display, fontSize: 13, letterSpacing: 2 }}>JARVIS</span>
              <input autoFocus value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()}
                placeholder='ask anything  ·  "analyze XAUUSD"  ·  "go to brain"  ·  "halt"'
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: C.white, fontFamily: F.mono, fontSize: 13 }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
