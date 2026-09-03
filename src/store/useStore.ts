import { create } from 'zustand'
import type { Screen } from '../theme'
import { routeAgent, labelFor, systemPromptFor } from '../solar'
import { converseAgent } from '../ai/agent'
import { startVoice, speechSupported, type MicStatus, type VoiceSession } from '../ai/voice'
import { speakServer, listenLoop, voiceHealth, type MicSession } from '../ai/voiceBridge'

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

// Vibe-Trading research snapshot (Directive 2.3.5 / 3.5 VIBE RESEARCH panel).
// Mirrors the vibe-trading-mcp bridge /status payload + jarvis.vibe.* subjects.
export interface BehaviorProfile {
  disposition: number | null
  overtrading: number | null
  momentumChasing: number | null
  anchoring: number | null
  winRate: number | null
  holdingDays: number | null
}
export interface VibeState {
  installed: boolean
  enabled: boolean
  liveBrokerTrading: boolean // mirrors the SETTINGS toggle exactly (default OFF)
  broker: string
  killEngaged: boolean
  activeFactors: string[]
  lastRun: { tool: string; ok: boolean; at: number } | null
  behaviorProfile: BehaviorProfile | null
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

// Live market-structure read (JARVIS-MARKET → jarvis.market.report). Fields are
// nullable so the TRADING panel shows an honest empty-state until MARKET publishes.
export interface MarketStructure {
  symbol: string
  bias: 'BULLISH' | 'BEARISH' | null
  orderBlock: [number, number] | null
  fvg: [number, number] | null
  liquidity: number | string | null // single level, or "low / high" swing pair from the live reader
}

// Strategy consensus status (pipeline → jarvis.strategy.status). Checklist items
// and consensus count are the real gate outcomes from the consensus run.
export interface StrategyStatus {
  version: string
  accuracy: number
  checklist: { label: string; ok: boolean }[]
  consensusPassed: number
  consensusTotal: number
}

export interface OutputEvent {
  id: number
  kind: 'agent' | 'brain'
  text: string
  t: number
}

// A self-update run (Directive 1.13) that applied + verified cleanly and is now
// waiting for the operator to approve committing it to git.
export interface SelfUpdatePending {
  runId: string
  summary: string
  changed: string[]  // repo-relative files this run modified
  t: number
}

// One Genetic-Learning-Engine generation rollup (BRAIN charts). Mirrors the
// `gle_generations` Mongo collection + the `jarvis.gle.generation` bus subject.
export interface GleGen {
  generation: number
  best_fitness: number | null
  mean_fitness: number | null
  worst_fitness?: number | null
  diversity: number | null
  mutation_pm: number | null
  population: number | null
  best_genome?: Record<string, number | boolean> | null
}

interface State {
  // navigation
  screen: Screen
  setScreen: (s: Screen) => void
  /** Render the screens on panels in the 3D world (default) vs. flat 2D. */
  view3d: boolean
  setView3d: (v: boolean) => void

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
  setSymbol: (symbol: string) => void

  // biological brain
  step: number
  phaseIndex: number
  neuromods: Neuromods
  predErr: number[] // rolling window
  concepts: Concept[]
  regionActivity: number[] // 15 regions, 0..1
  memoryFormations: number
  pruningEvents: number
  // closed self-improvement loop telemetry (Directive 2.3 v3 / 3.11)
  lastReward: number            // most recent real reward fed to R-STDP
  rewardLog: { reward: number; source: string; t: number }[]
  appliedEliteGen: number       // last GLE generation applied to live weights (-1 = none)
  cognitiveLog: { step?: number; answer: string }[] // brain↔LLM escalation history
  brainConcepts: { label: string; step: number; t: number }[] // exported persistent concepts
  setBrain: (p: Partial<Pick<State,
    'step' | 'phaseIndex' | 'neuromods' | 'predErr' | 'concepts' |
    'regionActivity' | 'memoryFormations' | 'pruningEvents' |
    'lastReward' | 'appliedEliteGen' | 'cognitiveLog'>>) => void
  pushReward: (r: { reward: number; source: string }) => void
  pushBrainConcept: (c: { label: string; step: number }) => void

