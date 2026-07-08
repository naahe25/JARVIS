import { useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { C, F } from '../theme'

type Section = { title: string; rows: { label: string; kind: 'text' | 'toggle' | 'select'; value?: string; opts?: string[]; on?: boolean }[] }

const SECTIONS: Section[] = [
  { title: 'MODEL SETTINGS', rows: [
    { label: 'Reasoning Backend', kind: 'select', opts: ['HERMES AGENT'], value: 'HERMES AGENT' },
    { label: 'Hermes Model', kind: 'text', value: '(hermes default)' },
    { label: 'Hermes Daemon URL', kind: 'text', value: 'http://localhost:3002' },
    { label: 'Context Window', kind: 'text', value: '1,000,000' },
  ] },
  { title: 'TRADING SETTINGS', rows: [
    { label: 'Account Balance', kind: 'text', value: '10000' },
    { label: 'Max Risk / Trade %', kind: 'text', value: '2' },
    { label: 'Min Reward:Risk', kind: 'text', value: '1.5' },
    { label: 'Max Open Positions', kind: 'text', value: '3' },
    { label: 'Daily Loss Halt %', kind: 'text', value: '5' },
    { label: 'Min Backtest Accuracy %', kind: 'text', value: '80' },
  ] },
  { title: 'VOICE SETTINGS', rows: [
    { label: 'Chatterbox Voice Sample', kind: 'text', value: 'jarvis_voice_22s.wav' },
    { label: 'Speaking Rate', kind: 'text', value: '0.95' },
    { label: 'Whisper Model', kind: 'select', opts: ['tiny', 'base', 'small', 'medium'], value: 'base' },
    { label: 'Wake Word Detection', kind: 'toggle', on: true },
  ] },
  { title: 'DATABASE SETTINGS', rows: [
    { label: 'Supabase URL (self-hosted)', kind: 'text', value: 'http://127.0.0.1:54321' },
    { label: 'Supabase Anon Key', kind: 'text', value: '••••••••••••' },
    { label: 'Obsidian Vault Path', kind: 'text', value: 'D:\\ObsidianVault' },
    { label: 'HDD Checkpoint Path', kind: 'text', value: 'D:\\BrainState' },
  ] },
  { title: 'GENETIC LEARNING LIMITS', rows: [
    { label: 'Population Size', kind: 'text', value: '200' },
    { label: 'Tournament k', kind: 'text', value: '4' },
    { label: 'Crossover Pc', kind: 'text', value: '0.80' },
    { label: 'Elite Fraction %', kind: 'text', value: '5' },
    { label: 'Mutation Pm (min)', kind: 'text', value: '0.01' },
    { label: 'Mutation Pm (max)', kind: 'text', value: '0.35' },
    { label: 'Mutation Sigma', kind: 'text', value: '0.12' },
    { label: 'Max Generations (0=∞)', kind: 'text', value: '0' },
    { label: 'Fitness', kind: 'text', value: 'WinRate × ProfitFactor − MaxDrawdown' },
    { label: 'GLE Engine', kind: 'toggle', on: true },
  ] },
  { title: 'NOTIFICATION SETTINGS', rows: [
    { label: 'Telegram', kind: 'toggle', on: true },
    { label: 'Slack', kind: 'toggle', on: false },
    { label: 'Discord', kind: 'toggle', on: false },
    { label: 'WhatsApp', kind: 'toggle', on: true },
  ] },
  { title: 'BRAIN SETTINGS', rows: [
    { label: 'Current Phase', kind: 'text', value: 'JUVENILE' },
    { label: 'Base Plasticity ×', kind: 'text', value: '0.48' },
    { label: 'STDP', kind: 'toggle', on: true },
    { label: 'Neuromodulation', kind: 'toggle', on: true },
    { label: 'Synaptic Scaling', kind: 'toggle', on: true },
  ] },
]

function Accordion({ s, open, onToggle }: { s: Section; open: boolean; onToggle: () => void }) {
  const speak = useStore((st) => st.speak)
  return (
    <Panel style={{ marginBottom: 10 }}>
      <div onClick={onToggle} style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', fontFamily: F.display, fontSize: 12, color: C.gold, letterSpacing: 1 }}>
        <span>{s.title}</span><span style={{ color: C.goldDim }}>{open ? '▾' : '▸'}</span>
      </div>
      {open && (
        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {s.rows.map((r) => (
            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>{r.label}</label>
              {r.kind === 'toggle' ? (
                <Toggle on={!!r.on} onToggle={() => speak(`Boss, ${r.label} toggled.`)} />
              ) : r.kind === 'select' ? (
                <select defaultValue={r.value} style={inp}>{r.opts!.map((o) => <option key={o}>{o}</option>)}</select>
              ) : (
                <input defaultValue={r.value} style={inp} />
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const [v, setV] = useState(on)
  return (
    <div onClick={() => { setV(!v); onToggle() }} style={{ width: 44, height: 22, borderRadius: 11, background: v ? C.gold + '44' : '#1a2030', boxShadow: `inset 0 0 0 1px ${v ? C.gold : C.goldBorder}`, cursor: 'pointer', position: 'relative', transition: 'all .2s' }}>
      <div style={{ position: 'absolute', top: 2, left: v ? 24 : 2, width: 18, height: 18, borderRadius: '50%', background: v ? C.goldBright : C.goldDim, boxShadow: v ? `0 0 8px ${C.goldBright}` : 'none', transition: 'all .2s' }} />
    </div>
  )
}

const inp: React.CSSProperties = { background: C.bgTerminal, border: `1px solid ${C.goldBorder}`, borderRadius: 5, padding: '6px 8px', color: C.white, fontFamily: F.mono, fontSize: 10, outline: 'none' }

export function Settings() {
  const [open, setOpen] = useState<number>(0)
  return (
    <ScreenFrame title="SETTINGS" sub="persists → JARVIS-CORE config.yaml">
      <div style={{ overflow: 'auto', height: '100%', maxWidth: 820 }}>
        {SECTIONS.map((s, i) => <Accordion key={s.title} s={s} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />)}
      </div>
    </ScreenFrame>
  )
}
