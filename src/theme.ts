// ── J.A.R.V.I.S. canonical design tokens ────────────────────────────────────
// Every value is derived directly from the visual specification.

export const C = {
  // backgrounds
  bg: '#080D1A', // very dark desaturated navy
  bgSidebar: '#060A14', // slightly darker
  bgTerminal: '#050810',
  bgStatusBar: '#050810',
  glass: '#0D1520', // dark glass panels / hex cards
  glassOrb: '#0D0F1A', // orb inner translucent navy
  pill: '#1A2030', // pill background

  // golds
  gold: '#C9A84C', // primary warm gold (brain, labels, lines)
  goldBright: '#FFD700', // bright active gold
  goldMuted: '#6B6040', // inactive sidebar
  goldDim: '#9A7B3A', // muted mono text
  goldBorder: '#3D3010', // dim panel border
  amber: '#B87333', // muted amber (serotonin)

  // signals / accents
  cyan: '#00BFFF', // norepinephrine / brain events
  cyanDim: '#006080', // coordinate markers
  green: '#39FF14', // BUY / TP / sync / terminal
  red: '#FF4444', // SELL / SL
  darkGreen: '#0A2010',
  darkRed: '#200A0A',
  halt: '#8B0000',
  white: '#FFFFFF',
} as const

export const F = {
  display: "'Orbitron', sans-serif",
  mono: "'IBM Plex Mono', monospace",
} as const

// The ten Hermes profiles, in radial order starting at 12 o'clock.
export interface Profile {
  id: string
  name: string
  angle: number // degrees, 0 = up (12 o'clock)
  primary?: boolean
  lines: [string, string]
}

export const PROFILES: Profile[] = [
  { id: 'core', name: 'JARVIS-CORE', angle: 0, primary: true, lines: ['ORCHESTRATOR', 'GLM-5.2 · VOICE'] },
  { id: 'market', name: 'JARVIS-MARKET', angle: 36, lines: ['MULTI-TF SCAN', 'STRUCTURE MAP'] },
  { id: 'strategy', name: 'JARVIS-STRATEGY', angle: 72, lines: ['ENTRY LOGIC', 'RISK 2% · RR 1.5'] },
  { id: 'backtest', name: 'JARVIS-BACKTEST', angle: 108, lines: ['300+ TRADES', 'ACCURACY GATE'] },
  { id: 'validator', name: 'JARVIS-VALIDATOR', angle: 144, lines: ['MONTE CARLO', 'OVERFIT CHECK'] },
  { id: 'pinescript', name: 'JARVIS-PINESCRIPT', angle: 180, lines: ['PINE V5 GEN', 'APPLY TO CHART'] },
  { id: 'tradereport', name: 'JARVIS-TRADEREPORT', angle: 216, lines: ['CONFIRM SIGNAL', 'jarvis.signal'] },
  { id: 'news', name: 'JARVIS-NEWS', angle: 252, lines: ['FOREX FACTORY', 'HIGH-IMPACT'] },
  { id: 'breakdown', name: 'JARVIS-BREAKDOWN', angle: 288, lines: ['PLAIN-LANGUAGE', 'STRATEGY DOC'] },
  { id: 'pc', name: 'JARVIS-PC', angle: 324, lines: ['FULL PC CTRL', 'FILES · TERMINAL'] },
]

export const PHASES = [
  { name: 'INFANT', until: 60_000, plasticity: 1.0 },
  { name: 'TODDLER', until: 360_000, plasticity: 0.7 },
  { name: 'JUVENILE', until: 2_160_000, plasticity: 0.48 },
  { name: 'ADOLESCENT', until: 4_000_000, plasticity: 1.5 },
  { name: 'MATURE', until: Infinity, plasticity: 0.3 },
] as const

export const NAV = [
  'HOME', 'DECK', 'TRADING', 'SIGNALS', 'PERFORMANCE', 'FILES',
  'TERMINAL', 'RESEARCH', 'BRAIN', 'SETTINGS',
] as const
export type Screen = (typeof NAV)[number]
