# J.A.R.V.I.S. — Just A Rather Very Intelligent System

> A complete local AI operating system for **MD Naahe Uddin Laskar** ("Boss"):
> a biologically-adaptive learning brain, a 10-profile multi-agent trading
> intelligence, a full PC-automation engine, and a cinematic 3D control room —
> unified over a NATS bus, running on localhost at zero subscription cost.

Built and verified on this machine: **Ryzen 5 5600G · 16GB · Node 24 · Python 3.13
· Hermes Agent v0.18.0 · Ollama 0.31.1 (qwen2.5:7b) · TradingView Desktop 3.2.0**.

---

## Quick start

```bash
# 1. install
npm install                        # frontend
cd server && npm install && cd ..  # backend (dotenv, nats)
pip install -r requirements.txt    # brain + voice (numpy required; rest optional)

# 2. configure (optional — sane defaults everywhere)
copy .env.example .env
copy .env.local.example .env.local

# 3. launch EVERYTHING (supervised)
node start.mjs
#    → http://localhost:3000
```

Or run just the dashboard: `npm run dev`. It runs fully on its in-browser
simulation and **auto-upgrades to live data** the moment the bus
(`node server/bus.mjs`) is up — no code change.

---

## Architecture (three layers, closed loop)

```
        ┌────────────────────── NATS bus :4222 ──────────────────────┐
        │                                                            │
  ┌─────┴─────┐   jarvis.brain.state      ┌──────────────────────┐   │
  │ BIOLOGICAL│──────────────────────────▶│  3D CONTROL ROOM     │   │
  │  BRAIN    │   jarvis.cognitive.query  │  React Three Fiber   │   │
  │ (Python)  │◀─────────┐                │  :3000 · 9 screens   │   │
  └─────┬─────┘          │                └──────────┬───────────┘   │
        │ R-STDP reward  │ answer                    │ commands       │
        │                │                           ▼                │
  ┌─────┴──────────────────────────────────────────────────────┐    │
  │ HERMES ORCHESTRATOR :3002 — 10 isolated profiles           │    │
  │ MARKET→STRATEGY→BACKTEST(≥80%)→VALIDATOR→PINESCRIPT→        │    │
  │ BREAKDOWN→TRADEREPORT  ⇒ jarvis.signal.confirmed           │────┘
  │ LLM router → Ollama  |  or your real `hermes` binary        │
  └───┬───────────┬───────────┬───────────┬────────────────────┘
      ▼           ▼           ▼           ▼
  PC :3003   TradingView   Chatterbox   Whisper
  files/term  MCP :3001    TTS :5002    STT :5003
  screenshot  (real app)   (voice)      (wake word)
```

### The nine ports (spec)
| Port | Service | File |
|---|---|---|
| 3000 | React Three Fiber frontend | `src/` |
| 3001 | TradingView MCP bridge | `server/tradingview/mcp.mjs` |
| 3002 | Hermes orchestration daemon | `server/hermes/daemon.mjs` |
| 3003 | PC control server | `server/pc/server.mjs` |
| 4222 | NATS message bus | `server/bus.mjs` (+ real nats-server) |
| 5002 | Chatterbox voice | `servers/voice/chatterbox_server.py` |
| 5003 | Whisper STT | `servers/voice/whisper_server.py` |
| 8787 | Bus↔browser WebSocket | `server/bus.mjs` |
| 27124 | Obsidian Local REST | `server/obsidian/client.mjs` (external plugin) |

---

## The Biological Adaptive Brain (`brain/`)

A real CPU spiking neural network in NumPy — **not** a mockup:

- **Leaky Integrate-and-Fire** neurons with **four dendritic compartments**
  (apical-distal ×2.5, apical-proximal ×2.5, basal, perisomatic), 80/20 exc/inh.
- **All six learning rules every step**: STDP · eligibility traces · BCM
  metaplasticity (per-neuron sliding θ) · 4-channel neuromodulation
  (dopamine/ACh/norepinephrine/serotonin) · synaptic scaling · R-STDP.
- **15 regions** wired in the closed cortical loop (`config.PATHWAYS`), incl.
  global-workspace ignition, ACC prediction-error, concept-layer k-WTA.
- **5 developmental phases** Infant→Mature with the spec's plasticity multipliers
  and adolescent pruning.
- **Cognitive-action channel**: sustained prediction error on an unrecognized
  pattern → `jarvis.cognitive.query` → Hermes answers → injected back as sensory
  input and learned (reduces future LLM calls).
- **Checkpoints** every 1,000 steps to the HDD; resumes automatically.

Scale is proportional and scale-invariant. `JARVIS_BRAIN_SCALE=0.02` ≈ 23k neurons
(interactive on your CPU); raise toward `1.0` for the full 1,156,800-neuron target
as hardware allows. Verified: 11k neurons / 871k synapses ran the full step loop.

```bash
JARVIS_BRAIN_SCALE=0.03 python -m brain.run
```

---

## The 10 Hermes profiles (`server/hermes/`, `profiles/`)

