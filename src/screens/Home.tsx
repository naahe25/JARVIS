import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../store/useStore'
import { entityById, ROW_NODES } from '../solar'
import { BrainOrb } from '../components/three/BrainOrb'
import { C, F } from '../theme'

// HOME is the command deck. The radial cluster — orb plus its ring of hex
// nodes — is the single dominant visual weight; everything else recedes.
// Exactly two supporting panels (stats upper-left, live signal right) and one
// thin status strip along the bottom.

const RING = 232   // px from centre to satellite node centres
const HEX_W = 62
const HEX_H = 56

/** Pointy-top hexagon via clip-path — no image, scales cleanly. */
const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'

function MicIcon({ size = 13, color }: { size?: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" stroke={color} strokeWidth="2" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** One statistic, label above value. */
function Stat({ label, value, color = C.white }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <span style={{ fontFamily: F.display, fontSize: 8, letterSpacing: 1.6, color: C.goldDim }}>{label}</span>
      <span style={{ fontFamily: F.mono, fontSize: 15, color, lineHeight: 1 }}>{value}</span>
    </div>
  )
}

const PANEL: React.CSSProperties = {
  background: 'rgba(13,21,32,0.62)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  border: `1px solid ${C.goldBorder}`,
  borderRadius: 8,
  boxShadow: `inset 0 1px 0 ${C.white}0A`,
}

export function Home() {
  const activeAgent = useStore((s) => s.activeAgent)
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  const agentSpeech = useStore((s) => s.agentSpeech)
  const aiBusy = useStore((s) => s.aiBusy)
  const listening = useStore((s) => s.listening)
  const voiceHint = useStore((s) => s.voiceHint)
  const toggleVoice = useStore((s) => s.toggleVoice)
  const status = useStore((s) => s.status)
  const halted = useStore((s) => s.halted)
  const signal = useStore((s) => s.signal)
  const history = useStore((s) => s.history)

  const agent = entityById(activeAgent)
  const line = agentSpeech || (aiBusy ? '' : agent?.voice ?? '')

  // Master node sits at twelve o'clock; the rest ring around it.
  const master = ROW_NODES[0]
  const satellites = ROW_NODES.slice(1)

  const dir = signal?.direction === 'SELL' ? 'SELL' : 'BUY'
  const dirColor = dir === 'BUY' ? C.green : C.red

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>

      {/* ── radial cluster: the dominant element ──────────────────────── */}
      <div style={{
        position: 'absolute', left: '50%', top: '50%',
        transform: 'translate(-50%, -54%)',
        width: RING * 2 + HEX_W, height: RING * 2 + HEX_H,
        display: 'grid', placeItems: 'center',
      }}>
        {/* Connector lines, master → each satellite. Drawn beneath the nodes. */}
        <svg
          width={RING * 2 + HEX_W} height={RING * 2 + HEX_H}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          aria-hidden
        >
          {satellites.map((_, i) => {
            const cx = (RING * 2 + HEX_W) / 2
            const cy = (RING * 2 + HEX_H) / 2
            const a = ((i + 1) / ROW_NODES.length) * Math.PI * 2
            return (
              <line
                key={i}
                x1={cx} y1={cy - RING}
                x2={cx + Math.sin(a) * RING} y2={cy - Math.cos(a) * RING}
                stroke={C.gold} strokeWidth="1" opacity="0.14"
              />
            )
          })}
        </svg>

        <BrainOrb size={280} />

        {/* Master node, twelve o'clock, slightly larger. */}
        <HexNode
          node={master}
          active={activeAgent === master.id}
          onClick={() => setActiveAgent(activeAgent === master.id ? null : master.id)}
          style={{ position: 'absolute', left: '50%', top: 0, transform: 'translate(-50%, 0)' }}
          scale={1.18}
          master
        />

        {satellites.map((n, i) => {
          const a = ((i + 1) / ROW_NODES.length) * Math.PI * 2
          return (
            <HexNode
              key={n.id}
              node={n}
              active={activeAgent === n.id}
              onClick={() => setActiveAgent(activeAgent === n.id ? null : n.id)}
              style={{
                position: 'absolute', left: '50%', top: '50%',
                transform: `translate(calc(-50% + ${Math.sin(a) * RING}px), calc(-50% + ${-Math.cos(a) * RING}px))`,
              }}
            />
          )
        })}
      </div>

      {/* ── system readout, directly under the cluster ────────────────── */}
      <div style={{
        position: 'absolute', left: '50%', bottom: 92, transform: 'translateX(-50%)',
        ...PANEL, padding: '9px 20px', display: 'flex', alignItems: 'center', gap: 20,
        whiteSpace: 'nowrap',
      }}>
        <span style={{ fontFamily: F.display, fontSize: 9, letterSpacing: 2, color: C.goldDim }}>SYSTEM</span>
        <span style={{
          fontFamily: F.mono, fontSize: 12,
          color: halted ? C.red : C.green,
        }}>
          {halted ? 'HALTED' : status || 'NOMINAL'}
        </span>
        <span style={{ width: 1, height: 16, background: C.goldBorder }} />
        <span style={{ fontFamily: F.display, fontSize: 9, letterSpacing: 2, color: C.goldDim }}>PHASE</span>
        <span style={{ fontFamily: F.mono, fontSize: 12, color: C.gold }}>
          {agent ? agent.name.replace('JARVIS-', '') : 'STANDBY'}
        </span>
      </div>

      {/* ── supporting panel 1: compact stats, upper left ─────────────── */}
      <aside style={{ position: 'absolute', top: 22, left: 22, ...PANEL, padding: '14px 18px', minWidth: 176 }}>
        <div style={{ fontFamily: F.display, fontSize: 9, letterSpacing: 2, color: C.gold, marginBottom: 12 }}>
          SESSION
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 18px' }}>
          <Stat label="SIGNALS" value={String(history?.length ?? 0)} />
          <Stat label="AGENTS" value={String(ROW_NODES.length)} color={C.gold} />
          <Stat label="RISK" value="2.0%" color={C.gold} />
          <Stat label="STATE" value={halted ? 'HALT' : 'LIVE'} color={halted ? C.red : C.green} />
        </div>
      </aside>

      {/* ── voice control, upper right above the signal card ──────────── */}
      <div style={{ position: 'absolute', top: 22, right: 22, width: 244 }}>
        <button
          onClick={() => { void toggleVoice() }}
          aria-pressed={listening}
          aria-label={listening ? 'Stop listening' : 'Enable voice input'}
          style={{
            width: '100%', minHeight: 44, cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9,
            fontFamily: F.display, fontSize: 9.5, letterSpacing: 2,
            borderRadius: 8, padding: '0 14px',
            background: listening ? 'rgba(20,44,26,0.6)' : 'rgba(13,21,32,0.62)',
            backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
            color: listening ? C.green : C.gold,
            border: `1px solid ${listening ? C.green + '66' : C.goldBorder}`,
            transition: 'color 220ms ease, border-color 220ms ease, background 220ms ease',
          }}
        >
          <MicIcon color={listening ? C.green : C.gold} />
          {listening ? 'LISTENING' : 'ENABLE VOICE'}
        </button>
        {voiceHint && (
          <div style={{ marginTop: 6, fontFamily: F.mono, fontSize: 9, color: C.goldDim, lineHeight: 1.5 }}>
            {voiceHint}
          </div>
        )}

        {/* ── supporting panel 2: live signal ─────────────────────────── */}
        <section style={{ ...PANEL, padding: 16, marginTop: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <span style={{ fontFamily: F.display, fontSize: 9, letterSpacing: 2, color: C.gold, flex: 1 }}>
              LIVE SIGNAL
            </span>
            <span style={{
              fontFamily: F.display, fontSize: 10, fontWeight: 700, letterSpacing: 2,
              color: dirColor, border: `1px solid ${dirColor}66`,
              background: `${dirColor}14`, borderRadius: 20, padding: '3px 12px',
            }}>
              {dir}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['ENTRY', signal?.entry, C.white],
              ['TARGET', signal?.tp, C.green],
              ['STOP', signal?.sl, C.red],
            ].map(([label, val, col]) => (
              <div key={label as string} style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontFamily: F.display, fontSize: 8, letterSpacing: 1.6, color: C.goldDim, width: 52 }}>
                  {label as string}
                </span>
                <span style={{ fontFamily: F.mono, fontSize: 14, color: col as string }}>
                  {val != null ? Number(val).toFixed(2) : '—'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ── reply stream, only while an agent holds the floor ─────────── */}
      <AnimatePresence>
        {agent && (
          <motion.section
            key={agent.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.45, ease: [0.22, 0.61, 0.36, 1] }}
            style={{
              position: 'absolute', left: '50%', bottom: 148, transform: 'translateX(-50%)',
              width: 520, maxWidth: '72%', ...PANEL,
              padding: '14px 18px', borderColor: `${agent.color}55`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', background: agent.color }} />
              <span style={{ fontFamily: F.display, fontSize: 11, letterSpacing: 2.5, color: agent.color, flex: 1 }}>
                {agent.name}
              </span>
              <button
                onClick={() => setActiveAgent(null)}
                aria-label={`Release ${agent.name}`}
                style={{
                  fontFamily: F.display, fontSize: 8.5, letterSpacing: 1.8, color: C.goldDim,
                  background: 'none', border: `1px solid ${C.goldBorder}`, borderRadius: 5,
                  minHeight: 28, padding: '0 10px', cursor: 'pointer',
                }}
              >
                RELEASE
              </button>
            </div>
            <p style={{ margin: '10px 0 0', fontFamily: F.mono, fontSize: 12.5, lineHeight: 1.6, color: C.white }}>
              {line}
              {aiBusy && <span style={{ color: agent.color }}>{line ? ' ▍' : 'reasoning…'}</span>}
            </p>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ── bottom status strip: short labels only ────────────────────── */}
      <div style={{
        position: 'absolute', left: 0, right: 0, bottom: 44,
        display: 'flex', justifyContent: 'center', gap: 30,
        fontFamily: F.display, fontSize: 8, letterSpacing: 1.8, color: C.goldDim,
        pointerEvents: 'none',
      }}>
        {['CORE ONLINE', 'VOICE READY', 'NATS LINKED', 'MEMORY SYNCED', 'RISK GUARD ON', 'MARKET FEED'].map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  )
}

/** A single hexagonal node card in the radial ring. */
function HexNode({ node, active, onClick, style, scale = 1, master = false }: {
  node: { id: string; short: string; color: string }
  active: boolean
  onClick: () => void
  style?: React.CSSProperties
  scale?: number
  master?: boolean
}) {
  const w = HEX_W * scale
  const h = HEX_H * scale
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      title={node.short}
      style={{
        ...style,
        width: w, height: h, padding: 0, cursor: 'pointer',
        background: 'none', border: 'none',
        display: 'grid', placeItems: 'center',
      }}
    >
      {/* Hex body. A nested clip-path pair gives the 1px hairline edge that a
          plain border cannot follow around a clipped shape. */}
      <span style={{
        position: 'absolute', inset: 0, clipPath: HEX_CLIP,
        background: active ? node.color : C.goldBorder,
        opacity: active ? 0.9 : 0.55,
        transition: 'background 220ms ease, opacity 220ms ease',
      }} />
      <span style={{
        position: 'absolute', inset: 1, clipPath: HEX_CLIP,
        background: active ? `${node.color}2E` : 'rgba(13,21,32,0.92)',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        transition: 'background 220ms ease',
      }} />
      <span style={{
        position: 'relative', display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 3,
      }}>
        <span style={{
          width: master ? 8 : 6, height: master ? 8 : 6, borderRadius: '50%',
          background: node.color,
          boxShadow: active ? `0 0 10px ${node.color}` : 'none',
        }} />
        <span style={{
          fontFamily: F.display, fontWeight: 700,
          fontSize: master ? 8 : 7, letterSpacing: 0.8,
          color: active ? C.white : '#A9B3C2',
          maxWidth: w - 10, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {node.short}
        </span>
      </span>
    </button>
  )
}
