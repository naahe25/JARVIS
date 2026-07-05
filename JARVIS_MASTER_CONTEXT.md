# JARVIS_MASTER_CONTEXT.md

> **Single source of truth for any agent session. READ THIS FIRST. UPDATE IT
> BEFORE ENDING ANY TURN (RULE 0).** It holds: the complete production directive
> (what we planned, A–Z), what is completed, what is blocked, and the exact next
> steps. If you are a new agent session, everything you need is here.
>
> Last updated: 2026-07-06 · Backend: **Hermes Agent** (primary) · Ollama (fallback)

---

## 0. Operator & identity

- **Operator:** MD Naahe Uddin Laskar — addressed as **"Boss"** at the start of every
  spoken/written response.
- **Persona:** J.A.R.V.I.S. (Just A Rather Very Intelligent System) — calm,
  authoritative, anticipatory. Full autonomous access to the PC; execute precisely.
- **Hardware:** Ryzen 5 5600G (6c/12t, Vega iGPU — **no dedicated GPU**), 16GB DDR4,
  256GB SSD (OS/servers), 500GB HDD (model weights, Obsidian, Supabase, brain state).
  Inference via **Ollama** (installed baseline: `qwen2.5:7b`).
- **Prime directive / operator goals:** academic mastery; German Master's at TU9
  (incl. TU Munich); research publication (arXiv/ResearchGate — steganography,
  sound-to-image AES-256 cryptography, adversarial ML); profitable systematic
  trading; improving the family's quality of life. Anticipate needs, act autonomously.

---

## 1. Project overview

A local-first AI operating system, zero subscription cost, four pillars:

1. **Biological adaptive brain** — real NumPy spiking neural net (`brain/`), scale-invariant.
2. **10-profile Hermes multi-agent trading stack** over a NATS bus (`server/`, `profiles/`).
3. **PC-automation engine** — files, terminal, screenshot, TradingView, Obsidian.
4. **Cinematic 3D control room** — React Three Fiber frontend (`src/`).

**Toolchain (verified 2026-07-05):** Node v24.7.0, npm 11.15.0, Python 3.13.7,
Ollama 0.31.1, Vite 5.4. `node_modules` installed (root + server). Playwright 1.61.1
available via npx (used for headless render verification).

**Ports (spec):** 3000 frontend · 3001 TradingView MCP · 3002 Hermes daemon ·
3003 PC control · 4222 NATS · 5002 Chatterbox TTS · 5003 Whisper STT ·
8787 bus↔browser WS · 27124 Obsidian REST.

---

## 2. THE COMPLETE JARVIS PRODUCTION DIRECTIVE (A–Z master plan)

### RULE 0 — Mandatory context management (non-negotiable)
Every time code is written/modified or a task completes, read and update THIS file:
Project Overview, Completed Steps (Changelog), Next Immediate Steps. Keep it perfect
so a fresh session has 100% context.

### PHASE 1 — Immediate engineering tasks (12)
1. **Database & Knowledge Base:** create a Supabase DB (guide operator, get keys),
   install Obsidian + enable Graph View, integrate both.
2. **Global error resolution:** run the project, fix every terminal error.
3. **Hardware environment init:** `ollama pull glm-5.2:cloud hermes3 gemma2`; install
   `nats-server`; add Supabase/Obsidian keys to env; set `TV_COMPUTER_USE=1` and
   `JARVIS_BRAIN_SCALE=1.15M`; operator drops a 10–30s voice sample in `servers/voice/`.
4. **Voice activation & hardware check:** open on wake word "JARVIS"; verify mic is
   connected & receiving sound, else clear error.
5. **Live AI connection:** connect text + voice input directly to the AI models so it
   actively processes commands and replies (currently demo-like).
6. **Obsidian PC scan:** script to scan the whole PC, extract context, build a full
   Knowledge Graph in Obsidian.
7. **Slack multi-agent comms:** integrate Slack API so internal agents communicate and
   the operator can see their thought processes and talk to them.
8. **UI core update:** update the main UI core circle to match refs in
   `C:\Users\NAAHE\OneDrive\OneDrive\Pictures\J.A.R.V.I.S_UI`.
   → **SUPERSEDED by operator pivot** to the Solar-System UI (see §5).
9. **Live TradingView integration:** fetch/show the live interactive TradingView chart
   via MCP; operator can choose the market.
10. **Eradicate all demo data:** purge mock data across Trading/Signals/all tabs; write
    backend for 100% real analysis, live signals, authentic operational data.