  // live signal
  signal: Signal | null
  signalStatus: SignalStatus
  setSignal: (s: Signal | null) => void
  setSignalStatus: (s: SignalStatus) => void

  // next entry
  nextEntry: NextEntry
  setNextEntry: (n: NextEntry) => void

  // TRADING screen live panels (real bus state; null → honest empty-state)
  marketStructure: MarketStructure | null
  setMarketStructure: (m: MarketStructure | null) => void
  strategy: StrategyStatus | null
  setStrategy: (s: StrategyStatus | null) => void
  pineScript: string | null
  setPineScript: (code: string | null) => void

  // vibe-trading research engine (Layer 3)
  vibe: VibeState
  setVibe: (v: Partial<VibeState>) => void

  // history (MongoDB mirror)
  history: Signal[]
  pushHistory: (s: Signal) => void
  setHistory: (list: Signal[]) => void

  // provenance of the signal/history data currently on screen (Directive 1.11 honesty):
  //  'sim'  — in-browser simulation (no live sources connected)
  //  'live' — real NATS bus is driving the runtime
  //  'db'   — MongoDB Atlas hydrated the history + active signal
  dataSource: 'sim' | 'live' | 'db'
  setDataSource: (d: 'sim' | 'live' | 'db') => void

  // GLE generation stream (MongoDB history + live bus updates)
  gleGenerations: GleGen[]
  setGleGenerations: (list: GleGen[]) => void
  pushGleGeneration: (g: GleGen) => void

  // worker lanes
  lanes: Record<string, boolean> // active flags per lane cell key

  // output panel
  output: OutputEvent[]
  emit: (kind: 'agent' | 'brain', text: string) => void

