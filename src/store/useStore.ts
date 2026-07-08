import { create } from 'zustand'
import type { Screen } from '../theme'
import { routeAgent, labelFor, systemPromptFor } from '../solar'
import { converseAgent } from '../ai/agent'
import { startVoice, speechSupported, type MicStatus, type VoiceSession } from '../ai/voice'

// ── The client-side "NATS bus" ──────────────────────────────────────────────
// Every panel subscribes to slices of this store. The simulation engine (and,
// when wired, the real Node WS bridge in /server) publishes into it. Topic
// names mirror the real jarvis.* NATS subjects.

export type SignalStatus = 'AWAITING' | 'MONITORING' | 'TP HIT' | 'SL HIT'
export type Direction = 'BUY' | 'SELL'
export type BrainMood = 'normal' | 'signal' | 'voice' | 'warn' | 'halt'

export interface Neuromods {
  dopamine: number // 0..1  (gold)
  acetylcholine: number // 0..1  (gold)
  norepinephrine: number // 0..1  (cyan)
  serotonin: number // 0..1  (amber)
}

export interface Concept {
  label: string
  strength: number // 0..1
}

export interface Signal {
  id: string
  symbol: string
  direction: Direction
  entry: number
  tp: number
  tpPct: number
  sl: number
  slPct: number
  rr: number
  accuracy: number
  confidence: number
  timestamp: number
  status: SignalStatus
  pnlPct: number
}

export interface NextEntry {
  scanning: boolean
  direction: Direction
  entryLow: number
  entryHigh: number
  tp: number
  sl: number
  rr: number
  confidence: number // 0..100
}

export interface OutputEvent {
  id: number
  kind: 'agent' | 'brain'
  text: string
  t: number
}

interface State {
  // navigation
  screen: Screen
  setScreen: (s: Screen) => void

  // system
  status: string
  mood: BrainMood
  setStatus: (s: string, mood?: BrainMood) => void
  halted: boolean
  setHalted: (h: boolean) => void

  // solar system — which agent-planet is currently summoned to the front
  activeAgent: string | null
  setActiveAgent: (id: string | null) => void

  // market
  symbol: string
  price: number
  setMarket: (symbol: string, price: number) => void

  // biological brain
  step: number
  phaseIndex: number
  neuromods: Neuromods
  predErr: number[] // rolling window
  concepts: Concept[]
  regionActivity: number[] // 15 regions, 0..1
  memoryFormations: number
  pruningEvents: number
  setBrain: (p: Partial<Pick<State,
    'step' | 'phaseIndex' | 'neuromods' | 'predErr' | 'concepts' |
    'regionActivity' | 'memoryFormations' | 'pruningEvents'>>) => void

  // live signal
  signal: Signal | null
  signalStatus: SignalStatus
  setSignal: (s: Signal | null) => void
  setSignalStatus: (s: SignalStatus) => void

  // next entry
  nextEntry: NextEntry
  setNextEntry: (n: NextEntry) => void

  // history (Supabase mirror)
  history: Signal[]
  pushHistory: (s: Signal) => void
  setHistory: (list: Signal[]) => void

  // worker lanes
  lanes: Record<string, boolean> // active flags per lane cell key

  // output panel
  output: OutputEvent[]
  emit: (kind: 'agent' | 'brain', text: string) => void

  // voice
  speaking: boolean
  voiceText: string
  waveform: number[]
  speak: (text: string) => void
  setWaveform: (w: number[]) => void
  stopVoice: () => void

  // live AI conversation (drives the solar-system focus + speech HUD)
  agentSpeech: string       // streaming reply text of the summoned agent
  aiBusy: boolean           // a reasoning request is in flight
  aiError: string | null    // last transport error (e.g. Hermes daemon unreachable)
  converse: (text: string) => Promise<void>

  // voice activation (wake word "JARVIS")
  micStatus: MicStatus      // 'unknown'|'ok'|'denied'|'nomic'|'silent'|'unsupported'
  listening: boolean        // wake-word engine running
  sttSupported: boolean     // browser exposes SpeechRecognition
  voiceHint: string         // last voice status message for the HUD
  toggleVoice: () => Promise<void>
  stopListening: () => void
}

let outId = 0

// held outside the store: the active wake-word session (holds live audio handles)
let voiceSession: VoiceSession | null = null