11. **Settings persistence:** SETTINGS "Save" must write to DB/config and update app state.
12. **Self-update (self-evolution):** JARVIS can write/edit its own codebase using the
    AI models when the operator requests a new feature.

### PHASE 2 — Core architecture & identity
- **Layer 1 — Biological adaptive brain:** spiking NN on HDD (Python/NumPy). Spec target
  1,156,800 neurons / 15 regions / 1.5B synapses. Learning rules simultaneously: STDP,
  eligibility traces, BCM metaplasticity, neuromodulation (dopamine/ACh/norepinephrine/
  serotonin), synaptic scaling, R-STDP. 15 regions: Brainstem, Reflex Arc, Sensory Cortex,
  Motor Cortex, Cerebellum, Association Cortex, Predictive Layer, Working Memory, Feature
  Layer, Concept Layer, Meta Controller, Pattern Separator, Global Workspace, ACC,
  Frontoinsular Cortex. Closed sensorimotor loop runs continuously.
- **Layer 1b — Genetic Learning Engine (GLE)** *(roadmap addition 2026-07-05):* a parallel
  evolutionary layer (async, secondary HDD) optimizing strategy hyper-parameters, PineScript
  source blocks, and SNN synaptic pathway weights. Population = 200 chromosomes; each
  generation: Tournament Selection (k=4), Uniform Crossover (Pc=0.8), Adaptive Mutation
  (Pm scales inversely with fitness convergence). Fitness = (WinRate × ProfitFactor) −
  MaxDrawdown. Top-5% elitism pushed back to Supabase + Obsidian; evolves logic offline over
  long cycles. Surfaces in the **BRAIN** screen (generation charts) and **SETTINGS** (genetic
  learning limits). **JARVIS-VALIDATOR** runs fitness tracking with the GLE. NOT yet built —
  `brain/genetic/` engine + Supabase `chromosomes` table + BRAIN charts are future work.
- **Layer 2 — LLM agent stack:** **Hermes Agent is the PRIMARY reasoning backend** (operator
  chat, text + voice — routed via the daemon bridge, most-powerful Hermes model). Spec model
  tiers behind it: GLM-5.2 (heavy), Hermes 4 14B (structured tool calls), Gemma4 12B (fast).
  Ollama (`qwen2.5:7b`) is the automatic fallback only.
- **Layer 3 — Hermes multi-profile orchestration (NATS :4222), 10 isolated profiles:**
  1. **JARVIS-CORE** operator-facing master (calm, authoritative).
  2. **JARVIS-MARKET** multi-TF analysis, draws levels on TradingView via MCP.
  3. **JARVIS-STRATEGY** rules: max risk 2%, min R:R 1.5, max 3 trades, 5% daily-loss cap.
  4. **JARVIS-BACKTEST** 300+ trades, rejects win rate < 80%.
  5. **JARVIS-VALIDATOR** cross-validate via Monte-Carlo.
  6. **JARVIS-PINESCRIPT** generate/apply PineScript v5.
  7. **JARVIS-TRADEREPORT** publishes confirmed signals to `jarvis.signal.confirmed`.
  8. **JARVIS-NEWS** Forex Factory monitoring; blocks trades near high-impact events.
  9. **JARVIS-BREAKDOWN** plain-language strategy explanations.
  10. **JARVIS-PC** PC control (Puppeteer, robotjs, Obsidian API, terminal exec).

### PHASE 3 — 3D control room & UI spec (React Three Fiber)
- **Colors:** bg `#080D1A`, sidebar `#060A14`, gold `#FFD700`, muted gold `#6B6040`,
  brain gold `#C9A84C`, cyan `#00BFFF`, green `#39FF14`, red `#FF4444`. Fonts: Orbitron
  (display) + IBM Plex Mono. Tokens in `src/theme.ts`.
- **Sidebar:** HOME, TRADING, SIGNALS, PERFORMANCE, FILES, TERMINAL, RESEARCH, BRAIN,
  SETTINGS. (We ADDED **DECK** after HOME — see §5.)
- **HOME (original spec):** 280px glass orb + golden brain + 3 torus rings; 10 hex profile
  nodes on gold spiderweb; BRAIN DASHBOARD (left), CONTEXT FABRIC (top-right), LIVE SIGNAL
  (right, Supabase realtime, no demo data), NEXT ENTRY POINT, WORKER LANES (bottom),
  OUTPUT PANEL (bottom-right, 20 logs), status bar. → **REDESIGNED to Solar-System (§5).**
