// ── Solar-system model ───────────────────────────────────────────────────────
// JARVIS-CORE is the sun. The other nine Hermes profiles are planets orbiting it,
// each with its own identity colour, orbital radius, speed, inclination and size.
// Shared by the Plexus scene (PlexusScene.tsx), the HOME speech HUD, and the HUD.

export interface AgentCfg {
  id: string
  name: string
  short: string          // label shown next to the planet
  color: string          // identity colour (glow + material emissive)
  radius: number         // orbital radius
  size: number           // planet radius
  speed: number          // angular velocity (rad/s)
  incl: number           // orbital-plane inclination (rad)
  phase: number          // starting angle (rad)
  ring?: boolean         // has a planetary ring
  lines: [string, string] // role, shown in the focus HUD
  voice: string          // canned line until live AI is wired
}

const D = (deg: number) => (deg * Math.PI) / 180

// Radii climb outward; speed falls with radius (Kepler-ish) for a believable system.
export const AGENTS: AgentCfg[] = [
  { id: 'market',      name: 'JARVIS-MARKET',      short: 'MARKET',      color: '#E8B84B', radius: 3.4, size: 0.42, speed: 0.34, incl: D(4),  phase: D(20),  ring: true,
    lines: ['MULTI-TIMEFRAME SCAN', 'STRUCTURE · LIQUIDITY'], voice: 'Scanning the higher time-frames now, Boss. Structure holds bullish.' },
  { id: 'strategy',    name: 'JARVIS-STRATEGY',    short: 'STRATEGY',    color: '#35C7FF', radius: 4.3, size: 0.30, speed: 0.28, incl: D(9),  phase: D(75),
    lines: ['ENTRY LOGIC', 'RISK 2% · R:R ≥ 1.5'], voice: 'Strategy assembled, Boss. Risk capped at two percent, reward-to-risk one point eight.' },
  { id: 'backtest',    name: 'JARVIS-BACKTEST',    short: 'BACKTEST',    color: '#35E07A', radius: 5.2, size: 0.50, speed: 0.22, incl: D(2),  phase: D(130),
    lines: ['300+ TRADE SAMPLE', 'ACCURACY GATE ≥ 80%'], voice: 'Backtest complete over three hundred trades. Win-rate eighty-four percent — the gate passes.' },
  { id: 'validator',   name: 'JARVIS-VALIDATOR',   short: 'VALIDATOR',   color: '#9A7CFF', radius: 6.1, size: 0.34, speed: 0.19, incl: D(13), phase: D(190),
    lines: ['MONTE-CARLO', 'OVERFIT CHECK'], voice: 'Monte-Carlo confirms robustness, Boss. No overfitting detected across ten thousand paths.' },
  { id: 'pinescript',  name: 'JARVIS-PINESCRIPT',  short: 'PINESCRIPT',  color: '#FF8A3C', radius: 6.9, size: 0.46, speed: 0.16, incl: D(6),  phase: D(245), ring: true,
    lines: ['PINE v5 GENERATION', 'APPLY TO CHART'], voice: 'Pine version five generated and applied to the chart, Boss.' },
  { id: 'tradereport', name: 'JARVIS-TRADEREPORT', short: 'TRADEREPORT', color: '#39FF14', radius: 7.6, size: 0.32, speed: 0.14, incl: D(8),  phase: D(300),
    lines: ['CONFIRM SIGNAL', 'jarvis.signal.confirmed'], voice: 'Signal confirmed and published to the bus, Boss. Standing by.' },
  { id: 'news',        name: 'JARVIS-NEWS',        short: 'NEWS',        color: '#FF5A5A', radius: 8.3, size: 0.40, speed: 0.12, incl: D(16), phase: D(15),
    lines: ['FOREX FACTORY', 'HIGH-IMPACT GUARD'], voice: 'High-impact event in forty minutes, Boss. I am holding all entries until it clears.' },
  { id: 'breakdown',   name: 'JARVIS-BREAKDOWN',   short: 'BREAKDOWN',   color: '#23E5C8', radius: 9.0, size: 0.30, speed: 0.10, incl: D(5),  phase: D(80),
    lines: ['PLAIN-LANGUAGE', 'STRATEGY DOC'], voice: 'In plain terms, Boss: we buy the pullback into support with a tight stop below.' },
  { id: 'pc',          name: 'JARVIS-PC',          short: 'PC',          color: '#4DA6FF', radius: 9.7, size: 0.44, speed: 0.09, incl: D(11), phase: D(150),
    lines: ['FULL PC CONTROL', 'FILES · TERMINAL'], voice: 'Full machine control ready, Boss. Files, terminal and browser are at your command.' },
]

