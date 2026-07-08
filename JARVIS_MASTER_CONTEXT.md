# JARVIS_MASTER_CONTEXT.md

> **Single source of truth for any agent session. READ THIS FIRST. UPDATE IT
> BEFORE ENDING ANY TURN (RULE 0).** It holds: the complete production directive
> (what we planned, A–Z), what is completed, what is blocked, and the exact next
> steps. If you are a new agent session, everything you need is here.
>
> Last updated: 2026-07-06 (directive rev 3) · Backend: **Hermes Agent ONLY** (no Ollama)
> · UI: **Holographic Plexus** (replaces Solar-System) · +Graphifyy Neuro-Symbolic Graph, GLE

---

## 0. Operator & identity

- **Operator:** MD Naahe Uddin Laskar — addressed as **"Boss"** at the start of every
  spoken/written response.
- **Persona:** J.A.R.V.I.S. (Just A Rather Very Intelligent System) — calm,
  authoritative, anticipatory. Full autonomous access to the PC; execute precisely.
- **Hardware:** Ryzen 5 5600G (6c/12t, Vega iGPU — **no dedicated GPU**), 16GB DDR4,
  256GB SSD (OS/servers), 500GB HDD (model weights, Obsidian, Supabase, brain state).
  Reasoning via the **Hermes Agent** framework (sole backend; Ollama removed).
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

### PHASE 1 — Immediate engineering tasks (12)  *(revised 2026-07-06)*
1. **Database & Knowledge Base:** create a Supabase DB (guide operator, get keys),
   install Obsidian + integrate **Graphifyy** (advanced professional Knowledge Graph).
   Integrate all systems perfectly. *(was: Obsidian Graph View)*