export const useStore = create<State>((set, get) => ({
  screen: 'HOME',
  setScreen: (screen) => set({ screen }),

  status: 'IDLE',
  mood: 'normal',
  setStatus: (status, mood) => set(mood ? { status, mood } : { status }),
  halted: false,
  setHalted: (halted) => set({ halted }),

  activeAgent: null,
  setActiveAgent: (activeAgent) => set({ activeAgent }),

  symbol: 'XAUUSD',
  price: 2418.44,
  setMarket: (symbol, price) => set({ symbol, price }),

  step: 0,
  phaseIndex: 2,
  neuromods: { dopamine: 0.6, acetylcholine: 0.55, norepinephrine: 0.4, serotonin: 0.5 },
  predErr: Array.from({ length: 120 }, () => 0.3),
  concepts: [],
  regionActivity: Array.from({ length: 15 }, () => 0.3),
  memoryFormations: 0,
  pruningEvents: 0,
  setBrain: (p) => set(p),

  signal: null,
  signalStatus: 'AWAITING',
  setSignal: (signal) => set({ signal }),
  setSignalStatus: (signalStatus) => set({ signalStatus }),

  nextEntry: {
    scanning: true, direction: 'BUY', entryLow: 0, entryHigh: 0,
    tp: 0, sl: 0, rr: 0, confidence: 0,
  },
  setNextEntry: (nextEntry) => set({ nextEntry }),

  history: [],
  pushHistory: (s) => set((st) => ({ history: [s, ...st.history].slice(0, 200) })),
  setHistory: (list) => set({ history: list.slice(0, 200) }),

  lanes: {
    'market:TRADINGVIEW MCP': true,
    'strategy:ENTRY CONDITIONS': true,
    'validation:BACKTEST ENGINE': true,
    'signal:ENTRY PRICE': true,
    'control:PC EXEC': true,
    'brain:STDP LEARNING': true,
  },

  output: [],
  emit: (kind, text) =>
    set((st) => ({
      output: [{ id: ++outId, kind, text, t: Date.now() }, ...st.output].slice(0, 20),
    })),

  speaking: false,
  voiceText: '',
  waveform: Array.from({ length: 30 }, () => 0.1),
  speak: (text) => {
    set({ speaking: true, voiceText: text })
    // browser TTS as a stand-in for Chatterbox until the real engine is wired
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(text)
        u.rate = 0.95
        u.pitch = 0.8
        u.onend = () => get().stopVoice()
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(u)
      } else {
        setTimeout(() => get().stopVoice(), 2600)
      }
    } catch {
      setTimeout(() => get().stopVoice(), 2600)
    }
  },
  setWaveform: (waveform) => set({ waveform }),
  stopVoice: () => set({ speaking: false }),

  agentSpeech: '',
  aiBusy: false,
  aiError: null,
  converse: async (text) => {
    const prompt = text.trim()
    if (!prompt) return
    const id = routeAgent(prompt)
    // summon the responsible profile to the front and clear the last reply
    set({ activeAgent: id, agentSpeech: '', aiBusy: true, aiError: null, mood: 'voice' })
    get().emit('agent', `${labelFor(id)} ⟵ "${prompt.slice(0, 56)}"`)

    try {
      const { content, backend } = await converseAgent({
        profile: id,
        system: systemPromptFor(id),
        user: prompt,
        onToken: (tok) => set((s) => ({ agentSpeech: s.agentSpeech + tok })),
      })
      const final = content.trim()
      set({ aiBusy: false, mood: 'normal' })
      if (final) {
        get().speak(final) // TTS via browser SAPI stand-in until Chatterbox is wired
        get().emit('agent', `${labelFor(id)} · ${backend}: ${final.slice(0, 72)}`)
      }
    } catch (e: any) {
      const msg = e?.message || 'AI unreachable'
      set({
        aiBusy: false,
        aiError: msg,
        mood: 'warn',
        agentSpeech:
          'My reasoning core is offline, Boss. Start the Hermes daemon (`USE_HERMES_CLI=1 node server/hermes/daemon.mjs`) and I will answer the instant it is reachable.',
      })
      get().emit('agent', `AI error: ${msg}`)
    }
  },

  micStatus: 'unknown',
  listening: false,
  sttSupported: typeof window !== 'undefined' ? speechSupported() : false,
  voiceHint: '',
  toggleVoice: async () => {
    if (get().listening) { get().stopListening(); return }
    const rolling = get().waveform.slice()
    voiceSession = await startVoice({
      onLevel: (rms) => {
        rolling.push(rms); if (rolling.length > 30) rolling.shift()
        set({ waveform: rolling.slice() })
      },
      onWake: () => { set({ mood: 'voice', micStatus: 'ok' }); get().emit('agent', 'wake word · "JARVIS"') },
      onCommand: (text) => { get().setScreen('HOME'); void get().converse(text) },
      onError: (msg) => set({ voiceHint: msg, listening: false, micStatus: msg.toLowerCase().includes('denied') ? 'denied' : get().micStatus }),
      onListeningChange: (listening) => set({ listening, voiceHint: listening ? 'Listening for "JARVIS"…' : '' }),
    })
    if (voiceSession) set({ micStatus: 'ok', voiceHint: 'Listening for "JARVIS"…' })
  },
  stopListening: () => {
    voiceSession?.stop(); voiceSession = null
    set({ listening: false, voiceHint: '' })
  },
}))

// Dev hook: lets the console (and headless render checks) drive the store —
// e.g. `jarvis.getState().setActiveAgent('market')`. Stripped from prod builds.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as any).jarvis = useStore
}