Generated on disk as **fully isolated** instances (own `config.yaml`, `SOUL.md`,
`memory/`, `skills/`, `sessions/`): CORE, MARKET, STRATEGY, BACKTEST, VALIDATOR,
PINESCRIPT, TRADEREPORT, NEWS, BREAKDOWN, PC. The orchestrator runs the full
8-agent consensus pipeline with the spec's money-management rules enforced
(risk ≤2%, RR ≥1.5, ≤3 open, 5% daily-loss halt, ≥80% backtest gate with a
revision loop). `JARVIS-TRADEREPORT` is the single source of truth for the LIVE
SIGNAL panel.

**Two reasoning backends:**
- **Ollama direct** (default) — router tiers tasks across GLM-5.2 / Hermes-4 /
  Gemma4 (falls back to your installed `qwen2.5:7b` until you pull the others).
- **Your real Hermes Agent** — set `USE_HERMES_CLI=1` to route each profile
  through the installed `hermes -z` binary (full tool loop + per-profile memory).
  Set `NOTIFY_TARGET=telegram` to mirror confirmed signals to your phone via your
  existing Hermes gateway.

---

## Using YOUR installed tools

Auto-detected in `server/integrations.mjs` (override via `.env`):

- **Hermes Agent v0.18.0** — `USE_HERMES_CLI=1`. Optionally create matching
  profiles so each agent keeps isolated memory:
  `hermes profile create JARVIS-MARKET` … (else all use your default profile).
- **Ollama** — already wired. For the full spec: `ollama pull glm-5.2:cloud`,
  `ollama pull hermes3`, `ollama pull gemma2`, then set `MODEL_GLM/HERMES/GEMMA`.
- **TradingView Desktop** (UWP, no API) — driven via Hermes' `computer_use`
  toolset. `TV_COMPUTER_USE=1` makes `JARVIS-TRADEREPORT` actually launch/focus
  the app and draw entry/TP/SL lines + apply PineScript. First run once:
  `hermes computer-use install`.
- **Obsidian** — enable the *Local REST API* plugin, put its key in
  `OBSIDIAN_API_KEY`; notes flow into the `JARVIS/…` vault structure.
- **Supabase** — run `supabase/schema.sql`, set the URL/keys; realtime pushes
  every signal to the dashboard.

---

## The 3D control room (`src/`)

Nine full-screen views (sidebar-routed, persistent miniature orb + status bar):

**HOME** cinematic control room — glass orb + procedural glowing golden brain +
3 torus halos, 10 radial hex profile nodes + gold spiderweb, BRAIN DASHBOARD,
CONTEXT FABRIC, **LIVE SIGNAL**, NEXT ENTRY POINT (confidence arc), WORKER LANES,
OUTPUT PANEL · **TRADING** 60/40 chart + structure/strategy/PineScript ·
**SIGNALS** filterable Supabase table · **PERFORMANCE** equity/donut/monthly/stats
· **FILES** dual-drive explorer + NL command bar · **TERMINAL** live shell +
quick-commands · **RESEARCH** vault + 3D knowledge graph + markdown editor ·
**BRAIN** 3D 15-region view + neuromodulator traces + phase timeline + concepts ·
**SETTINGS** 6 accordion sections.

Cinematic layer: bloom, chromatic aberration, vignette, film-grain scanlines, and
spec-accurate state changes (voice ring-surge, signal-confirmed green shift, risk
amber, daily-halt dark-red). Press **`/`** or the 🎙 button for voice commands
("go to brain", "analyze XAUUSD", "halt").

Colors/typography are the spec's canonical tokens (`src/theme.ts`): navy `#080D1A`,
gold `#C9A84C`/`#FFD700`, cyan `#00BFFF`, green `#39FF14`, red `#FF4444`,
Orbitron + IBM Plex Mono.

---

## What runs out-of-the-box vs. what needs your setup

| Works immediately | Needs your one-time setup |
|---|---|
| Full 3D dashboard (all 9 screens, animated) | Pulling `glm-5.2:cloud`/`hermes3`/`gemma2` for full model tiers |
| Biological brain (NumPy) | Installing `nats-server` for the real broker (else file/in-proc bus) |
| Hermes consensus pipeline + confirmed signals | Supabase keys (schema provided) |
| PC control — real files/terminal/screenshot | Obsidian REST key |
| TradingView app launch + dry-run draw | `TV_COMPUTER_USE=1` + `hermes computer-use install` for real chart writes |
| Voice via Windows SAPI fallback | `chatterbox-tts` + 10–30s sample for the cloned voice; `faster-whisper` for STT |

Nothing is faked silently: every server logs its real backend and degrades with a
printed hint.

---

## Safety

`ALLOW_DESTRUCTIVE=0` by default — JARVIS-PC will not delete/overwrite files until
you opt in. `TV_COMPUTER_USE=0` keeps chart writes as dry-runs until you enable
real desktop control. The daily-loss halt and news-guard are enforced in the
orchestrator regardless of model backend.
