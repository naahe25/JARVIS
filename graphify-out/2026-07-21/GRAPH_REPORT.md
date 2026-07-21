# Graph Report - JARVIS  (2026-07-21)

## Corpus Check
- 195 files · ~132,363 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1328 nodes · 2450 edges · 103 communities (91 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 24 edges (avg confidence: 0.56)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `cd69e530`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- engine.ts
- server.js
- evaluate
- J.A.R.V.I.S. — Complete Setup Manual (Zero to Running)
- solar.ts
- TradingView MCP Jackson
- daemon.mjs
- scripts
- router.js
- Trading.tsx
- compilerOptions
- useStore.ts
- bridge.mjs
- GeneticEngine
- test_gle.py
- getClient
- connection.js
- package.json
- client.mjs
- Decision Tree — Which Tool When
- run.py
- store.mjs
- useStore
- Files.tsx
- Open Questions This Project Explores
- mcp.mjs
- cdp-quote.mjs
- stream.js
- self-update.mjs
- evaluateAsync
- brain.py
- run.py
- dependencies
- seed.py
- bus.mjs
- db.mjs
- Settings.tsx
- scalper-run.js
- BiologicalBrain
- devDependencies
- db-up.mjs
- setup_obsidian.mjs
- index.js
- pine.js
- chatterbox_server.py
- gen_profiles.mjs
- theme.ts
- Setup Guide for Claude Code
- morning.js
- config.mjs
- gene_range
- Brain.tsx
- start.mjs
- Research.tsx
- Multi-Symbol Scanner
- Strategy Performance Report
- TradingViewChart.tsx
- Chart Analysis Workflow
- Pine Script Development Loop
- replay.js
- MANAGEMENT SECTIONS (required by Directive Section 0 — the only sections a session edits)
- F
- Replay Practice Trading
- Neuromodulators
- Population
- Contributing
- SynapseGroup
- package.json
- scripts
- pine_push.js
- Security Policy
- stream.js
- e2e.test.js
- cli.test.js
- SOUL — JARVIS-BACKTEST
- SOUL — JARVIS-BREAKDOWN
- SOUL — JARVIS-CORE
- SOUL — JARVIS-MARKET
- SOUL — JARVIS-NEWS
- SOUL — JARVIS-PC
- SOUL — JARVIS-PINESCRIPT
- SOUL — JARVIS-STRATEGY
- SOUL — JARVIS-TRADEREPORT
- SOUL — JARVIS-VALIDATOR
- performance-analyst.md
- pine_pull.js
- .to_row
- tradingview
- framer-motion
- @fontsource/ibm-plex-mono
- react-dom
- @react-three/postprocessing
- launch_tv_debug_linux.sh
- launch_tv_debug_mac.sh
- PlexusSphere.tsx
- PlexusScene.tsx
- lib
- include
- cdp-quote.mjs

## God Nodes (most connected - your core abstractions)
1. `evaluate()` - 89 edges
2. `useStore` - 60 edges
3. `jsonResult()` - 31 edges
4. `C` - 29 edges
5. `getClient()` - 28 edges
6. `F` - 27 edges
7. `J.A.R.V.I.S. — Complete Setup Manual (Zero to Running)` - 21 edges
8. `GeneticEngine` - 19 edges
9. `evaluateAsync()` - 19 edges
10. `Chromosome` - 18 edges

## Surprising Connections (you probably didn't know these)
- `checkMic()` --indirect_call--> `tick()`  [INFERRED]
  src/ai/voice.ts → server/tradingview/cdp-quote.mjs
- `startEngine()` --indirect_call--> `frame()`  [INFERRED]
  src/sim/engine.ts → server/index.mjs
- `BiologicalBrain` --uses--> `Neuromodulators`  [INFERRED]
  brain/brain.py → brain/neuromod.py
- `BiologicalBrain` --uses--> `Population`  [INFERRED]
  brain/brain.py → brain/neurons.py
- `BiologicalBrain` --uses--> `SynapseGroup`  [INFERRED]
  brain/brain.py → brain/synapses.py

## Import Cycles
- 3-file cycle: `brain/genetic/__init__.py -> brain/genetic/engine.py -> brain/genetic/seed.py -> brain/genetic/__init__.py`
- 3-file cycle: `brain/__init__.py -> brain/brain.py -> brain/neurons.py -> brain/__init__.py`
- 3-file cycle: `brain/__init__.py -> brain/brain.py -> brain/neuromod.py -> brain/__init__.py`
- 3-file cycle: `brain/__init__.py -> brain/brain.py -> brain/synapses.py -> brain/__init__.py`

## Communities (103 total, 12 thin omitted)

### Community 0 - "engine.ts"
Cohesion: 0.19
Nodes (7): commands, execute(), handleError(), printCommandHelp(), printHelp(), register(), run()

### Community 1 - "server.js"
Cohesion: 0.11
Nodes (27): ACCOUNT, agentChat(), AUTO, brainContext(), FRESH_MS, freshStructure(), isMemorable(), jidFor() (+19 more)

### Community 2 - "evaluate"
Cohesion: 0.08
Nodes (36): broadcast(), clients, frame(), RFC-6455, server, synthesize(), App(), AppFrame() (+28 more)

### Community 3 - "J.A.R.V.I.S. — Complete Setup Manual (Zero to Running)"
Cohesion: 0.16
Nodes (18): server, transport, registerAlertTools(), registerBatchTools(), registerCaptureTools(), registerChartTools(), registerDataTools(), registerDrawingTools() (+10 more)

### Community 4 - "solar.ts"
Cohesion: 0.05
Nodes (39): 1. What you are installing (plain English), 1a. The Neuralink Brain — what it is, and its honest status ⭐, A1. Node.js (runs the dashboard + servers) — **required**, A2. Python 3.11+ (runs the brain + voice) — **required for the brain**, A3. Git (downloads the code) — **required**, A4. A code editor — **strongly recommended**, A5. TradingView Desktop — **required for live XAUUSD chart reading** (details in Part L), All ports & all repository links (+31 more)

### Community 5 - "TradingView MCP Jackson"
Cohesion: 0.19
Nodes (11): AGENT_BY_ID, AGENT_IDS, AgentCfg, AGENTS, Entity, entityById(), isAgentId(), labelFor() (+3 more)

### Community 6 - "daemon.mjs"
Cohesion: 0.18
Nodes (8): GleGenerations(), Spark(), REGIONS, SelfImprovementLoop(), DataSourceBadge(), ScreenFrame(), FILTERS, td

### Community 7 - "scripts"
Cohesion: 0.10
Nodes (23): OutputPanel(), SelfUpdateApproval(), DirEntry, ListResult, pc, probePc(), ReadResult, SelfUpdateResult (+15 more)

### Community 8 - "router.js"
Cohesion: 0.07
Nodes (28): 1. Clone and install, 2. Set up your rules, 3. Launch TradingView with CDP, 4. Add to Claude Code, 5. Verify, 6. Run your first morning brief, Architecture, Chart Control (+20 more)

### Community 9 - "Trading.tsx"
Cohesion: 0.14
Nodes (26): evaluate(), getState(), getVisibleRange(), manageIndicator(), scrollToDate(), setSymbol(), setTimeframe(), setType() (+18 more)

### Community 10 - "compilerOptions"
Cohesion: 0.22
Nodes (15): CommandBar(), SCREENS, Shell(), Sidebar(), StatusBar(), StatusBox(), PlexusCanvas(), BrainScreen() (+7 more)

### Community 11 - "useStore.ts"
Cohesion: 0.07
Nodes (26): @modelcontextprotocol/sdk, bin, tv, dependencies, chrome-remote-interface, dotenv, @modelcontextprotocol/sdk, description (+18 more)

### Community 12 - "bridge.mjs"
Cohesion: 0.15
Nodes (24): BINARY_EXT, CODE_EXT, DOC_EXT, esc(), EVERY_MIN, fixedRoots(), main(), MAX_DEPTH (+16 more)

### Community 13 - "GeneticEngine"
Cohesion: 0.13
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+7 more)

