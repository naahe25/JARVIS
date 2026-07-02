import { useStore } from '../../store/useStore'
import { NAV, C, F } from '../../theme'
import type { Screen } from '../../theme'

export function Sidebar() {
  const screen = useStore((s) => s.screen)
  const setScreen = useStore((s) => s.setScreen)
  return (
    <div style={{
      width: 100, minWidth: 100, height: '100%', background: C.bgSidebar,
      borderRight: `1px solid ${C.goldBorder}`, display: 'flex', flexDirection: 'column',
      alignItems: 'center', paddingTop: 14, zIndex: 20,
    }}>
      <div style={{ color: C.gold, fontSize: 20, cursor: 'pointer', marginBottom: 22 }}>☰</div>
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, alignItems: 'center' }}>
        {NAV.map((item) => {
          const active = screen === item
          return (
            <button key={item} onClick={() => setScreen(item as Screen)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontFamily: F.display, fontWeight: 700, fontSize: 11, letterSpacing: 1,
                color: active ? C.goldBright : C.goldMuted,
                textShadow: active ? `0 0 8px ${C.goldBright}` : 'none',
                transition: 'color .2s',
              }}>
              {item}
            </button>
          )
        })}
      </nav>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 16, color: C.goldMuted, fontSize: 15 }}>
        <span>≣</span><span>◉</span><span>▤</span>
      </div>
    </div>
  )
}
