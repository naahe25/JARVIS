import { AnimatePresence, motion } from 'framer-motion'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { CommandBar } from './CommandBar'
import { OrbCanvas } from '../three/Scene'
import { World3D } from '../three/World3D'
import { useStore } from '../../store/useStore'
import { Home } from '../../screens/Home'
import { Hud } from '../../screens/Hud'
import { Trading } from '../../screens/Trading'
import { Signals } from '../../screens/Signals'
import { Performance } from '../../screens/Performance'
import { Files } from '../../screens/Files'
import { Terminal } from '../../screens/Terminal'
import { Research } from '../../screens/Research'
import { BrainScreen } from '../../screens/Brain'
import { Settings } from '../../screens/Settings'
import type { Screen } from '../../theme'

const SCREENS: Record<Screen, () => JSX.Element> = {
  HOME: Home, HUD: Hud, TRADING: Trading, SIGNALS: Signals, PERFORMANCE: Performance,
  FILES: Files, TERMINAL: Terminal, RESEARCH: Research, BRAIN: BrainScreen, SETTINGS: Settings,
}

export function Shell() {
  const screen = useStore((s) => s.screen)
  const view3d = useStore((s) => s.view3d)
  const View = SCREENS[screen]

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%' }}>
      <Sidebar />
      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        {view3d ? (
          // Every screen lives on a panel in the 3D world. The screens are the
          // same components as the flat view — mounted on a stage, not rebuilt.
          <World3D screens={SCREENS} />
        ) : (
          <>
            <AnimatePresence mode="wait">
              <motion.div key={screen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} style={{ position: 'absolute', inset: 0 }}>
                <View />
              </motion.div>
            </AnimatePresence>

            {/* persistent miniaturized orb, top-left, on every non-HOME screen */}
            {screen !== 'HOME' && (
              <div style={{ position: 'absolute', top: 10, left: 8, width: 74, height: 74, zIndex: 30, pointerEvents: 'none' }}>
                <OrbCanvas mini />
              </div>
            )}
          </>
        )}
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