### Community 14 - "test_gle.py"
Cohesion: 0.07
Nodes (52): hydrateFromVault(), loadMirror(), MAX_MEMORIES, MEM, MIRROR, recall(), RECALL_K, recallDigest() (+44 more)

### Community 15 - "getClient"
Cohesion: 0.10
Nodes (22): converseAgent(), ConverseArgs, ConverseResult, MicStatus, speechSupported(), startVoice(), VoiceHandlers, VoiceSession (+14 more)

### Community 16 - "connection.js"
Cohesion: 0.16
Nodes (9): Chromosome, GeneticEngine, Per-gene Gaussian mutation with probability pm; step scales with each         ge, Evolve `generations` steps synchronously; return the stats stream., Mean pairwise genotype distance over a random sample, in [0,1].         1 = full, Pm rises as diversity falls (population converges) to escape local         optim, Tournament Selection, k=TOURNAMENT_K. Returns the fittest of k picks., Uniform Crossover at Pc; otherwise clone the fitter parent. (+1 more)

### Community 17 - "package.json"
Cohesion: 0.16
Nodes (18): CMD_CH, flush(), FLUSH_MS, lastTs, out(), poll(), POLL_MS, PORT (+10 more)

### Community 18 - "client.mjs"
Cohesion: 0.15
Nodes (15): clamp_gene(), Any, random_genome(), Chromosome — one candidate genome plus its evaluated fitness.  A genome is a pla, Coerce `value` into the gene's kind and bounds., A fresh genome sampled uniformly across the whole gene space., Flat record for the MongoDB `chromosomes` collection / the dashboard., Genetic Learning Engine — hyperparameters and gene space.  Every constant here m (+7 more)

