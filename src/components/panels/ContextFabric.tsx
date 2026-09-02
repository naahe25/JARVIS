import { Panel } from '../ui/Panel'
import { Pill } from '../ui/Bits'
import { C, F } from '../../theme'

// Directive 3.4 — the exact CONTEXT FABRIC pill list (v2, Vibe-Trading fusion).
const ROWS: { label: string; active?: boolean }[][] = [
  [{ label: 'DEEPSEEK-R1', active: true }, { label: 'GPT-OSS-120B', active: true }, { label: 'QWEN2.5-CODER-32B', active: true }, { label: 'GPT-5.6-TERRA' }, { label: 'ORNITH 1.0 9B · OFFLINE' }],
  [{ label: 'TRADINGVIEW MCP', active: true }, { label: 'VIBE-TRADING MCP' }],
  [{ label: 'OBSIDIAN VAULT', active: true }, { label: 'GRAPHIFYY' }, { label: 'MONGODB ATLAS' }],
  [{ label: 'FOREX FACTORY', active: true }, { label: 'CHATTERBOX VOICE', active: true }, { label: 'WHISPER STT' }],
  [{ label: 'NATS BUS', active: true }, { label: '⬡ BRAIN SIM', active: true }, { label: 'GENETIC ENGINE', active: true }],
  [{ label: 'FILE SYSTEM', active: true }, { label: 'BROWSER' }, { label: 'TERMINAL', active: true }],
  [{ label: 'TELEGRAM', active: true }, { label: 'SLACK' }, { label: 'DISCORD' }, { label: 'WHATSAPP' }],
]

export function ContextFabric() {
  return (
    <Panel
      title="Context Fabric"
      labelSize={12}
      coord="Y+150"
      right={<span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>22 SUBSYSTEMS</span>}
      style={{ width: 300 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {ROWS.map((row, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {row.map((p) => (
              <Pill key={p.label} active={p.active} color={p.active ? C.goldBright : C.gold}>{p.label}</Pill>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  )
}