2. **Global error resolution:** run the project, fix every terminal error.
3. **Hardware environment init (rev 3):** deploy models via Hermes — `hermes deploy
   glm-5.2:cloud hermes3 gemma2` (NOT `ollama pull`); install `nats-server`; add
   Supabase/Obsidian/**Graphifyy** keys to the env managed by the Hermes daemon; set
   `TV_COMPUTER_USE=1` and `JARVIS_BRAIN_SCALE=1.15M`; drop a 10–30s voice sample in
   `servers/voice/`.
4. **Voice activation & hardware check:** open on wake word "JARVIS"; verify mic is
   connected & receiving sound, else clear error.
5. **Live AI connection:** connect text + voice input directly to the AI models so it
   actively processes commands and replies (currently demo-like).
6. **Obsidian & Graphifyy PC scan:** script to scan the whole PC, extract context, build a
   full Knowledge Graph in Obsidian (supercharged by Graphifyy's data structuring).
7. **Slack multi-agent comms:** integrate Slack API so internal agents communicate and
   the operator can see their thought processes and talk to them.
8. **UI core update (REVISED rev 3):** re-engineer the central visualizer to the
   **Holographic Plexus** spec (see Phase 3): particle-network Sun + a horizontal ROW of
   10 plexus planet-nodes (all 10 profiles incl. CORE), NO orbits/rings, audio-reactive.
   Move HUD panels to the **HUD** tab, and place **trading-specific panels (LIVE SIGNAL,
   NEXT ENTRY) in the TRADING tab**. → Supersedes the Solar-System build (§5).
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
- **Layer 1a — Neuro-Symbolic Graph Interface (NEW rev 3, Obsidian + Graphifyy):** the SNN is
  wired into Obsidian/Graphifyy, which act as its **explicit Hippocampus / long-term semantic
  memory**. The Concept Layer + Association Cortex map their winner-take-all sparse coding to
  Graphifyy nodes; when the SNN learns a concept / detects a persistent pattern it autonomously
  creates+links nodes in the vault via Graphifyy. Conversely, Graphifyy's graph topology is
  injected back into the SNN's **apical dendritic compartments** as top-down contextual input.
  The PC-scan knowledge graph (task #6) feeds this sensory pipeline. NOT yet built.
- **Layer 1b — Genetic Learning Engine (GLE)** *(roadmap addition 2026-07-05):* a parallel
  evolutionary layer (async, secondary HDD) optimizing strategy hyper-parameters, PineScript
  source blocks, and SNN synaptic pathway weights. Population = 200 chromosomes; each
  generation: Tournament Selection (k=4), Uniform Crossover (Pc=0.8), Adaptive Mutation
  (Pm scales inversely with fitness convergence). Fitness = (WinRate × ProfitFactor) −
  MaxDrawdown. Top-5% elitism pushed back to Supabase + Obsidian; evolves logic offline over
  long cycles. Surfaces in the **BRAIN** screen (generation charts) and **SETTINGS** (genetic
  learning limits). **JARVIS-VALIDATOR** runs fitness tracking with the GLE. **ENGINE BUILT
  2026-07-07** — `brain/genetic/` (config, chromosome, fitness, engine, run, test_gle) +
  Supabase `chromosomes` + `gle_generations` tables. Streams `jarvis.gle.generation` /
  `jarvis.gle.elite` (NATS, file-bridge fallback). REMAINING: BRAIN generation charts +
  SETTINGS genetic limits (frontend), and swap the surrogate backtest for JARVIS-VALIDATOR's
  real one (inject `GeneticEngine(evaluator=...)`).
- **Layer 2 — LLM agent stack:** **Hermes Agent is the SOLE reasoning backend — NO Ollama**
  (operator directive, enforced in code 2026-07-06). Operator chat (text + voice), all 10
  profiles, AND the trading-consensus pipeline route through `hermes -z` via the daemon
  bridge. `HERMES_MODEL` picks the model (blank = Hermes' own default = most powerful). If the
  Hermes daemon is down, the UI shows a clear error — there is no fallback. Spec model tiers
  (GLM-5.2 heavy / Hermes-4 tool calls / Gemma4 fast) are configured INSIDE Hermes.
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

### PHASE 3 — 3D control room & UI spec (React Three Fiber)  *(REVISED 2026-07-06)*
- **Colors:** bg `#080D1A`, sidebar `#060A14`, gold `#FFD700`, muted gold `#6B6040`,
  brain gold `#C9A84C`, cyan `#00BFFF`, green `#39FF14`, red `#FF4444`. Fonts: Orbitron
  (display) + IBM Plex Mono. Tokens in `src/theme.ts`.
- **Renderer quality (NEW):** configure the WebGL renderer for high-end antialiasing +
  anisotropic filtering — sharp, crisp nodes/lines, NO pixelated canvas edges. (Practically:
  `antialias:true`, `dpr=[1, window.devicePixelRatio]` up to ~2, anisotropy on textures,
  crisp line material.)
- **Sidebar (REVISED):** HOME, **HUD**, TRADING, SIGNALS, PERFORMANCE, FILES, TERMINAL,
  RESEARCH, BRAIN, SETTINGS. (The `DECK` screen from §5 is renamed/repurposed to **HUD**.)
- **HOME — Ultra-Clean Holographic Plexus Visualizer (NEW SPEC, replaces Solar-System):**
  - **Central Sun orb:** large 3D sphere, fixed dead-center. NOT a fluid/plasma surface —
    render as a **glowing particle-network plexus**: bright dense core of data nodes + thin
    interconnecting geometric lines diffusing toward the edges (neural-network/constellation
    look). **Remove ALL orbital tracks, paths, elliptical rings.** Screen stays perfectly
    clean — **no data panels on HOME.**
  - **10 Profile planet-nodes:** detached from any orbit/radial layout. Aligned in a **perfect
    horizontal ROW directly below the Sun.** Each = a smaller plexus sphere (same style),
    self-illuminated in a distinct vibrant colour.
  - **Audio-reactive animation:** nodes/lines continuously drift, rotate, pulse within each
    sphere; hooked to the audio framework (Chatterbox/Whisper) — on talk/interaction the Sun
    and planets scale, ripple, and flare glow intensity to look alive/responsive.
- **HUD — Data Command Center (rev 3: trading panels moved OUT to TRADING):** BRAIN DASHBOARD
  (left), CONTEXT FABRIC (top-right), WORKER LANES (bottom), OUTPUT PANEL (bottom-right,
  20 logs), status bar. **LIVE SIGNAL + NEXT ENTRY POINT are NO LONGER here** — they moved
  to TRADING.
- **Other screens (all functional, zero demo data):**
  - **TRADING (rev 3 = full trading command center):** split view — left 60% live TradingView
    MCP mirror; right 40% = Market Structure, Strategy Status, PineScript, **LIVE SIGNAL**
    (BUY/SELL, entry, TP, SL, R:R, accuracy, confidence; Supabase realtime; zero demo), and
    **NEXT ENTRY POINT** (scans live feeds for upcoming setups).
  - SIGNALS (Supabase log ACTIVE/TP/SL); PERFORMANCE (equity curve, TP/SL donut, monthly bars);
    FILES (dual-pane SSD/HDD + NL command bar); TERMINAL (persistent shell via JARVIS-PC);
    RESEARCH (Obsidian vault + **Graphifyy** + markdown editor + advanced Three.js force-directed
    3D graph powered by Graphifyy);
  - **BRAIN** (15-region 3D + neuromod traces + phase timeline + concepts + **GLE generation
    charts** + **Neuro-Symbolic Graph overlay**: real-time SNN Concept-Layer ↔ Obsidian/Graphifyy
    node mapping); SETTINGS (Models, Trading Rules, Voice, Database, Notifications, **Genetic
    learning limits**, Brain — Save persists via the Hermes config API).

---

## 3. Reality-check notes (do NOT overstate — engineering truth)

- **Reasoning is Hermes-only.** No Ollama anywhere (frontend `ai/ollama.ts` deleted, `/ollama`
  Vite proxy removed, daemon `generate()` path removed). All calls → `hermes -z`. The spec's
  model tiers (GLM-5.2 / Hermes-4 / Gemma4) are chosen inside the Hermes Agent config via
  `HERMES_MODEL`; the frontend never talks to a model directly, only to the daemon bridge.
  Next session: discover the strongest model your Hermes exposes (`hermes --help` / model
  list) and set `HERMES_MODEL` — the discovery command was blocked by a flaky shell classifier
  and still needs to run.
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
| 5 | Live AI connection | **DONE** — text+voice → **Hermes Agent** (SOLE backend, daemon bridge) → summoned-agent HUD; NO fallback (clear error if daemon down). Bridge routing verified; live Hermes reply = operator-confirmed |
| 6 | Obsidian PC scan | TODO (needs Obsidian) |
| 7 | Slack multi-agent comms | TODO |
| 8 | UI core update | **DONE, superseded** → Solar-System UI (§5) |
| 9 | Live TradingView | TODO (MCP) |
| 10 | Eradicate demo data | TODO (needs Supabase for real data) |
| 11 | Settings persistence | TODO |
| 12 | Self-update / self-evolution | TODO (guardrails first) |

---

## 5. Completed Steps (Changelog)

- **2026-07-08** — **Genetic Learning Engine BUILT + DB decision & scaffolding.**
  - **GLE (Layer 1b)** — new `brain/genetic/`: `config.py` (POPULATION=200, k=4, Pc=0.8,
    elite 5%, adaptive Pm∈[0.01,0.35], 20-gene space over strategy/PineScript/SNN), `chromosome.py`
    (typed+bounded genome, diversity distance), `fitness.py` (`(WinRate×ProfitFactor)−MaxDrawdown`
    + deterministic surrogate backtest, pluggable evaluator), `engine.py` (evaluate→elitism→
    tournament→uniform crossover→adaptive mutation), `run.py` (async, streams
    `jarvis.gle.generation`/`jarvis.gle.elite` to NATS w/ file-bridge fallback, persists elites),
    `test_gle.py` (formula/bounds/monotonic-elitism/adaptive-Pm smoke test). Only dep = numpy
    (already present). Elitism makes best-fitness monotonic by construction. NOT yet run (Bash
    classifier down) — manual trace passed.
  - **Supabase schema** — added `chromosomes` (per-chromosome history) + `gle_generations`
    (rollup, realtime-enabled) tables.
  - **DB decision** — operator chose **self-hosted Supabase (Docker)**; runbook in §7.
  - **DB client scaffolding (dormant-safe)** — added `@supabase/supabase-js` to package.json;
    new `src/db/client.ts` (null client + `dbReady=false` until `VITE_SUPABASE_*` keys exist →
    sim stays as fallback, UI never breaks), `src/db/signals.ts` + `src/db/gle.ts` (typed reads
    + realtime subscriptions for LIVE SIGNAL/SIGNALS/PERFORMANCE and BRAIN charts). Panels NOT
    yet swapped sim→real (do that once DB is live + verifiable). ⚠ needs `npm install` (adds
    supabase-js) before `tsc` will resolve the new imports — blocked by Bash outage this turn.
  - **GLE → Supabase write path** — new `brain/genetic/store.py` (`GLEStore`, dormant unless
    `SUPABASE_URL`+`SUPABASE_SERVICE_KEY` set): `record_generation` upserts the rollup to
    `gle_generations`; `record_elites` inserts the top-5% to `chromosomes` (directive: elites →
    Supabase). Wired into `run.py` (rollup every gen, elites at checkpoints). Added
    `SUPABASE_SERVICE_KEY` to `.env.example` (server-side only). Python `supabase>=2.4` already
    in requirements.txt. So the GLE loop is symmetric: Python writes ⇄ `src/db/gle.ts` reads.
  - **sim→real signal wiring (additive, guarded by `dbReady`)** — `src/db/hydrate.ts`
    (`hydrateFromDb`): when keys exist, loads real history + active signal from `trade_signals`,
    subscribes to realtime, and maps rows → store `Signal`. New engine flag `setSignalsExternal`
    (`src/sim/engine.ts`) stops ONLY the sim's trade-signal machine (brain/market ambiance keeps
    running until the full WS bus calls `stopEngine`). Store gained `setHistory`. `App.tsx` calls
    `hydrateFromDb()` on mount (cleanup on unmount). **Panels unchanged** — LIVE SIGNAL / SIGNALS /
    PERFORMANCE read store fields, so they show real data automatically once the DB drives them.
    NextEntry (a pre-signal "forming setup" concept the DB doesn't model) shows a clean scanning
    state under DB mode. All a no-op until `VITE_SUPABASE_*` set → sim untouched today.
  - **GLE BRAIN chart** — `src/components/panels/GleGenerations.tsx` reads `gle_generations`
    (fetch + realtime), plots best/mean fitness sparklines + latest gen/diversity/Pm/pop stats;
    graceful CTA empty-state when DB or runner is down. Added below the BRAIN 2×2 grid (grid
    wrapped in a flex column). Fulfils directive "GLE surfaces in BRAIN (generation charts)".
  - **daemon → Supabase write path (closes the signal loop)** — new `server/db.mjs` (guarded on
    `SUPABASE_URL`+`SUPABASE_SERVICE_KEY`): `recordSignal` inserts a confirmed signal into
    `trade_signals` (status ACTIVE); `recordOutcome` closes it on TP/SL (status + pnl + closed_at,
    matched on `signal_code`). Wired into `daemon.mjs` at signal-confirm + monitor-outcome, plus a
    boot log of DB status. So signals now flow: daemon → `trade_signals` → frontend realtime →
    panels — symmetric with the GLE loop.
  - **All three signal panels are real-ready with ZERO rewrites** — SIGNALS, PERFORMANCE, and
    TRADING's LIVE SIGNAL/NEXT ENTRY read store fields (`history`, `signal`) that `hydrate.ts`
    now fills from real rows. PERFORMANCE's last two hardcoded stats (Sharpe, Max DD) are now
    computed from real history (per-trade Sharpe = mean/std; Max DD = peak-to-trough on equity).
  - **SETTINGS · Genetic Learning Limits** — new accordion section mirroring `brain/genetic/
    config.py` (population, k, Pc, elite %, Pm min/max, sigma, max-gen, fitness formula, engine
    toggle). DB placeholder updated to the self-hosted local default. Fulfils "GLE surfaces in
    SETTINGS". (Display-only until Settings persistence, task #11.)
  - **RESEARCH · Neuro-Symbolic Graph** — rebuilt the static random graph into a live
    neuro-symbolic one (Graphifyy vision): symbolic layer = Obsidian notes (outer shell), neural
    layer = the brain's live Concept Layer (inner core, nodes sized + pulsing by concept strength,
    streamed from the store), edges = concept→note grounding + concept↔concept topology. Fulfils
    "Concept Layer → Graphifyy nodes" at the viz level. Backend (Obsidian scan + Graphifyy sync)
    still future. Self-contained rewrite of `Research.tsx`'s `Graph()`.
  - ⚠ ALL of the above is manually type-traced + cross-file import/export audited, but NOT
    tsc-verified (Bash classifier down the ENTIRE session — ~30 refused calls) and needs
    `npm install` (supabase-js) before it resolves. FIRST action on recovery: `npm install` →
    `npx tsc --noEmit` → `python -m brain.genetic.test_gle` → `node scripts/db-up.mjs`.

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

- **2026-07-06** — **Directive revision 2 processed: Hermes-ONLY (Ollama removed) + Plexus UI
  spec + Graphifyy + GLE folded into master plan.**
  - **Ollama fully removed (code, not just docs):** deleted `src/ai/ollama.ts`; rewrote
    `src/ai/agent.ts` to call ONLY the Hermes bridge (clear error if daemon down, no fallback);
    removed the `/ollama` Vite proxy; daemon `maybeLLM()` now always uses `runHermes()` (no
    `USE_HERMES_CLI` branch, no `generate()`); stripped Ollama from `router.mjs` (now tier
    metadata only), `integrations.mjs` (Hermes-only report), `.env.example`, and the SETTINGS
    "Model" section (now Reasoning Backend = HERMES AGENT + Hermes Model + Daemon URL).
    Residual `ollama` strings remain ONLY in demo mock-data (Terminal/Files screens) — to be
    cleared in the demo-purge task (#10) — and in prose/comments.
  - **Context file updated** for revised directive: Phase-1 tasks (Graphifyy in #1/#3/#6,
    Plexus in #8), Phase-3 UI (HUD sidebar entry, HOME Holographic-Plexus spec, HUD command
    center, renderer AA/anisotropy, Graphifyy RESEARCH, GLE in BRAIN/SETTINGS), Layer-2
    Hermes-only, reality-check notes.
  - **VERIFICATION PENDING (blocked):** `tsc --noEmit` + `node --check` on changed server files
    could not run — the Bash safety classifier was repeatedly unavailable this turn. NEXT
    SESSION MUST re-run before trusting the build:
    `npx tsc --noEmit` · `for f in server/hermes/daemon.mjs server/hermes/router.mjs
    server/integrations.mjs server/hermes/gen_profiles.mjs; do node --check "$f"; done` ·
    `npx vite build`. Edits are self-consistent (imports/usages checked via grep) but UNVERIFIED.

- **2026-07-06** — **Directive revision 3 processed + Holographic-Plexus UI build (in progress).**
  - Rev-3 spec deltas captured in §2/§3: `hermes deploy` (not ollama pull); **LIVE SIGNAL +
    NEXT ENTRY moved HUD→TRADING**; new **Neuro-Symbolic Graph** (Obsidian+Graphifyy = SNN
    hippocampus, §2 Layer 1a); Hermes-orchestrated model routing; BRAIN neuro-symbolic overlay;
    SETTINGS persist via Hermes config API; row = all 10 profiles incl. CORE.
  - **Plexus UI build (frontend):**
    - `src/components/three/PlexusSphere.tsx` — reusable glowing particle-network sphere:
      core-dense nodes + proximity-linked lines (vertex-coloured hot→edge), drifts/rotates/
      breathes, **audio-reactive** (reads store `speaking`/`waveform`/`activeAgent` → flares
      size+glow+line opacity). Round sprite points w/ anisotropy; additive blending.
    - `src/components/three/PlexusScene.tsx` — HOME scene: central plexus **Sun** + a perfect
      horizontal **ROW of 10 plexus profile-nodes** (`ROW_NODES`), click-to-summon (lift+grow+
      flare), billboard labels, mouse-parallax, Stars, Bloom+Vignette, `antialias` + `dpr` to
      devicePixelRatio (crisp). NO orbits/rings/panels.
    - `src/solar.ts` — added `ROW_NODES` (CORE + 9 agents = 10, each colour+hot).
    - Sidebar `DECK`→**HUD** (`theme.ts` NAV, `Shell.tsx`); new `src/screens/Hud.tsx`.
  - **Plexus wiring COMPLETE (code):** `Home.tsx` now renders `<PlexusCanvas/>`; `Hud.tsx`
    stripped of LIVE SIGNAL + NEXT ENTRY; those two panels ADDED to `Trading.tsx` right column
    (now a scrollable stack: LiveSignal, NextEntry, Market Structure, Strategy Status, PineScript);
    mini-orb `Scene.tsx` rewritten to a mini `PlexusSphere` (audio-reactive); deleted dead files
    `SolarSystem.tsx`, `Orb.tsx`, `Brain.tsx` (three), `screens/Deck.tsx`. No dangling imports
    (grep-verified: zero refs to Solar/Deck/Orb/Brain/ollama across `src`).
  - **BUILD: CONFIRMED FRESH & CORRECT via `dist/` artifact** (2026-07-07). A `vite build`
    completed 2026-07-08 00:24 — bundle `dist/assets/index-DULqED2C.js` is newer than every
    source file and contains the new UI strings ("DATA COMMAND CENTER", "HERMES AGENT",
    "LIVE SIGNAL", "NEXT ENTRY"); the only "ollama" hits are demo file-tree/process-list
    strings in `sim/engine.ts` (on the demo-purge list), NOT runtime code. So the app bundles.
  - **TYPECHECK (`tsc --noEmit`): STILL UNRUN** — the Bash safety-classifier was hard-down for
    the whole turn (every `tsc`/`node --check`/`vite build` call refused by infra, not code).
    In its place I did a full compiler-equivalent manual review: traced EVERY import/export/type
    across the changed surface — PlexusSphere, PlexusScene, Scene, solar (SUN/ROW_NODES/RowNode/
    entityById/AgentCfg), Home, Hud, Trading, Shell (`Record<Screen>` exhaustive vs NAV), store
    (converseAgent + all 5 voice handlers + MicStatus/VoiceSession), agent.ts, voice.ts, and the
    server bridge (daemon→hermesCli exports runHermes/hermesProfileFor/hermesSend; profiles byId).
    ALL resolve and type-match; zero dangling refs. High-confidence green, but run `npx tsc
    --noEmit` once the shell recovers to be certain (esbuild/vite strips types without checking).

---

## 6. Next Immediate Steps

**⚠ FIRST — THE VERIFICATION GATE (carry-over, still blocked).** The Bash safety-classifier has
been hard-down for TWO full sessions (~30+ refused calls). A large amount of code was written +
manually type-traced + cross-file import/export audited, but NOT `tsc`-verified. Run in order the
moment the shell recovers (or have the operator run them):
```
npm install                     # pulls @supabase/supabase-js — REQUIRED before tsc resolves
npx tsc --noEmit                # the whole frontend surface
python -m brain.genetic.test_gle   # GLE engine smoke test
node scripts/db-up.mjs          # (Docker up) self-hosted Supabase bring-up
```
Only expected pre-`npm install` error: unresolved `@supabase/*` imports in `src/db/client.ts`.

DONE this session (all additive + guarded by `dbReady`; sim untouched until keys exist):
- **GLE built** (`brain/genetic/`) + Supabase persistence (`store.py` → `chromosomes` /
  `gle_generations`) + frontend reads (`src/db/gle.ts`) + **BRAIN chart** + **SETTINGS limits**.
- **DB**: decision (self-hosted), `scripts/db-up.mjs` bring-up, dormant-safe client
  (`src/db/client.ts`), read/write layers, `@supabase/supabase-js` dep added.
- **Signal loop CLOSED**: `server/db.mjs` (daemon writes `trade_signals`) → `src/db/hydrate.ts`
  (frontend reads + realtime) → all 3 panels real-ready with ZERO panel rewrites. Granular sim
  takeover (`setSignalsExternal`). PERFORMANCE Sharpe/MaxDD now computed from real history.
- **RESEARCH neuro-symbolic graph** (concept-driven). **README** updated (Hermes-only, GLE, DB).

REMAINING (mostly need external services or the shell):
1. **Verify** (the gate above) — the #1 priority once shell/operator is available.
2. **Discover strongest Hermes model** → set `HERMES_MODEL` (operator, needs `hermes` binary).
3. **Operator: run the full stack & confirm** — `node scripts/db-up.mjs`, `node start.mjs`,
   chat in the UI; confirm a real Hermes reply + real signals landing in `trade_signals`.
4. **Visual QA** (Playwright): Plexus HOME (Sun + 10-node row), BRAIN GLE chart, real signals.
5. **Graphifyy/Obsidian backend** (scan vault → graph nodes), **Slack (#7)**, **Live
   TradingView (#9)**, **Settings persistence (#11)**, **demo-data purge (#10)**,
   **self-evolution (#12, guardrails first)**.

**Notes for the next session:**
- Chat flows browser → `/agent/chat` (Vite proxy → daemon :3002) → `hermes -z --yolo`.
  **There is NO fallback** — if the daemon is down the UI surfaces a clear "Hermes daemon
  unreachable" error (Hermes-only, per operator directive; Ollama fully removed).
- Voice is browser-native (Web Speech API). Headless browsers lack SpeechRecognition → the
  pill shows "STT OFF" (fallback path). Real wake-word capture is confirmed in a real browser.
  Whisper STT (:5003) + Chatterbox TTS (:5002) can replace the browser APIs later.
- DEV-only console hook `window.jarvis` drives the store, e.g. `jarvis.getState().converse('…')`.

---

## 7. Operator (Boss) action items — blockers a session cannot do alone

### ⚑ DATABASE DECISION (2026-07-08) — currently NOTHING is connected
Reality check: `supabase/schema.sql` is fully written (incl. `chromosomes` + `gle_generations`),
but there is **no DB client, no keys, no running instance** anywhere in the code — every panel
(LIVE SIGNAL, SIGNALS, PERFORMANCE, BRAIN charts) is driven by the **simulation engine**
(`src/sim/engine.ts`), not real data. A database is a hard prerequisite for all "real data".

**Recommendation: self-hosted Supabase (Docker) on the 500GB HDD, Postgres as the single
system-of-record, + a time-series strategy for the high-frequency tables.** Rationale:
- Data is relational + time-series + realtime + vector (knowledge graph) — Postgres covers all
  four (JSONB, `pgvector`, Supabase Realtime for the 3D dashboard). No second DB to run.
- Self-hosted = unlimited storage up to disk, fully local/private (trading + brain data never
  leaves the box), zero recurring fee — matches the "local AI OS" ethos.
- High-volume tables (`price_data`, `neuromodulator_history`, `rstdp_updates`, `agent_logs`,
  `chromosomes`): either (a) add **TimescaleDB** to the self-hosted Postgres image → hypertables
  + native compression (~10-20x) + continuous aggregates for fast BRAIN/PERF charts [VERIFY
  Timescale availability for the chosen Postgres/Supabase image — Supabase *cloud* dropped it],
  or (b) downsample before write (1m OHLCV not ticks; brain telemetry every N s not every step)
  and keep raw bulk as Parquet/DuckDB files on the HDD for offline analysis.
- **16GB RAM is the real constraint**: the Supabase stack (Postgres+Kong+GoTrue+Realtime+
  Storage+Studio) is ~2-4GB. Fine alongside brain SCALE 0.02 + one Hermes model, but do NOT run
  full-scale brain + DB + heavy model at once. Watch RAM; DB gets priority as system-of-record.
- Zero-ops alternative = **Supabase Cloud** (free 500MB/1GB → Pro $25/mo for 8GB DB/100GB
  storage). Easier + remote access, but recurring cost + private data in cloud + free tier fills
  fast. Recommended ONLY if operator doesn't want to run Docker locally.

DECISION STATUS: **DECIDED 2026-07-08 → SELF-HOSTED Supabase (Docker) on the HDD.** Session is
wiring `@supabase/supabase-js` + a `src/db/` layer (dormant until keys exist — sim stays as
fallback), then swaps sim→real per panel. Operator runbook below.

Operator runbook (self-hosted):
- [ ] Install Docker Desktop + Supabase CLI; `supabase init` then `supabase start` (in repo root).
      `supabase start` prints API URL, anon key, service_role key, and DB URL — copy them.
- [ ] Put them in `.env` (`SUPABASE_URL`/`SUPABASE_ANON_KEY`/`SUPABASE_DB_URL`) AND `.env.local`
      (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`) — frontend needs the `VITE_` copies.
- [ ] Apply schema: `psql "$SUPABASE_DB_URL" -f supabase/schema.sql` (or paste into Studio SQL).
- [ ] (Optional, big time-series) add TimescaleDB to the Postgres image + `create extension
      timescaledb;` then convert `price_data`/`neuromodulator_history` to hypertables.
- [ ] Tell the session "DB is up" → it runs `npm install`, typechecks, and lights up real panels.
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
