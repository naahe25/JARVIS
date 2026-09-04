import { useStore } from '../../store/useStore'
import { NAV, C, F } from '../../theme'
import type { Screen } from '../../theme'

// Fixed 100px rail. Icon above label for all nine sections, active in bright
// gold, inactive in muted grey-gold. Icons are inline SVG strokes rather than
// glyphs or emoji so weight and colour stay consistent with the type.

const ICON: Record<Screen, JSX.Element> = {
  HOME: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="12" cy="12" r="9" opacity="0.45" />
    </>
  ),
  TRADING: <polyline points="3,17 9,11 13,15 21,6" />,
  SIGNALS: <path d="M3 12h4l2.5-6 4 12 2.5-6h5" />,
  PERFORMANCE: (
    <>
      <line x1="4" y1="20" x2="4" y2="12" />
      <line x1="10" y1="20" x2="10" y2="6" />
      <line x1="16" y1="20" x2="16" y2="14" />
      <line x1="21" y1="20" x2="21" y2="9" />
    </>
  ),
  FILES: <path d="M4 7a2 2 0 0 1 2-2h3.2l1.6 2H18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />,
  TERMINAL: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <polyline points="7,10 10,12.5 7,15" />
      <line x1="12.5" y1="15" x2="17" y2="15" />
    </>
  ),
  RESEARCH: (
    <>
      <circle cx="11" cy="11" r="6" />
      <line x1="15.5" y1="15.5" x2="20" y2="20" />
    </>
  ),
  BRAIN: (
    <>
      <path d="M9 5.5a3 3 0 0 0-3 3 2.6 2.6 0 0 0-1 4.6A3 3 0 0 0 8 18.5h1z" />
      <path d="M15 5.5a3 3 0 0 1 3 3 2.6 2.6 0 0 1 1 4.6 3 3 0 0 1-3 5.4h-1z" />
      <line x1="12" y1="5" x2="12" y2="19" opacity="0.5" />
    </>
  ),
  SETTINGS: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" />
    </>
  ),
}

export function Sidebar() {
  const screen = useStore((s) => s.screen)
  const setScreen = useStore((s) => s.setScreen)

  return (
    <div style={{
      width: 100, minWidth: 100, height: '100%', background: C.bgSidebar,
      borderRight: `1px solid ${C.goldBorder}`, display: 'flex', flexDirection: 'column',
      alignItems: 'center', paddingTop: 18, zIndex: 20,
    }}>
      <div style={{
        fontFamily: F.display, fontSize: 11, letterSpacing: 3, fontWeight: 700,
        color: C.gold, marginBottom: 26,
      }}>
        J.A.R.
      </div>

      <nav aria-label="Sections" style={{
        display: 'flex', flexDirection: 'column', gap: 4, flex: 1,
        alignItems: 'stretch', width: '100%', padding: '0 8px',
      }}>
        {NAV.map((item) => {
          const active = screen === item
          return (
            <button
              key={item}
              onClick={() => setScreen(item as Screen)}
              aria-current={active ? 'page' : undefined}
              style={{
                background: active ? `${C.goldBright}12` : 'none',
                border: active ? `1px solid ${C.goldBorder}` : '1px solid transparent',
                borderRadius: 8, cursor: 'pointer',
                // 44px minimum target height.
                minHeight: 46, padding: '6px 2px',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                color: active ? C.goldBright : C.goldMuted,
                transition: 'color 220ms ease, background 220ms ease, border-color 220ms ease',
              }}
            >
              <svg
                width="17" height="17" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
              >
                {ICON[item as Screen]}
              </svg>
              <span style={{
                fontFamily: F.display, fontWeight: 700, fontSize: 8.5, letterSpacing: 1.2,
                textShadow: active ? `0 0 10px ${C.goldBright}66` : 'none',
              }}>
                {item}
              </span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