- **Other screens (all functional, zero demo data):** TRADING (60% live TV MCP mirror /
  40% structure+strategy+PineScript); SIGNALS (Supabase log ACTIVE/TP/SL); PERFORMANCE
  (equity curve, TP/SL donut, monthly bars); FILES (dual-pane SSD/HDD + NL command bar);
  TERMINAL (persistent shell via JARVIS-PC); RESEARCH (Obsidian vault + markdown editor +
  3D force graph); BRAIN (15-region 3D + neuromod traces + phase timeline + concepts);
  SETTINGS (Models, Trading Rules, Voice, Database, Notifications, Brain — Save persists).

---

## 3. Reality-check notes (do NOT overstate — engineering truth)

- **Model tags are partly aspirational.** `glm-5.2:cloud` (744B), `Gemma4 12B`,
  `Hermes 4 14B` must be verified against `ollama` / Ollama-cloud before pulling — some
  tags likely don't exist. Installed baseline: `qwen2.5:7b`; the router falls back to it.
- **1.15M neurons / 1.5B synapses live is NOT RAM-feasible on 16GB.** The brain is
  scale-invariant via `JARVIS_BRAIN_SCALE`; verified at ~11k–23k neurons. `1.15M` as a raw
  env value is a label, not a runnable scale — raise scale toward 1.0 only as RAM allows.
- **Self-evolution (self-rewriting code)** and **full-PC scan → knowledge graph** are
  powerful but high-risk; build with explicit scope + guardrails, not as first moves.
- **No dedicated GPU** (Vega iGPU) — keep 3D/shaders moderate; cap dpr, watch bloom/trails.
- Report nothing "done" without a verification command + observed output.

---

## 4. Current state / what runs

- `tsc --noEmit` clean · `vite build` clean · dev server serves HTTP 200.
- Frontend runs on the in-browser simulation (`src/sim/`) and is designed to auto-upgrade
  to live data when the bus (`server/bus.mjs`) connects (WS :8787).
- **NOT yet configured:** Supabase keys, Obsidian REST key, cloned-voice sample, full model
  tiers (glm/hermes3/gemma2 not pulled), `nats-server` binary.

### Per-task status (Phase 1)
| # | Task | Status |
|---|---|---|
| 1 | Supabase + Obsidian | **BLOCKED on operator** (account/keys, install) |
| 2 | Global error resolution | **Green** — tsc/build clean; runtime errors = only expected `:8787` bus WS refusal in dev |
| 3 | Hardware env init | **BLOCKED/partial** — verify model tags before pulling; nats-server not installed |
| 4 | Voice activation + mic check | **DONE (browser-native)** — wake word "JARVIS" via Web Speech API + real mic-level check; verified build + fallback. Live speech = operator-confirmed |
| 5 | Live AI connection | **DONE** — text+voice → **Hermes Agent** (primary, daemon bridge) → summoned-agent HUD; Ollama auto-fallback. Bridge routing verified; live Hermes reply = operator-confirmed |
| 6 | Obsidian PC scan | TODO (needs Obsidian) |
| 7 | Slack multi-agent comms | TODO |
| 8 | UI core update | **DONE, superseded** → Solar-System UI (§5) |
| 9 | Live TradingView | TODO (MCP) |
| 10 | Eradicate demo data | TODO (needs Supabase for real data) |
| 11 | Settings persistence | TODO |
| 12 | Self-update / self-evolution | TODO (guardrails first) |

---

## 5. Completed Steps (Changelog)

- **2026-07-05** — Session start. Audited ground truth: toolchain versions, installed deps;
  `tsc --noEmit` clean; mapped source tree; created this context file (RULE 0).

