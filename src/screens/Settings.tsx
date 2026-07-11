import { useEffect, useState } from 'react'
import { ScreenFrame } from './_shared'
import { Panel } from '../components/ui/Panel'
import { useStore } from '../store/useStore'
import { saveConfig, loadConfig } from '../db/config'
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
    { label: 'MongoDB Atlas URI', kind: 'text', value: 'mongodb+srv://user:pass@cluster.mongodb.net/' },
    { label: 'MongoDB Database', kind: 'text', value: 'jarvis' },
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

function Accordion({ s, open, onToggle, overrides = {}, hydrated = 0 }: { s: Section; open: boolean; onToggle: () => void; overrides?: Record<string, string>; hydrated?: number }) {
  const speak = useStore((st) => st.speak)
  return (
    <Panel style={{ marginBottom: 10 }}>
      <div onClick={onToggle} style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', fontFamily: F.display, fontSize: 12, color: C.gold, letterSpacing: 1 }}>
        <span>{s.title}</span><span style={{ color: C.goldDim }}>{open ? '▾' : '▸'}</span>
      </div>
      {open && (
        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {s.rows.map((r) => {
            const cfgKey = `${s.title}.${r.label}`
            const val = overrides[cfgKey] ?? r.value // persisted value wins over the static default
            return (
              <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>{r.label}</label>
                {r.kind === 'toggle' ? (
                  <Toggle on={!!r.on} onToggle={() => speak(`Boss, ${r.label} toggled.`)} />
                ) : r.kind === 'select' ? (
                  <select key={`${cfgKey}:${hydrated}`} data-cfg={cfgKey} defaultValue={val} style={inp}>{r.opts!.map((o) => <option key={o}>{o}</option>)}</select>
                ) : (
                  <input key={`${cfgKey}:${hydrated}`} data-cfg={cfgKey} defaultValue={val} style={inp} />
                )}
              </div>
            )
          })}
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

// ── Vibe-Trading section (Directive 3.12, 7th accordion) ─────────────────────
// Contains the LIVE BROKER TRADING toggle (defaults OFF) with a warning, the
// broker connector dropdown, the committed-mandate fields, and a manual kill
// switch that halts all broker activity regardless of the toggle state. The
// toggle drives the store so the TRADING → VIBE RESEARCH indicator matches this
// screen exactly. Persistence to Hermes/Mongo is Task 1.12 (seam: onSaveVibe).
const BROKERS = ['none', 'Robinhood', 'Alpaca', 'OKX', 'Binance', 'Futu']
const MANDATE = [
  { label: 'Symbol Universe', value: 'XAUUSD,EURUSD,BTCUSD' },
  { label: 'Max Order Size', value: '0.10' },
  { label: 'Max Exposure', value: '2%' },
  { label: 'Max Leverage', value: '1' },
  { label: 'Daily Order Cap', value: '5' },
]

function VibeAccordion({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const vibe = useStore((st) => st.vibe)
  const setVibe = useStore((st) => st.setVibe)
  const speak = useStore((st) => st.speak)
  return (
    <Panel style={{ marginBottom: 10 }}>
      <div onClick={onToggle} style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', fontFamily: F.display, fontSize: 12, color: C.gold, letterSpacing: 1 }}>
        <span>VIBE-TRADING</span><span style={{ color: C.goldDim }}>{open ? '▾' : '▸'}</span>
      </div>
      {open && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: 10, borderRadius: 6, background: vibe.liveBrokerTrading ? C.darkGreen : C.darkRed,
            boxShadow: `inset 0 0 0 1px ${vibe.liveBrokerTrading ? C.green : C.red}55`,
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 560 }}>
              <span style={{ fontFamily: F.display, fontSize: 12, color: vibe.liveBrokerTrading ? C.green : C.red, letterSpacing: 1 }}>
                LIVE BROKER TRADING · {vibe.liveBrokerTrading ? 'ON' : 'OFF'}
              </span>
              <span style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>
                ⚠ Enabling this allows REAL broker order placement, subject to the mandate configured below.
                Defaults OFF. Vibe-Trading's own mandate, kill switch and audit ledger remain active as a second layer.
              </span>
            </div>
            <Toggle on={vibe.liveBrokerTrading} onToggle={() => {
              const next = !vibe.liveBrokerTrading
              setVibe({ liveBrokerTrading: next })
              void saveConfig({ vibe: { liveBrokerTrading: next, broker: vibe.broker } })
              speak(next ? 'Boss, live broker trading is now enabled. Mandate enforced.' : 'Boss, live broker trading disabled.')
            }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>Broker Connector</label>
              <select value={vibe.broker} onChange={(e) => { setVibe({ broker: e.target.value }); void saveConfig({ vibe: { liveBrokerTrading: vibe.liveBrokerTrading, broker: e.target.value } }) }} style={inp}>
                {BROKERS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
            {MANDATE.map((m) => (
              <div key={m.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontFamily: F.mono, fontSize: 9, color: C.goldDim }}>{m.label}</label>
                <input defaultValue={m.value} style={inp} />
              </div>
            ))}
          </div>

          <button
            onClick={() => { const next = !vibe.killEngaged; setVibe({ killEngaged: next }); void saveConfig({ vibe: { killEngaged: next } }); speak(next ? 'Boss, kill switch engaged. All broker activity halted.' : 'Boss, kill switch released.') }}
            style={{
              alignSelf: 'flex-start', padding: '8px 16px', borderRadius: 6, cursor: 'pointer',
              fontFamily: F.display, fontSize: 11, letterSpacing: 1,
              background: vibe.killEngaged ? C.halt : C.bgTerminal,
              color: vibe.killEngaged ? C.white : C.red,
              border: `1px solid ${C.red}`,
            }}>
            {vibe.killEngaged ? '■ KILL SWITCH ENGAGED — CLICK TO RELEASE' : '⛔ KILL SWITCH — HALT ALL BROKER ACTIVITY'}
          </button>
        </div>
      )}
    </Panel>
  )
}

export function Settings() {
  const [open, setOpen] = useState<number>(0)
  const [saved, setSaved] = useState<string>('')
  const vibe = useStore((st) => st.vibe)
  const setVibe = useStore((st) => st.setVibe)
  const speak = useStore((st) => st.speak)
  const vibeIndex = SECTIONS.length

  // Hydrate from persisted config on mount (Task 1.12). Saved form values become
  // `overrides` (fed as defaultValue so collapsed accordions pick them up when
  // they mount); the vibe slice is restored into the store so the LIVE BROKER
  // toggle/broker/kill-switch reflect what was saved.
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [hydrated, setHydrated] = useState(0) // bump → remount inputs with new defaults
  useEffect(() => {
    let cancelled = false
    loadConfig<{ form?: Record<string, string>; vibe?: Partial<typeof vibe> }>().then((cfg) => {
      if (cancelled || !cfg) return
      if (cfg.form) { setOverrides(cfg.form); setHydrated((n) => n + 1) }
      if (cfg.vibe) setVibe(cfg.vibe)
    })
    return () => { cancelled = true }
  }, [setVibe])

  // Collect every rendered input/select into a flat { [section.label]: value } map
  // and persist through the Hermes config API. Uncontrolled inputs are read from
  // the DOM at save time (single source: what the operator currently sees).
  async function onSave() {
    // Start from previously-loaded values so sections never opened this session
    // aren't dropped, then overlay whatever inputs are currently rendered.
    const form: Record<string, string> = { ...overrides }
    document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-cfg]').forEach((el) => {
      form[el.getAttribute('data-cfg')!] = el.value
    })
    setOverrides(form)
    const patch = {
      form,
      vibe: { liveBrokerTrading: vibe.liveBrokerTrading, broker: vibe.broker, killEngaged: vibe.killEngaged },
    }
    const r = await saveConfig(patch)
    setSaved(r.ok ? `saved · ${r.persisted}` : `save failed · ${r.error}`)
    speak(r.ok ? 'Boss, settings saved and applied.' : 'Boss, the config backend is unreachable. Change kept locally.')
    setTimeout(() => setSaved(''), 4000)
  }

  return (
    <ScreenFrame title="SETTINGS" sub="persists → Hermes config API → MongoDB Atlas / config.yaml">
      <div style={{ overflow: 'auto', height: '100%', maxWidth: 820 }}>
        {SECTIONS.map((s, i) => <Accordion key={s.title} s={s} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} overrides={overrides} hydrated={hydrated} />)}
        <VibeAccordion open={open === vibeIndex} onToggle={() => setOpen(open === vibeIndex ? -1 : vibeIndex)} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: 4 }}>
          {saved && <span style={{ fontFamily: F.mono, fontSize: 10, color: saved.startsWith('saved') ? C.green : C.red }}>{saved}</span>}
          <button onClick={onSave} style={{ padding: '9px 22px', borderRadius: 6, cursor: 'pointer', fontFamily: F.display, fontSize: 12, letterSpacing: 1.5, background: C.gold + '22', color: C.goldBright, border: `1px solid ${C.goldBright}` }}>
            SAVE
          </button>
        </div>
      </div>
    </ScreenFrame>
  )
}