### Community 19 - "Decision Tree — Which Tool When"
Cohesion: 0.17
Nodes (15): hermesSend(), hermesStatus(), run(), runHermes(), makeBus(), match(), HOME, INTEG (+7 more)

### Community 20 - "run.py"
Cohesion: 0.11
Nodes (19): getClient(), getTargetInfo(), discover(), healthCheck(), uiState(), closeTab(), newTab(), click() (+11 more)

### Community 21 - "store.mjs"
Cohesion: 0.11
Nodes (18): nats, dependencies, chrome-remote-interface, dotenv, nats, description, chrome-remote-interface, dotenv (+10 more)

### Community 22 - "useStore"
Cohesion: 0.23
Nodes (15): pullNewsContext(), callVibeTool(), LLM_TOOLS, NO_KEY_TOOLS, run(), VIBE_TOOLS, vibeEnabled(), vibeInstalled() (+7 more)

### Community 23 - "Files.tsx"
Cohesion: 0.11
Nodes (18): "Analyze my chart" (full report workflow), Architecture, "Change the chart", Context Management Rules, Decision Tree — Which Tool When, "Draw on the chart", "Give me price data", "Manage alerts" (+10 more)

### Community 24 - "Open Questions This Project Explores"
Cohesion: 0.14
Nodes (9): _apply_process_limits(), GLERunner, Runs the Genetic Learning Engine and streams generations onto the NATS bus.    p, Low process priority + CORE_CAP-core affinity (Directive 2.3.4).      Best-effor, GLEStore, MongoDB Atlas persistence for the Genetic Learning Engine (write path).  Writes, Keep the free 512MB M0 tier from ever filling (Directive 2.8 storage         dis, Upsert the per-generation rollup (unique on `generation`). (+1 more)

### Community 25 - "mcp.mjs"
Cohesion: 0.20
Nodes (16): COLL, DB_NAME, dbConfigured(), ensureRetention(), getActiveSignal(), getDb(), getGenerations(), getRecentSignals() (+8 more)

### Community 26 - "cdp-quote.mjs"
Cohesion: 0.11
Nodes (17): 1. Context Window Constraints, 2. Temporal Consistency, 3. Tool Granularity, 4. Failure Transparency, 5. Human-in-the-Loop Design, 6. Multi-Asset Agent Reasoning, 7. Pine Script as Agent Output, Context Management is the Primary Constraint (+9 more)

### Community 27 - "stream.js"
Cohesion: 0.33
Nodes (9): evaluate(), FitnessReport, _hash_seed(), Any, Fitness — the directive objective and a pluggable evaluator.  Fitness = (WinRate, Stable per-genome seed so the surrogate backtest is deterministic., A cheap, deterministic stand-in for a real backtest.      It rewards sane genome, Default evaluator used by the engine when none is injected. (+1 more)

### Community 28 - "self-update.mjs"
Cohesion: 0.19
Nodes (12): evaluateAsync(), create(), deleteAlerts(), list(), focus(), LAYOUT_NAMES, list(), setLayout() (+4 more)

### Community 29 - "evaluateAsync"
Cohesion: 0.23
Nodes (12): alertText(), auditTree(), auditVaultSize(), BINARY_EXT, checkVaultSize(), EVERY_MIN, maybeCheckOnMilestone(), NOTE_MILESTONE (+4 more)

### Community 30 - "brain.py"
Cohesion: 0.15
Nodes (12): alerts, batch, capture, chart, data, drawing, health, indicators (+4 more)

### Community 31 - "run.py"
Cohesion: 0.17
Nodes (9): The Biological Adaptive Brain — assembles the 15 regions and their pathways, ru, _parse_brain_scale(), J.A.R.V.I.S. Biological Adaptive Brain — architecture & hyperparameters.  The, Return per-region neuron counts at the current SCALE (min 64/region)., Return (scale_fraction, use_memmap). Never raises — falls back to 0.02., scaled_sizes(), J.A.R.V.I.S. Biological Adaptive Brain package., Four-channel neuromodulation: Dopamine (reward), Acetylcholine (attention), Nor (+1 more)

### Community 32 - "dependencies"
Cohesion: 0.12
Nodes (17): @fontsource/orbitron, mongodb, dependencies, dotenv, @fontsource/orbitron, mongodb, postprocessing, react-dom (+9 more)

### Community 33 - "seed.py"
Cohesion: 0.14
Nodes (12): cfg, dotDir, HOME, id, jarvisDir, NODES, OBS_CFG_DIR, OBS_JSON (+4 more)

### Community 34 - "bus.mjs"
Cohesion: 0.20
Nodes (11): BRIDGE_DIR, broadcast(), clients, connectNats(), RFC-6455, pollFileBridge(), publish(), server (+3 more)

### Community 35 - "db.mjs"
Cohesion: 0.33
Nodes (13): calcEMA(), calcRSI(), calcVWAP(), getBalances(), getCandles(), getOrderFill(), getPrice(), getSignal() (+5 more)

### Community 36 - "Settings.tsx"
Cohesion: 0.13
Nodes (21): connect(), findChartTarget(), getBottomBar(), getChartApi(), getChartCollection(), getMainSeriesBars(), KNOWN_PATHS, verifyAndReturn() (+13 more)

### Community 37 - "scalper-run.js"
Cohesion: 0.22
Nodes (12): ROWS, LiveSignal(), NextEntry(), pct(), VibeResearch(), Bar(), Pill(), Row() (+4 more)

### Community 38 - "BiologicalBrain"
Cohesion: 0.22
Nodes (5): BiologicalBrain, ndarray, Fires when an unrecognized pattern yields sustained high prediction         err, Drive the sensory cortex basal compartment with an external vector         (Tra, Brainstem monitors machine health; high load raises arousal/stress.

### Community 39 - "devDependencies"
Cohesion: 0.15
Nodes (13): devDependencies, @types/react, @types/react-dom, @types/three, typescript, vite, @vitejs/plugin-react, @types/react (+5 more)

### Community 40 - "db-up.mjs"
Cohesion: 0.19
Nodes (10): loadConfig(), saveConfig(), SaveResult, Accordion(), BROKERS, inp, MANDATE, Section (+2 more)

### Community 41 - "setup_obsidian.mjs"
Cohesion: 0.27
Nodes (10): compile(), ensurePineEditorOpen(), getConsole(), getErrors(), getSource(), newScript(), openScript(), save() (+2 more)

### Community 42 - "index.js"
Cohesion: 0.26
Nodes (11): _factors_path(), _genome_from_factor(), load_factors(), Any, GLE population seeding from Vibe-Trading's 452-alpha library (Directive 2.3.4)., Return the alpha-factor list, or [] if the library isn't available yet., Deterministic [0,1) from a factor name + gene salt (reproducible seeding)., Map one alpha factor deterministically onto a full, in-bounds genome. (+3 more)

### Community 43 - "pine.js"
Cohesion: 0.24
Nodes (7): ROOT, byId, PROFILES, offlineMode(), pickTier(), scoreComplexity(), TIERS

### Community 44 - "chatterbox_server.py"
Cohesion: 0.27
Nodes (9): assertSafeDate(), assertSafeRulesPath(), __dirname, getSession(), loadRules(), PROJECT_ROOT, saveSession(), SESSIONS_DIR (+1 more)

### Community 45 - "gen_profiles.mjs"
Cohesion: 0.17
Nodes (11): Setup Guide for Claude Code, Step 1: Clone and Install, Step 2: Set Up Rules, Step 3: Add to MCP Config, Step 4: Launch TradingView Desktop, Step 5: Restart Claude Code, Step 6: Verify Connection, Step 7: Run Your First Morning Brief (+3 more)

### Community 46 - "theme.ts"
Cohesion: 0.25
Nodes (8): current, DB_NAME, loadConfig(), LOCAL_FILE, mongoColl(), saveConfig(), URI, writeLocal()

### Community 47 - "Setup Guide for Claude Code"
Cohesion: 0.27
Nodes (9): listen(), _load(), _publish_command(), Whisper STT engine (:5003) — wake word "JARVIS", every command routed to CORE., Capture from the default mic once and transcribe (needs sounddevice)., _startup(), transcribe(), transcribe_bytes() (+1 more)

### Community 48 - "morning.js"
Cohesion: 0.22
Nodes (9): boot(), c, children, log(), procs, [PY, ...PY_PREFIX], PY_RAW, ROOT (+1 more)

### Community 50 - "config.mjs"
Cohesion: 0.29
Nodes (8): BaseModel, _load(), _nats_loop(), Chatterbox voice engine (:5002) — the custom cloned JARVIS voice.  POST /say, Say, speak(), _speak_sapi(), _startup()

### Community 52 - "Brain.tsx"
Cohesion: 0.27
Nodes (9): _pc_graph_overlay(), ndarray, Continuously runs the biological brain and streams state onto the NATS bus., A 256-d overlay from the latest PC-scan (server/pc/scan.mjs), or None., A stable 256-d overlay derived from the current alpha-factor set, or None., Sensory vector for one step. Base is the market oscillation placeholder     (fe, _sensory_from_market(), _text_to_vec() (+1 more)

### Community 53 - "start.mjs"
Cohesion: 0.20
Nodes (9): For Custom Analysis (per-symbol), For Screenshot Comparison, For Strategy Performance Comparison, Multi-Symbol Scanner, Step 1: Define the Scan, Step 2: Run the Scan, Step 3: Compile Results, Step 4: Report (+1 more)

### Community 54 - "Research.tsx"
Cohesion: 0.20
Nodes (9): Equity Curve Assessment, Key Metrics, Step 1: Gather Data, Step 2: Capture Visuals, Step 3: Analyze, Step 4: Generate Report, Step 5: Suggest Improvements, Strategy Performance Report (+1 more)

### Community 55 - "Multi-Symbol Scanner"
Cohesion: 0.18
Nodes (13): HexCard(), BrainDashboard(), ContextFabric(), COLS, WorkerLanes(), Hud(), C, F (+5 more)

### Community 56 - "Strategy Performance Report"
Cohesion: 0.33
Nodes (7): loadTvScript(), TradingViewChart(), Window, TRADE_SYMBOLS, TV_INTERVAL, TV_SYMBOL, tvSymbol()

### Community 57 - "TradingViewChart.tsx"
Cohesion: 0.22
Nodes (8): Chart Analysis Workflow, Cleanup, Step 1: Set Up the Chart, Step 2: Add Indicators, Step 3: Navigate to Key Areas, Step 4: Annotate, Step 5: Capture and Analyze, Step 6: Report

### Community 58 - "Chart Analysis Workflow"
Cohesion: 0.22
Nodes (8): Pine Script Development Loop, Step 1: Understand the Goal, Step 2: Pull Current Source (if modifying), Step 3: Write the Pine Script, Step 4: Push and Compile, Step 5: Fix Errors, Step 6: Verify on Chart, Step 7: Iterate

### Community 59 - "Pine Script Development Loop"
Cohesion: 0.56
Nodes (8): getReplayApi(), autoplay(), start(), status(), step(), stop(), trade(), wv()

### Community 60 - "replay.js"
Cohesion: 0.25
Nodes (8): scripts, build, bus, dev, preview, scan, scan:watch, typecheck

### Community 61 - "MANAGEMENT SECTIONS (required by Directive Section 0 — the only sections a session edits)"
Cohesion: 0.25
Nodes (7): Replay Practice Trading, Step 1: Setup, Step 2: Pre-Trade Analysis, Step 3: Step Through Bars, Step 4: Execute Trades, Step 5: Review, Tips

### Community 63 - "Replay Practice Trading"
Cohesion: 0.20
Nodes (5): Population, ndarray, Leaky Integrate-and-Fire population with four dendritic compartments.  Each ne, Allocate a per-neuron array. When cfg.USE_MEMMAP is set (big-brain mode,     Di, _zeros()

### Community 64 - "Neuromodulators"
Cohesion: 0.24
Nodes (4): BrainRunner, payload_to_json(), NATS-down fallback for the same three inbound channels: the daemon's         fi, R-STDP hook: a closed trade injects reward into the motor pathways.

### Community 65 - "Population"
Cohesion: 0.25
Nodes (6): A. PROJECT OVERVIEW (brief summary + current state), B. COMPLETED STEPS CHANGELOG (exactly what has been done), C. NEXT IMMEDIATE STEPS (exact tasks next), D. OPERATOR (BOSS) RUNBOOK — blockers a session cannot do alone, E. KEY FILES MAP, MANAGEMENT SECTIONS (required by Directive Section 0 — the only sections a session edits)

### Community 66 - "Contributing"
Cohesion: 0.29
Nodes (6): Contributing, Development, Pull Requests, Scope, What's in scope, What's out of scope

### Community 67 - "SynapseGroup"
Cohesion: 0.29
Nodes (4): BANNER, interval, PULSE, readline

### Community 69 - "scripts"
Cohesion: 0.33
Nodes (5): description, name, private, type, version

### Community 70 - "pine_push.js"
Cohesion: 0.33
Nodes (5): escaped, src, srcPath, t, targets

### Community 71 - "Security Policy"
Cohesion: 0.33
Nodes (5): Best Practices for Users, Out of Scope, Reporting a Vulnerability, Scope, Security Policy

### Community 72 - "stream.js"
Cohesion: 0.23
Nodes (16): fetchAllPanes(), fetchLabels(), fetchLastBar(), fetchLines(), fetchQuote(), fetchTables(), fetchValues(), pollLoop() (+8 more)

### Community 73 - "e2e.test.js"
Cohesion: 0.53
Nodes (4): apiExists(), ensureEditor(), evaluate(), sleep()

### Community 75 - "SOUL — JARVIS-BACKTEST"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-BACKTEST

### Community 76 - "SOUL — JARVIS-BREAKDOWN"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-BREAKDOWN

### Community 77 - "SOUL — JARVIS-CORE"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-CORE

### Community 78 - "SOUL — JARVIS-MARKET"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-MARKET

### Community 79 - "SOUL — JARVIS-NEWS"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-NEWS

### Community 80 - "SOUL — JARVIS-PC"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-PC

### Community 81 - "SOUL — JARVIS-PINESCRIPT"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-PINESCRIPT

### Community 82 - "SOUL — JARVIS-STRATEGY"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-STRATEGY

### Community 83 - "SOUL — JARVIS-TRADEREPORT"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-TRADEREPORT

### Community 84 - "SOUL — JARVIS-VALIDATOR"
Cohesion: 0.50
Nodes (3): Isolation, Prime directive, SOUL — JARVIS-VALIDATOR

### Community 85 - "performance-analyst.md"
Cohesion: 0.50
Nodes (3): Analysis Framework, Data Gathering, Output

### Community 86 - "pine_pull.js"
Cohesion: 0.50
Nodes (3): outPath, t, targets

### Community 102 - "PlexusSphere.tsx"
Cohesion: 0.31
Nodes (7): @react-three/fiber, dotTexture(), PlexusProps, PlexusSphere(), OrbCanvas(), SUN, types

### Community 103 - "PlexusScene.tsx"
Cohesion: 0.25
Nodes (4): ProfileNode(), rowX(), ROW_NODES, RowNode

### Community 104 - "lib"
Cohesion: 0.50
Nodes (4): DOM, DOM.Iterable, ES2020, lib

### Community 105 - "include"
Cohesion: 0.50
Nodes (3): src, vite.config.ts, include

### Community 106 - "cdp-quote.mjs"
Cohesion: 0.18
Nodes (16): analyse(), CDP_PORT, ema(), EMA_FAST, EMA_SLOW, ensureClient(), findChartTarget(), findFVG() (+8 more)

## Knowledge Gaps
- **429 isolated node(s):** `node`, `name`, `private`, `version`, `type` (+424 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `checkMic()` connect `cdp-quote.mjs` to `getClient`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Why does `makeBus()` connect `Decision Tree — Which Tool When` to `server.js`, `cdp-quote.mjs`, `test_gle.py`, `package.json`, `useStore`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **What connects `node`, `name`, `private` to the rest of the system?**
  _429 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `server.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11083743842364532 - nodes in this community are weakly interconnected._
- **Should `evaluate` be split into smaller, more focused modules?**
  _Cohesion score 0.07678075855689177 - nodes in this community are weakly interconnected._
- **Should `solar.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.10114942528735632 - nodes in this community are weakly interconnected._