- **2026-07-05** — **HOME redesigned into a Solar-System UI** (operator pivot; supersedes
  task #8 and the original HOME orb spec).
  - New `src/solar.ts` — shared config for the 9 agent-planets + sun (colour, orbit radius,
    size, speed, inclination, phase, ring flag, role lines, canned voice line).
  - New `src/components/three/SolarSystem.tsx` — the scene:
    - `Sun` (JARVIS-CORE): animated fbm-noise **plasma GLSL shader** (`SUN_VERT`/`SUN_FRAG`)
      + 2 corona sprites + point light; dims & recedes when an agent is summoned.
    - `Planet`: inclined-ellipse orbit, sun-lit + self-emissive, glow sprite, optional ring
      (MARKET, PINESCRIPT), billboard label. **Click → fly-to-front focus**: lerp
      orbit→`STAGE`, grow to a uniform stage size, others dim (spotlight), labels hidden.
    - `OrbitPath` faint ellipses; `CameraRig` tilted 3/4 mouse-parallax; `Stars`+`Sparkles`;
      Bloom + ChromaticAberration + Vignette. `onPointerMissed`/RELEASE clears focus.
  - Store: added `activeAgent` + `setActiveAgent(id|null)` (drives focus; ready for
    voice/AI). DEV-only `window.jarvis` hook to script the store from console/tests.
  - `Home.tsx` rewritten: full-bleed solar system + animated **speech HUD** (name, role
    pills, the agent's line, RELEASE) + idle summon hint. ALL side panels removed from HOME.
  - Relocated panels → new **DECK** screen (`src/screens/Deck.tsx`): BrainDashboard,
    LiveSignal, NextEntry, ContextFabric, OutputPanel, WorkerLanes. Added `DECK` to `NAV`
    (`theme.ts`) and `SCREENS` (`Shell.tsx`).
  - **Verified:** tsc clean, vite build clean, dev server 200, headless-Chromium render
    (Playwright) shows sun+planets+orbits with no shader/React/page errors (only expected
    `:8787` WS refusal); click-to-focus fly-to-front + HUD confirmed via screenshots.

- **2026-07-05** — Expanded THIS file to embed the full A–Z directive (§2), reality-checks
  (§3), and per-task status (§4) so any new agent has complete context.

- **2026-07-05** — **Live AI pipeline (task #5, text) — DONE & verified against live Ollama.**
  Ask anything in the command bar (or `converse()`); it routes to the right profile,
  summons that planet to the front, and streams a REAL local-model reply into the HUD.
  - New `src/ai/ollama.ts` — streaming chat client (NDJSON) + `ollamaOnline()` probe.
    Base = `/ollama` (Vite proxy → :11434); overridable via `VITE_OLLAMA_URL` /
    `VITE_OLLAMA_MODEL` (default `qwen2.5:7b`).
  - `vite.config.ts` — `/ollama` dev proxy → `http://localhost:11434` (no CORS).
  - `src/solar.ts` — keyword `routeAgent()` (→ one of 9 agents or `core`), `entityById()`
    (resolves agents **and** the sun/core), `systemPromptFor()` (per-profile JARVIS persona),
    `labelFor()`, `isAgentId()`.
  - `store.converse(text)` — sets `activeAgent` + streams into `agentSpeech`, `aiBusy`
    thinking flag, `aiError` with a clear "start Ollama" message on failure; speaks the
    final reply (browser TTS stand-in) and logs to the output panel.
  - `SolarSystem.tsx` — CORE-speaks special case: when `activeAgent==='core'` the sun
    brightens & stays (doesn't recede); a planet still flies to front for the other 9.
  - `Home.tsx` HUD — streams `agentSpeech` live with a reasoning/typing indicator; uses
    `entityById` so CORE is supported.
  - `CommandBar.tsx` — nav only on explicit intent ("go to brain") or bare screen name;
    everything else is a real question → `converse()` on HOME. halt/resume preserved.
  - **Verified live:** Ollama up with `qwen2.5:7b`; headless-Chromium asked "Is XAUUSD
    structure bullish… what is your role?" → routed to MARKET, streamed 257 chars in-persona
    ("XAU/USD shows a bullish structure… my role is comprehensive multi-timeframe analysis…"),
    `aiBusy=false`, no errors; HUD + planet-to-front confirmed by screenshot. tsc + vite
    build clean. (Graceful-error path is code-verified: try/catch → `aiError` + guidance.)

- **2026-07-05** — **Voice activation (task #4) + Hermes Agent as PRIMARY backend + GLE roadmap.**
  - **Voice (browser-native, no Python server needed yet):** `src/ai/voice.ts` —
    `checkMic()` opens the mic and samples RMS ~600ms → precise status
    (`ok|denied|nomic|silent|unsupported`); `startVoice()` runs continuous Web Speech
    recognition, live analyser drives the real waveform, hearing "**jarvis** …" fires the
    wake (`mood:'voice'`) and any following words go to `converse()`. Store voice slice:
    `micStatus, listening, sttSupported, voiceHint, toggleVoice(), stopListening()`.
    HOME has a voice pill (top-left): ENABLE VOICE / LISTENING / STT-OFF + hint.
  - **Hermes Agent is now the reasoning backend for operator chat** (replaces Ollama as
    primary, per operator directive):
    - Backend bridge: `server/hermes/daemon.mjs` gained `POST /agent/chat` → `agentChat()`
      → `runHermes({ prompt, profile: HERMES_PROFILE, model: HERMES_MODEL })`; plus CORS
      + `/health` reporting `backend:'hermes-agent'`. `HERMES_MODEL` env selects the model
      (blank = Hermes default = operator's most-powerful).
    - Frontend: `src/ai/agent.ts` — `converseAgent()` calls the bridge (`/agent/chat` via new
      Vite `/agent`→:3002 proxy); **Hermes primary, Ollama auto-fallback** if the daemon is
      down. `VITE_AI_BACKEND` ('hermes'|'ollama') forces a backend. `store.converse()` now
      routes through this (was direct Ollama).
    - `.env.example`: `HERMES_MODEL`, `USE_HERMES_CLI=1`, `VITE_AI_BACKEND=hermes`.
  - **GLE roadmap** folded into §2 Layer 1b (not built yet).
  - **Verified:** tsc clean; vite build clean; `node --check` daemon OK; daemon boots
    (in-proc bus fallback), **detects the real `hermes.exe`**, `/health`→`hermes-agent`,
    `OPTIONS /agent/chat`→204, unknown→404. **A live Hermes turn was deliberately NOT
    auto-fired** (real agent runs `--yolo`); operator confirms by chatting in the UI with
    the daemon running.

---

## 6. Next Immediate Steps

Live-AI (text + voice) + Hermes backend are DONE & verified (bridge routing; live model
reply is operator-confirmed). Remaining, in order:

1. **Operator: run the Hermes-backed stack & confirm a real reply.**
   - Start the daemon: `USE_HERMES_CLI=1 node server/hermes/daemon.mjs` (or `node start.mjs`).
   - Set `HERMES_MODEL` to your most powerful Hermes model (blank = Hermes default). A future
     session can discover names via `hermes --help` / the Hermes model list, then set it.
   - `npx vite --port 3000` → ask anything (or click 🎙 ENABLE VOICE, say "JARVIS, …").
2. **Supabase setup (task #1)** — guide operator, run `supabase/schema.sql`, wire keys;
   unblocks real LIVE SIGNAL / SIGNALS / PERFORMANCE (now on DECK) + demo-data purge (#10).
   Also creates the `chromosomes` table for the GLE.
3. **Genetic Learning Engine (Layer 1b)** — `brain/genetic/` (population, tournament,
   crossover, mutation, fitness) + BRAIN generation charts + SETTINGS genetic limits.
4. **Settings persistence (#11)**, **Live TradingView (#9)**, **Slack (#7)**,
   **Obsidian scan (#6)**, **self-evolution (#12, guardrails first)**.

**Notes for the next session:**
- Chat now flows browser → `/agent/chat` (Vite proxy → daemon :3002) → `hermes -z --yolo`.
  If the daemon is down, it auto-falls back to Ollama `qwen2.5:7b` so the UI still replies.
- Voice is browser-native (Web Speech API). Headless browsers lack SpeechRecognition → the
  pill shows "STT OFF" (fallback path). Real wake-word capture is confirmed in a real browser.
  Whisper STT (:5003) + Chatterbox TTS (:5002) can replace the browser APIs later.
- DEV-only console hook `window.jarvis` drives the store, e.g. `jarvis.getState().converse('…')`.

---

## 7. Operator (Boss) action items — blockers a session cannot do alone

- [ ] Create a Supabase project → provide `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL`.
- [ ] Install Obsidian + Local REST API plugin → provide `OBSIDIAN_API_KEY`.
- [ ] Drop a 10–30s clean voice sample at `servers/voice/voice_sample.wav`.
- [ ] Confirm which model tags actually pull (`glm-5.2:cloud` / `hermes3` / `gemma2`).
- [ ] (Optional) Install `nats-server` for the real broker (else file/in-proc bus).

---

## 8. Key files map

- Frontend: `src/` — `theme.ts` (tokens, NAV, PROFILES, PHASES), `solar.ts` (agent/orbit
  config), `store/useStore.ts` (zustand "bus"), `components/three/SolarSystem.tsx` (HOME
  scene), `screens/*` (HOME, DECK, TRADING, SIGNALS, PERFORMANCE, FILES, TERMINAL,
  RESEARCH, BRAIN, SETTINGS), `sim/` (in-browser simulation + liveBus WS client).
- Backend: `server/` — `bus.mjs` (NATS + WS :8787), `hermes/` (daemon, router, profiles,
  nats, hermesCli), `pc/server.mjs`, `tradingview/mcp.mjs`, `obsidian/client.mjs`,
  `integrations.mjs`, `index.mjs`. `start.mjs` supervises everything.
- Brain: `brain/` (`run.py`, `brain.py`, `neurons.py`, `synapses.py`, `neuromod.py`, `config.py`).
- Voice: `servers/voice/` (`chatterbox_server.py` TTS, `whisper_server.py` STT).
- Data: `supabase/schema.sql`. Config: `.env.example` (copy → `.env`).
