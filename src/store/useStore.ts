import { create } from 'zustand'
import type { Screen } from '../theme'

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
}

let outId = 0

export const useStore = create<State>((set, get) => ({
  screen: 'HOME',
  setScreen: (screen) => set({ screen }),

  status: 'IDLE',
  mood: 'normal',
  setStatus: (status, mood) => set(mood ? { status, mood } : { status }),
  halted: false,
  setHalted: (halted) => set({ halted }),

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
}))