  // self-update (Directive 1.13): a verified run awaiting operator commit approval
  selfUpdate: SelfUpdatePending | null
  setSelfUpdate: (u: SelfUpdatePending | null) => void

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
// Whisper-backed mic loop (preferred). Held alongside voiceSession so whichever
// path started can be stopped cleanly.
let micSession: MicSession | null = null

export const useStore = create<State>((set, get) => ({
  screen: 'HOME',
  setScreen: (screen) => set({ screen }),
  view3d: true,
  setView3d: (view3d) => set({ view3d }),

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
  setSymbol: (symbol) => set({ symbol }),

  step: 0,
  phaseIndex: 2,
  neuromods: { dopamine: 0.6, acetylcholine: 0.55, norepinephrine: 0.4, serotonin: 0.5 },
  predErr: Array.from({ length: 120 }, () => 0.3),
  concepts: [],
  regionActivity: Array.from({ length: 15 }, () => 0.3),
  memoryFormations: 0,
  pruningEvents: 0,
  lastReward: 0,
  rewardLog: [],
  appliedEliteGen: -1,
  cognitiveLog: [],
  brainConcepts: [],
  setBrain: (p) => set(p),
  pushReward: (r) => set((st) => ({
    lastReward: r.reward,
    rewardLog: [{ ...r, t: Date.now() }, ...st.rewardLog].slice(0, 30),
  })),
  pushBrainConcept: (c) => set((st) => ({
    brainConcepts: [{ ...c, t: Date.now() }, ...st.brainConcepts].slice(0, 30),
  })),

  signal: null,
  signalStatus: 'AWAITING',
  setSignal: (signal) => set({ signal }),
  setSignalStatus: (signalStatus) => set({ signalStatus }),

  nextEntry: {
    scanning: true, direction: 'BUY', entryLow: 0, entryHigh: 0,
    tp: 0, sl: 0, rr: 0, confidence: 0,
  },
  setNextEntry: (nextEntry) => set({ nextEntry }),

  marketStructure: null,
  setMarketStructure: (marketStructure) => set({ marketStructure }),
  strategy: null,
  setStrategy: (strategy) => set({ strategy }),
  pineScript: null,
  setPineScript: (pineScript) => set({ pineScript }),

  vibe: {
    installed: false, enabled: false, liveBrokerTrading: false, broker: 'none',
    killEngaged: false, activeFactors: [], lastRun: null, behaviorProfile: null,
  },
  setVibe: (v) => set((st) => ({ vibe: { ...st.vibe, ...v } })),

  history: [],
  pushHistory: (s) => set((st) => ({ history: [s, ...st.history].slice(0, 200) })),
  setHistory: (list) => set({ history: list.slice(0, 200) }),

  dataSource: 'sim',
  setDataSource: (d) => set({ dataSource: d }),

  gleGenerations: [],
  setGleGenerations: (list) => set({ gleGenerations: list.slice(-200) }),
  pushGleGeneration: (g) =>
    set((st) => ({ gleGenerations: [...st.gleGenerations, g].slice(-200) })),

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

  selfUpdate: null,
  setSelfUpdate: (u) => set({ selfUpdate: u }),

  speaking: false,
  voiceText: '',
  waveform: Array.from({ length: 30 }, () => 0.1),
  speak: (text) => {
    set({ speaking: true, voiceText: text })

    // Browser TTS, used only when the Chatterbox server cannot be reached.
    // Going silent on a backend hiccup is worse than a generic voice.
    const browserFallback = () => {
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
    }

    // Real path: Chatterbox (:5002) speaking in Boss's cloned voice. /say
    // returns as soon as synthesis is queued, so hold `speaking` for roughly
    // the utterance length to keep the waveform honest.
    speakServer(text)
      .then((ok) => {
        if (ok) {
          const ms = Math.min(20000, 1200 + text.length * 55)
          setTimeout(() => get().stopVoice(), ms)
        } else {
          browserFallback()
        }
      })
      .catch(browserFallback)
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
    const pushLevel = (rms: number) => {
      rolling.push(rms); if (rolling.length > 30) rolling.shift()
      set({ waveform: rolling.slice() })
    }

    // Prefer the local Whisper server: it is offline, accurate, and already
    // loaded. The Web Speech API only works in Chromium *and* needs Google's
    // servers — which is why voice appeared dead before this was wired.
    const health = await voiceHealth()
    if (health.stt) {
      const wake = (health.wakeWord || 'jarvis').toLowerCase()
      micSession = await listenLoop({
        onLevel: pushLevel,
        onTranscript: (raw) => {
          const text = raw.trim()
          if (!text) return
          const low = text.toLowerCase()
          // Wake word is a prefix, not a requirement — while the mic is
          // explicitly enabled the operator has already opted in.
          const cmd = low.includes(wake)
            ? text.slice(low.indexOf(wake) + wake.length).replace(/^[\s,.:;!?-]+/, '').trim() || text
            : text
          if (low.includes(wake)) {
            set({ mood: 'voice', micStatus: 'ok' })
            get().emit('agent', `wake word · "${wake.toUpperCase()}"`)
          }
          get().emit('agent', `heard · "${cmd.slice(0, 56)}"`)
          get().setScreen('HOME')
          void get().converse(cmd)
        },
        onError: (msg) => set({
          voiceHint: msg,
          listening: false,
          micStatus: msg.toLowerCase().includes('denied') ? 'denied' : get().micStatus,
        }),
        onStateChange: (listening) => set({
          listening,
          voiceHint: listening ? `Listening — Whisper ${health.sttModel || ''}`.trim() : '',
        }),
      })
      if (micSession) set({ micStatus: 'ok' })
      return
    }

    // Fallback: browser Web Speech API.
    voiceSession = await startVoice({
      onLevel: pushLevel,
      onWake: () => { set({ mood: 'voice', micStatus: 'ok' }); get().emit('agent', 'wake word · "JARVIS"') },
      onCommand: (text) => { get().setScreen('HOME'); void get().converse(text) },
      onError: (msg) => set({ voiceHint: msg, listening: false, micStatus: msg.toLowerCase().includes('denied') ? 'denied' : get().micStatus }),
      onListeningChange: (listening) => set({ listening, voiceHint: listening ? 'Listening for "JARVIS"… (browser STT)' : '' }),
    })
    if (voiceSession) set({ micStatus: 'ok', voiceHint: 'Listening for "JARVIS"… (browser STT)' })
  },
  stopListening: () => {
    voiceSession?.stop(); voiceSession = null
    micSession?.stop(); micSession = null
    set({ listening: false, voiceHint: '' })
  },
}))

// Dev hook: lets the console (and headless render checks) drive the store —
// e.g. `jarvis.getState().setActiveAgent('market')`. Stripped from prod builds.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as any).jarvis = useStore
}