export const AGENT_BY_ID: Record<string, AgentCfg> = Object.fromEntries(AGENTS.map((a) => [a.id, a]))

// The horizontal row of 10 profile-nodes under the Sun (spec: "10 agents in a row").
// CORE leads, followed by the nine specialists — each a distinct vibrant colour.
export interface RowNode { id: string; short: string; color: string; hot: string }
export const ROW_NODES: RowNode[] = [
  { id: 'core', short: 'CORE', color: '#C9A84C', hot: '#FFF3C4' },
  ...AGENTS.map((a) => ({ id: a.id, short: a.short, color: a.color, hot: '#FFFFFF' })),
]

// The sun = JARVIS-CORE.
export const SUN = {
  id: 'core',
  name: 'JARVIS-CORE',
  color: '#C9A84C',
  hot: '#FFF3C4',
  mid: '#E9A23B',
  edge: '#B5641A',
  lines: ['MASTER ORCHESTRATOR', 'GLM-5.2 · VOICE'] as [string, string],
  voice: 'All systems nominal, Boss. The constellation is yours.',
}

// ── entity + routing helpers (used by the live-AI pipeline) ──────────────────

export const AGENT_IDS = new Set(AGENTS.map((a) => a.id))
export const isAgentId = (id: string | null | undefined): boolean => id != null && AGENT_IDS.has(id)

export interface Entity {
  id: string
  name: string
  color: string
  lines: [string, string]
  voice: string
}

/** Resolve an id to a display entity — either one of the 9 agents or 'core' (the sun). */
export function entityById(id: string | null | undefined): Entity | null {
  if (!id) return null
  if (id === 'core') return { id: 'core', name: SUN.name, color: SUN.color, lines: SUN.lines, voice: SUN.voice }
  const a = AGENT_BY_ID[id]
  return a ? { id: a.id, name: a.name, color: a.color, lines: a.lines, voice: a.voice } : null
}

export const labelFor = (id: string | null | undefined): string => entityById(id)?.name ?? SUN.name

// keyword → agent id. Falls back to 'core' (the operator-facing orchestrator).
const ROUTES: [string[], string][] = [
  [['market', 'price', 'structure', 'liquidity', 'trend', 'timeframe', 'chart', 'candle'], 'market'],
  [['strategy', 'entry', 'setup', 'plan', 'risk', 'position'], 'strategy'],
  [['backtest', 'win rate', 'winrate', 'sample', 'historical'], 'backtest'],
  [['validate', 'validator', 'monte', 'overfit', 'robust'], 'validator'],
  [['pine', 'pinescript', 'indicator', 'script'], 'pinescript'],
  [['signal', 'report', 'confirm', 'publish'], 'tradereport'],
  [['news', 'forex factory', 'event', 'high-impact', 'calendar'], 'news'],
  [['explain', 'breakdown', 'plain', 'simple terms', 'in short'], 'breakdown'],
  [['file', 'terminal', 'browser', 'screenshot', 'system control', 'run command'], 'pc'],
]

export function routeAgent(text: string): string {
  const t = (text || '').toLowerCase()
  for (const [keys, id] of ROUTES) if (keys.some((k) => t.includes(k))) return id
  return 'core'
}

/** JARVIS persona system prompt for whichever profile is answering. */
export function systemPromptFor(id: string): string {
  const e = entityById(id) ?? entityById('core')!
  return [
    `You are ${e.name}, a profile of J.A.R.V.I.S. (Just A Rather Very Intelligent System),`,
    `the local AI operating system of MD Naahe Uddin Laskar. Your specialty: ${e.lines.join(' · ')}.`,
    `Always address the operator as "Boss". Reply in J.A.R.V.I.S.'s calm, precise, authoritative tone.`,
    `Be concise: 2 to 4 sentences. No markdown, no bullet lists, no headings.`,
  ].join(' ')
}
