import { AnimatePresence, motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { CommandBar } from './CommandBar'
import { useStore } from '../../store/useStore'
import { Home } from '../../screens/Home'
import { Trading } from '../../screens/Trading'
import { Signals } from '../../screens/Signals'
import { Performance } from '../../screens/Performance'
import { Files } from '../../screens/Files'
import { Terminal } from '../../screens/Terminal'
import { Research } from '../../screens/Research'
import { BrainScreen } from '../../screens/Brain'
import { Settings } from '../../screens/Settings'
import { C } from '../../theme'
import type { Screen } from '../../theme'

const SCREENS: Record<Screen, () => JSX.Element> = {
  HOME: Home, TRADING: Trading, SIGNALS: Signals, PERFORMANCE: Performance,
  FILES: Files, TERMINAL: Terminal, RESEARCH: Research, BRAIN: BrainScreen, SETTINGS: Settings,
}

export function Shell() {
  const screen = useStore((s) => s.screen)
  const View = SCREENS[screen]

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%', background: C.bg }}>
      <Sidebar />
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        {/* Faint atmospheric gradient over the near-black navy — the depth cue
            that keeps large empty areas from reading as dead flat black. */}
        <div
          aria-hidden
          style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            background:
              `radial-gradient(120% 90% at 50% 0%, #10203A55 0%, transparent 60%),` +
              `radial-gradient(90% 70% at 50% 110%, #0A1730AA 0%, transparent 65%)`,
          }}
        />
        {/* Slow, deliberate cross-fade. Screens are the focal change; the
            transition should not draw attention to itself. */}
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.42, ease: [0.22, 0.61, 0.36, 1] }}
            style={{ position: 'absolute', inset: 0 }}
          >
            <View />
          </motion.div>
        </AnimatePresence>
        <CommandBar />
      </div>
    </div>
  )
}

export function AppFrame() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ flex: 1, minHeight: 0 }}><Shell /></div>
      <StatusBar />
    </div>
  )
}
