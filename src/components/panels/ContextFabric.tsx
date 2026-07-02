import { Panel } from '../ui/Panel'
import { Pill } from '../ui/Bits'
import { C, F } from '../../theme'

const ROWS: { label: string; active?: boolean }[][] = [
  [{ label: 'GLM-5.2 CLOUD', active: true }, { label: 'HERMES 4 LOCAL', active: true }, { label: 'GEMMA4 LOCAL' }],
  [{ label: 'TRADINGVIEW MCP', active: true }, { label: 'OBSIDIAN VAULT', active: true }],
  [{ label: 'SUPABASE', active: true }, { label: 'FOREX FACTORY', active: true }, { label: 'CHATTERBOX VOICE', active: true }],
  [{ label: 'WHISPER STT' }, { label: 'NATS BUS', active: true }, { label: '⬡ BRAIN SIM', active: true }],
  [{ label: 'FILE SYSTEM', active: true }, { label: 'BROWSER' }, { label: 'TERMINAL', active: true }],
  [{ label: 'TELEGRAM', active: true }, { label: 'SLACK' }, { label: 'DISCORD' }, { label: 'WHATSAPP' }],
]

export function ContextFabric() {
  return (
    <Panel
      title="Context Fabric"
      labelSize={12}
      coord="Y+150"
      right={<span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>18 SUBSYSTEMS</span>}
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
