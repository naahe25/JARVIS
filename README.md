# J.A.R.V.I.S. — Just A Rather Very Intelligent System

> A cinematic React Three Fiber control room for **MD Naahe Uddin Laskar** — the visual + interaction layer of a localhost personal AI OS. Golden brain in a glass orb, ten radial Hermes profile nodes, nine full-screen views, all driven live by an in-browser biologically-inspired simulation engine.

```bash
npm install
npm run dev        # → http://localhost:3000
```

Then press **`/`** (or click the 🎙 button) and try: `go to brain`, `analyze XAUUSD`, `halt`, `resume`, `go to signals`.

---

## What is live right now (no backend required)

Everything you can *see* runs today, animated by `src/sim/engine.ts`:

| Element | Behaviour |
|---|---|
| **Central orb** | Glass sphere + procedural emissive-gold brain (noise-displaced, sulci/fissure), 3 tilted torus halos, rotates 0.05 rad/s. Emissive intensity is modulated live by neuromodulator levels; surges on voice; turns **green** on signal-confirmed, **dark red** on halt. |
| **10 hex profile nodes** | Radial ring at 36° intervals, CORE at 12 o'clock, gold spiderweb, per-node status dots + activity flicker. |
| **BRAIN DASHBOARD** | Live Dopamine/ACh (gold), Norepinephrine (cyan), Serotonin (amber) bars, developmental phase + plasticity, top-5 concepts, prediction-error trace. |
| **CONTEXT FABRIC** | 18-subsystem pill grid, active states highlighted. |
| **LIVE SIGNAL** | Full lifecycle — AWAITING → MONITORING → TP/SL HIT (green/red border flash) → reset. BUY/SELL pill, ENTRY/TP/SL, R:R, accuracy, confidence bar, timestamp. |
| **NEXT ENTRY POINT** | SVG confidence arc filling 0→100; pulses + announces at ≥75%. |
| **WORKER LANES / OUTPUT** | Six lanes; 20-line event log (agent = gold, brain = cyan). |
| **Status bar** | Symbol/price, model-tier dots, NATS "Syncing", brain step counter, phase, Chatterbox waveform. |
| **9 screens** | HOME · TRADING · SIGNALS · PERFORMANCE · FILES · TERMINAL · RESEARCH · BRAIN · SETTINGS — each per the spec. Non-HOME screens keep a miniaturized orb top-left. |
| **Voice** | Uses the browser SpeechSynthesis API as a stand-in for Chatterbox, always opening with "Boss,". |

## Tech
Vite · React 18 · TypeScript · three / @react-three/fiber / drei / postprocessing (Bloom + chromatic aberration + vignette) · zustand (the client-side "NATS bus") · framer-motion · Orbitron + IBM Plex Mono.

## Structure
```
src/
  theme.ts                 design tokens, 10 profiles, phases, nav
  store/useStore.ts        zustand store — the in-app bus (jarvis.* topics)
  sim/engine.ts            rAF loop: brain + neuromods + concepts + signal FSM
  components/
    three/{Scene,Orb,Brain}.tsx     canvas, glass orb, procedural brain
    HexRing.tsx                     10 profile nodes + spiderweb
    panels/*                        every HUD panel
    layout/{Sidebar,StatusBar,Shell,CommandBar}.tsx
    ui/{Panel,Bits,Spark}.tsx       shared primitives
  screens/*                one file per full-screen view
server/index.mjs           dependency-free WS/HTTP bus bridge (scaffold)
```

---

## Wiring the real backend

The prompt specifies a full localhost stack. Those pieces need **your** hardware, model weights and accounts — they can't be trained/run from a code generator. The UI is built to swap the simulation for real streams with minimal change: everything flows through the zustand store, so a real feed just calls the same setters.

`server/index.mjs` already mirrors the NATS subject shape. To go live, in `src/sim/engine.ts` open a socket and map messages onto the store instead of (or alongside) the synthetic loop:

```ts
const ws = new WebSocket('ws://localhost:8787')
ws.onmessage = (e) => {
  const { subject, payload } = JSON.parse(e.data)
  const s = useStore.getState()
  if (subject === 'jarvis.brain.step') s.setBrain({ step: payload.step })
  if (subject === 'jarvis.signal.confirmed') s.setSignal(/* map payload */)
}
```

| Spec service | Port | How to connect |
|---|---|---|
| **Ollama** (GLM-5.2 cloud / Hermes-4 14B / Gemma4 12B) | 11434 | `ollama run glm-5.2:cloud`; route in the Hermes daemon, publish tokens to the bus. |
| **Hermes daemon** (10 profiles) | 3002 | `hermes mcp serve`; each profile publishes to `jarvis.<profile>.*`. |
| **NATS bus** | 4222 | Subscribe in `server/index.mjs`, re-broadcast to the browser socket. |
| **Supabase** | — | Use `@supabase/supabase-js` realtime; push `trade_signals` changes to `jarvis.signal.*` and the SIGNALS/PERFORMANCE screens. |
| **Python brain sim** | — | Stream `neuromod_history` + step + phase from checkpoints on the HDD into `jarvis.brain.*`. |
| **Chatterbox voice** | 5002 | Replace `useStore.speak()`'s SpeechSynthesis call with a POST to the Chatterbox HTTP endpoint. |
| **Whisper STT** | 5003 | Feed transcripts into `CommandBar.run()`. |
| **TradingView MCP** | 3001 | Mirror the desktop chart into the TRADING screen; draw levels via the MCP bridge. |
| **Obsidian Local REST** | 27124 | Back the RESEARCH screen vault tree/editor with real notes. |

### Money-management guarantees (enforce server-side too)
Max risk/trade 2% · min R:R 1.5 · max 3 open positions · 5% daily-loss halt · reject strategies < 80% backtest accuracy. The UI surfaces these; the Hermes layer + ACC region must enforce them.

---

*Built as the operator-facing layer. Prime directive: academic mastery, TU9 (TU Munich) admission, research publication in steganography / adversarial ML / satellite image classification, systematic trading, and lifting the family's quality of life.*
