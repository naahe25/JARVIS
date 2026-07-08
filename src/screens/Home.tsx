import { AnimatePresence, motion } from 'framer-motion'
import { PlexusCanvas } from '../components/three/PlexusScene'
import { useStore } from '../store/useStore'
import { entityById } from '../solar'
import { C, F } from '../theme'

// The HOME view is now a single, uncluttered centrepiece: the J.A.R.V.I.S.
// constellation. Summon an agent (click a world, ask via the command bar, or via
// voice/AI) and it flies to the front while this HUD streams what it's actually
// saying — live from the reasoning model. All intel panels live on the HUD screen.
export function Home() {
  const activeAgent = useStore((s) => s.activeAgent)
  const setActiveAgent = useStore((s) => s.setActiveAgent)
  const agentSpeech = useStore((s) => s.agentSpeech)
  const aiBusy = useStore((s) => s.aiBusy)
  const listening = useStore((s) => s.listening)
  const sttSupported = useStore((s) => s.sttSupported)
  const voiceHint = useStore((s) => s.voiceHint)
  const toggleVoice = useStore((s) => s.toggleVoice)
  const agent = entityById(activeAgent)

  // live streamed reply → typed canned line → nothing
  const line = agentSpeech || (aiBusy ? '' : agent?.voice ?? '')

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#05070F' }}>
      <PlexusCanvas />

      {/* wordmark, top-centre */}
      <div style={{ position: 'absolute', top: 26, left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' }}>
        <div style={{ fontFamily: F.display, fontSize: 30, letterSpacing: 18, color: C.gold, fontWeight: 700, textShadow: `0 0 24px ${C.gold}66`, paddingLeft: 18 }}>
          J.A.R.V.I.S.
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 8, color: C.goldDim, marginTop: 2 }}>
          JUST A RATHER VERY INTELLIGENT SYSTEM
        </div>
      </div>

      {/* voice activation pill, top-left */}
      <div style={{ position: 'absolute', top: 18, left: 16 }}>
        <button
          onClick={() => { void toggleVoice() }}
          title={sttSupported ? 'Wake word: say "JARVIS …"' : 'Browser speech recognition unavailable — use the command bar'}
          style={{
            display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
            fontFamily: F.mono, fontSize: 10, letterSpacing: 2,
            padding: '6px 12px', borderRadius: 20,
            background: listening ? 'rgba(20,40,24,0.7)' : 'rgba(10,14,24,0.7)',
            backdropFilter: 'blur(8px)',
            color: listening ? C.green : C.gold,
            border: `1px solid ${listening ? C.green + '66' : C.goldBorder}`,
            boxShadow: listening ? `0 0 18px ${C.green}33` : 'none',
          }}
        >
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            background: listening ? C.green : sttSupported ? C.gold : C.goldDim,
            boxShadow: listening ? `0 0 8px ${C.green}` : 'none',
            animation: listening ? 'pulseGold 1.2s infinite' : 'none',
          }} />
          {listening ? 'LISTENING · SAY “JARVIS”' : sttSupported ? '🎙 ENABLE VOICE' : 'VOICE · STT OFF'}
        </button>
        {voiceHint && (
          <div style={{ marginTop: 6, fontFamily: F.mono, fontSize: 9, letterSpacing: 1, color: C.goldDim, maxWidth: 240 }}>
            {voiceHint}
          </div>
        )}
      </div>

      {/* summon hint when idle */}
      <AnimatePresence>
        {!agent && (
          <motion.div
            key="hint"
            initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            style={{ position: 'absolute', bottom: 30, left: 0, right: 0, textAlign: 'center', pointerEvents: 'none', fontFamily: F.mono, fontSize: 11, letterSpacing: 3, color: C.goldDim }}
          >
            ◈ SELECT A WORLD TO SUMMON ITS AGENT ◈
          </motion.div>
        )}
      </AnimatePresence>

      {/* focused-agent speech HUD */}
      <AnimatePresence>
        {agent && (
          <motion.div
            key={agent.id}
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            style={{
              position: 'absolute', bottom: 34, left: '50%', transform: 'translateX(-50%)',
              width: 560, maxWidth: '84%', padding: '16px 22px', borderRadius: 12,
              background: 'linear-gradient(180deg, rgba(10,14,24,0.86), rgba(6,9,17,0.92))',
              backdropFilter: 'blur(10px)',
              border: `1px solid ${agent.color}55`,
              boxShadow: `0 0 40px ${agent.color}22, inset 0 0 0 1px rgba(255,255,255,0.03)`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: agent.color, boxShadow: `0 0 14px ${agent.color}` }} />
              <span style={{ fontFamily: F.display, fontSize: 15, letterSpacing: 3, color: agent.color, fontWeight: 700, flex: 1 }}>{agent.name}</span>
              <button
                onClick={() => setActiveAgent(null)}
                style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 2, color: C.goldDim, background: 'none', border: `1px solid ${C.goldBorder}`, borderRadius: 4, padding: '3px 8px', cursor: 'pointer' }}
              >
                RELEASE ✕
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {agent.lines.map((l) => (
                <span key={l} style={{ fontFamily: F.mono, fontSize: 9, letterSpacing: 1.5, color: C.goldDim, border: `1px solid ${C.goldBorder}`, borderRadius: 20, padding: '2px 10px' }}>{l}</span>
              ))}
            </div>
            <div style={{ marginTop: 12, fontFamily: F.mono, fontSize: 13, lineHeight: 1.55, color: C.white, display: 'flex', gap: 8 }}>
              <span style={{ color: agent.color }}>❝</span>
              <span>
                {line}
                {aiBusy && (
                  <span style={{ color: agent.color, marginLeft: line ? 4 : 0 }}>
                    {line ? '▍' : '◍ reasoning'}
                    <span style={{ animation: 'pulseGold 1.1s infinite' }}>…</span>
                  </span>
                )}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
