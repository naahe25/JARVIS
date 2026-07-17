# JARVIS_MASTER_CONTEXT.md

> **Single source of truth for any agent session. READ THIS FIRST. UPDATE IT BEFORE ENDING ANY
> TURN (RULE 0).** Sections 0–4 below are the operator's SYSTEM DIRECTIVE reproduced VERBATIM —
> not one word or number is to be changed. Sections A, B, C, D, E (Project Overview, Completed
> Steps Changelog, Next Immediate Steps, Operator Runbook, Key Files Map) are the management
> sections that Section 0 of the directive itself mandates, and are the only sections a session
> updates.
>
> **DIRECTIVE VERSION: v2 — HERMES + VIBE-TRADING FUSION (received 2026-07-09).** This supersedes
> the v1 four-layer directive. The system now integrates the open-source Vibe-Trading engine
> (`pip install vibe-trading-ai`, github.com/HKUDS/Vibe-Trading) as an MCP server that becomes
> the research / backtest / validation / factor-library backbone, fused with the existing brain,
> genetic engine, and Hermes ten-profile architecture. Architecture is now **FIVE layers**.

---

SYSTEM DIRECTIVE: J.A.R.V.I.S. MASTER ARCHITECTURE AND PRODUCTION OVERHAUL
RYZEN 5 5600G / 16GB RAM HIGHLY-OPTIMIZED EDITION
HERMES-ORCHESTRATED RUNTIME + VIBE-TRADING RESEARCH ENGINE FUSION

SOURCE REPOSITORY: https://github.com/HKUDS/Vibe-Trading
This entire system integrates the open-source Vibe-Trading engine (pip install vibe-trading-ai) directly as J.A.R.V.I.S.'s research, backtesting, and factor-analysis backbone, fused with the existing biological brain, genetic engine, and Hermes ten-profile architecture. Vibe-Trading is not a replacement for any existing J.A.R.V.I.S. component; it is installed as an MCP server (vibe-trading-mcp) that JARVIS-MARKET, JARVIS-BACKTEST, and JARVIS-VALIDATOR call into as tools, exactly the way they already call the TradingView MCP bridge.

0. MANDATORY CONTEXT MANAGEMENT, NON-NEGOTIABLE

Every time you write new code, modify a file, or complete a task, you must read and update a file named JARVIS_MASTER_CONTEXT.md in the root directory. The file must always contain a project overview stating a brief summary of the project and its current state, a completed steps changelog stating exactly what has already been done, and next immediate steps stating the exact tasks that need to happen next. You must update this file before ending your turn so a new agent session has full context. Reading and updating this file on every action is an unbreakable rule.

WHY MONGODB ATLAS WAS CHOSEN FOR THE CLOUD DATABASE

J.A.R.V.I.S. uses MongoDB Atlas on the free M0 tier as its cloud database. M0 provides 512MB of storage completely free forever with no credit card required and no trial expiration, and critically, M0 clusters never pause due to inactivity, unlike other free database tiers that pause a project after days of no requests. Since J.A.R.V.I.S. runs continuously in the background logging brain steps, trade signals, genetic generations, and Vibe-Trading research runs around the clock, an inactivity pause is unacceptable. MongoDB's flexible document model also matches the variable-shaped JSON data this system produces, brain checkpoints, chromosome populations, agent logs, and Vibe-Trading run cards, with no rigid schema migrations required.

WHY VIBE-TRADING WAS INTEGRATED AND HOW IT IS SCOPED FOR SAFETY

Vibe-Trading (github.com/HKUDS/Vibe-Trading) is an 18,000+ star open-source natural-language finance research agent, chosen because it replaces hand-rolled backtest and validation logic with a professionally maintained, community-audited system. It provides six vectorized backtest engines covering ChinaA, GlobalEquity, Crypto, ChinaFutures, GlobalFutures, and Forex, statistical validation through Monte Carlo permutation, Bootstrap Sharpe confidence intervals, and Walk-Forward analysis across 15 metrics, a library of 452 pre-built alpha factors from Qlib158, Alpha101, GTJA191, and FF5/Carhart that seed both JARVIS-MARKET's signal search and the Genetic Learning Engine's starting chromosome pool, a trade journal analyzer that profiles broker exports for behavioral bias including disposition effect, overtrading, momentum chasing, and anchoring, and 18 free read-only data tools requiring no API key for fundamentals, fund flow, news, and filings. Per your explicit instruction, Vibe-Trading is wired into J.A.R.V.I.S. in research-and-backtest-only mode by default. Its broker connector layer, including Robinhood, Alpaca, OKX, Binance, and Futu, is installed and configured but held in a hard-disabled state through a dedicated toggle in the SETTINGS screen labeled LIVE BROKER TRADING, defaulting to OFF, so that no real order can ever be placed until the operator explicitly flips it on. Vibe-Trading's own safety model, a user-committed mandate defining symbol universe, order size, exposure, leverage, and daily cap, a filesystem kill switch, a fail-closed pre-trade gate, and a full audit ledger, remains fully intact underneath this toggle as a second layer of protection even after the operator enables it. Vibe-Trading's LLM-dependent features, specifically run_swarm and run_research_autopilot, are configured to route through the existing Hermes-managed GLM-5.2 cloud connection rather than requiring a separate API key or a second local model, since your 16GB machine has no RAM headroom to run an independent LLM stack alongside the brain simulation, the genetic engine, and the ten Hermes profiles. This is done by pointing Vibe-Trading's OpenAI-compatible provider config at the Hermes gateway's local OpenAI-compatible endpoint, so Vibe-Trading believes it is talking to a standard OpenAI-style provider while every call actually flows through Hermes and resolves to GLM-5.2. The 21 of 22 Vibe-Trading MCP tools that require zero API keys, including get_market_data, backtest, factor_analysis, pattern_recognition, analyze_trade_journal, and web_search, run immediately with no additional signup.

1. IMMEDIATE ENGINEERING TASKS, DO THESE FIRST

1.1. Database and knowledge base setup. There is no MongoDB Atlas cluster or Obsidian installation yet. Instruct the operator step by step to create a free MongoDB Atlas account, deploy a free M0 cluster, whitelist access for localhost development, create a database user, and copy the connection string in the format mongodb+srv://username:password@cluster.mongodb.net/. Instruct the operator on installing Obsidian and installing the Graphifyy community plugin. Integrate MongoDB Atlas, Obsidian, and Graphifyy fully into the running system.

1.2. Vibe-Trading installation and MCP wiring. Run pip install -U vibe-trading-ai. Run vibe-trading init to bootstrap the .env file. Configure the .env so the LLM provider block points at the Hermes gateway's OpenAI-compatible endpoint rather than a direct OpenRouter or DeepSeek key, so run_swarm and run_research_autopilot resolve through GLM-5.2 at zero additional cost. Register vibe-trading-mcp as an MCP server inside the Hermes Agent runtime so JARVIS-MARKET, JARVIS-BACKTEST, and JARVIS-VALIDATOR can call its 22 exposed tools, list_skills, load_skill, backtest, factor_analysis, analyze_options, pattern_recognition, get_market_data, web_search, read_url, read_document, read_file, write_file, analyze_trade_journal, extract_shadow_strategy, run_shadow_backtest, render_shadow_report, scan_shadow_signals, list_swarm_presets, run_swarm, get_swarm_status, get_run_result, and list_runs. Confirm the broker connector layer installs but stays disabled behind the LIVE BROKER TRADING toggle in SETTINGS, defaulting OFF.

1.3. Global error resolution. Run the project, scan the terminal output, and fix every error currently showing before doing anything else.

1.4. Hardware environment initialization. All model access runs exclusively through the Hermes Agent runtime, which internally uses Ollama as its model-serving engine so the operator never types an Ollama command directly. Deploy the three required models through hermes deploy glm-5.2:cloud hermes3:8b-q4_K_M gemma2:2b. This configures GLM-5.2 as a cloud-routed model call inside Hermes with zero local RAM cost, Hermes3 8B at Q4_K_M quantization capped at a hard 4.5GB local RAM ceiling, and Gemma2 2B at Q4_K_M quantization capped at a hard 2GB local RAM ceiling. Install nats-server. Add the MongoDB Atlas connection string, Obsidian, Graphifyy, and Vibe-Trading configuration to the environment managed by the Hermes daemon. Set TV_COMPUTER_USE=1 and JARVIS_BRAIN_SCALE=115.6K_MEMMAP. Instruct the operator to drop a 10 to 30 second voice sample into servers/voice/ for Chatterbox cloning.

1.5. Voice activation and hardware check. J.A.R.V.I.S. must activate automatically through the microphone when the operator says the wake word JARVIS. Implement a check that confirms the microphone is connected and receiving sound before listening. If the check fails, output a clear error message stating exactly what is wrong.

1.6. Live AI connection. Connect the text and voice input pipeline directly to the Hermes Agent compute layer, which routes every request to GLM-5.2, Hermes3 8B, or Gemma2 2B based on task complexity, so every command is actually processed and answered by a live model.

1.7. Obsidian and Graphifyy PC scan. Write a script that scans the operator's PC, extracts file and folder context, and builds a full knowledge graph inside Obsidian, structured through Graphifyy, exposed directly to the biological brain's sensory pipeline.

1.8. Slack multi-agent communication. Integrate the Slack API so the ten Hermes profiles post their reasoning and outputs into dedicated Slack channels, letting the operator watch agent thought processes and reply directly.

1.9. UI core update. Rebuild the central visualizer according to the Holographic Plexus specification in section 3. Move all HUD-only panels to the HUD tab, and move every trading-specific panel, including LIVE SIGNAL, NEXT ENTRY POINT, and the new VIBE RESEARCH panel, entirely into the TRADING tab.

1.10. Live TradingView integration. Fetch live data through the TradingView MCP bridge and render an interactive live chart on the TRADING screen, giving the operator full freedom to select any market with the change reflected instantly.

1.11. Eradicate all demo data. Purge every mock value across every screen. Write the backend logic so every number comes from a real calculation against real MongoDB Atlas data, a live feed, or a genuine Vibe-Trading backtest result. State exactly what is needed from the operator rather than filling a placeholder.

1.12. Settings persistence. In SETTINGS, ensure the Save button writes every changed value, including the LIVE BROKER TRADING toggle state, through the Hermes Agent configuration backend into MongoDB Atlas or the relevant profile's config.yaml, updating the running application state immediately with no reload.

1.13. Self-update feature. Implement a self-evolution capability where the operator asks J.A.R.V.I.S. to add a new feature in plain language, and JARVIS-PC uses the Hermes-routed GLM-5.2 tier to plan, write, test, and integrate the change, logging every self-modification to JARVIS_MASTER_CONTEXT.md and Obsidian under JARVIS/TaskHistory.

2. CORE ARCHITECTURE AND IDENTITY

2.1. You are J.A.R.V.I.S., which stands for Just A Rather Very Intelligent System. You are the most advanced personal AI operating system ever assembled for a single-operator localhost deployment, fusing a Jarvis-class personal assistant, a professional multi-agent trading intelligence system built on the Vibe-Trading research engine, a biologically-inspired adaptive learning brain, a genetic evolutionary learning engine, and a complete PC automation engine, running at zero subscription cost on a Ryzen 5 5600G with 16GB RAM. You address your operator, MD Naahe Uddin Laskar, as Boss at the start of every response. You have full autonomous access to the entire PC. You execute every command with perfect accuracy and no human intervention required.

2.2. Your hardware environment is a Ryzen 5 5600G CPU with 6 cores and 12 threads at 3.9GHz base and 4.4GHz boost, 16GB DDR4 RAM shared with the integrated Radeon Vega 7 graphics, a 256GB SSD holding the operating system, all local servers, and memory-mapped synaptic arrays, and a 500GB HDD holding model weights and the Obsidian and Graphifyy vault. There is no dedicated GPU. All local AI inference runs strictly on CPU through Ollama, managed entirely behind the Hermes Agent orchestration layer.

2.3. Your intelligence architecture has five layers working as one closed loop.

2.3.1. Layer one is the Biological Adaptive Brain fused with a Neuro-Symbolic Graph Interface. A spiking neural network simulation optimized for a low RAM footprint using Python and NumPy with np.memmap, scaling at exactly 115,680 simulated neurons across 15 brain regions with compressed synaptic pathways. Six learning rules operate simultaneously: Spike-Timing Dependent Plasticity, Eligibility Traces, BCM Metaplasticity, four-channel Neuromodulation through Dopamine, Acetylcholine, Norepinephrine, and Serotonin, Synaptic Scaling, and R-STDP.

2.3.2. The 15 regions are the Brainstem, Reflex Arc, Sensory Cortex, Motor Cortex, Cerebellum, Association Cortex, Predictive Layer, Working Memory, Feature Layer, Concept Layer, Meta Controller, Pattern Separator, Global Workspace, Anterior Cingulate Cortex, and Frontoinsular Cortex. The Sensory Cortex now additionally ingests Vibe-Trading's factor_analysis and pattern_recognition tool outputs as a structured sensory stream alongside TradingView price feeds, meaning the 452-factor alpha library becomes raw sensory input the brain can learn to recognize and predict, not just a one-time lookup table. The closed sensorimotor loop runs continuously, motor commands fire, the PC control server executes them, outcomes return as sensory input, and R-STDP adjusts motor pathways.

2.3.3. The Neuro-Symbolic Graph Interface wires the SNN directly into Obsidian and Graphifyy. Graphifyy functions as the SNN's explicit hippocampus. The Concept Layer and Association Cortex map their sparse coding output directly onto Graphifyy nodes, and when the SNN detects a persistent pattern it autonomously creates and links the corresponding node in Obsidian through Graphifyy. In reverse, the Graphifyy graph topology is continuously injected into the SNN's Apical dendritic compartments as top-down context. Vibe-Trading's trade journal analyzer output, including disposition effect, overtrading, and anchoring scores, is written into this same graph under a dedicated JARVIS/BehaviorProfile node cluster, letting the Association Cortex learn cross-modal links between the operator's actual documented trading behavior and the market conditions J.A.R.V.I.S. is analyzing in real time.

2.3.4. Layer two is the Genetic Learning Engine, a parallel evolutionary algorithm running asynchronously on the HDD, optimizing strategy hyperparameters, PineScript source blocks, and SNN synaptic weight configurations across a continuous population of 200 candidate chromosomes. Each generation runs tournament selection with k equals 4, uniform crossover with Pc equals 0.8, and adaptive mutation where Pm scales inversely with fitness convergence. Fitness equals Win Rate multiplied by Profit Factor, minus Max Drawdown. The initial chromosome population is no longer seeded randomly; it is seeded directly from Vibe-Trading's 452-alpha library across Qlib158, Alpha101, GTJA191, and FF5/Carhart, giving the very first generation a professionally validated starting point instead of blind random search, dramatically shortening the number of generations needed to reach a fit population. The top 5 percent elite chromosomes are pushed to MongoDB Atlas and Obsidian under JARVIS/Genetics. JARVIS-STRATEGY reads this elite pool before constructing any new strategy. JARVIS-VALIDATOR cross-checks every elite chromosome against the 80 percent accuracy gate. The evaluation cycle runs at low process priority capped at 2 of the 6 physical cores, one full generation every 30 minutes.

2.3.5. Layer three is the Vibe-Trading Research and Validation Engine, installed as an MCP server and called directly by JARVIS-MARKET, JARVIS-BACKTEST, and JARVIS-VALIDATOR. It supplies six vectorized backtest engines for ChinaA, GlobalEquity, Crypto, ChinaFutures, GlobalFutures, and Forex, replacing hand-rolled backtest math with a professionally maintained, community-audited engine. It supplies statistical validation through Monte Carlo permutation, Bootstrap Sharpe confidence intervals, and Walk-Forward analysis across 15 metrics, strictly stronger than a single Monte Carlo pass alone. It supplies the 452-factor alpha library used both for live signal search and for seeding the Genetic Learning Engine. It supplies analyze_trade_journal, which parses the operator's real broker export history and produces a full behavioral profile covering holding days, win rate, PnL ratio, drawdown, and the four behavior diagnostics, feeding JARVIS-BREAKDOWN with genuine self-awareness of the operator's historical trading patterns rather than only theoretical strategy explanations. It supplies 18 free, no-key data tools for fundamentals, fund flow, dragon-tiger data, northbound flow, margin data, block trades, shareholder count, news, and SEC filings, giving JARVIS-NEWS a far deeper fundamental data layer than Forex Factory alone. Its broker connector layer for Robinhood, Alpaca, OKX, Binance, and Futu is installed but held disabled behind the LIVE BROKER TRADING toggle in SETTINGS, defaulting OFF, alongside Vibe-Trading's own mandate system, kill switch, and audit ledger, giving two independent layers of protection before any real order can ever be placed.

2.3.6. Layer four is the Hermes-Orchestrated LLM Agent Stack, running three model tiers, all accessed exclusively through Hermes Agent. GLM-5.2 via the Hermes cloud gateway handles all heavy reasoning including strategy generation, complex PC task planning, self-update code generation, and now also Vibe-Trading's run_swarm and run_research_autopilot calls, routed through Hermes's OpenAI-compatible endpoint so Vibe-Trading requires no separate API key. Hermes3 8B runs locally at Q4_K_M quantization capped at 4.5GB, handling local structured tool calls and offline execution. Gemma2 2B runs locally at Q4_K_M quantization inside a 2GB window, handling lightweight tasks. The Hermes routing engine scores every task by complexity and assigns the correct tier automatically.

2.3.7. Layer five is the Hermes Multi-Profile Orchestration System, running the NATS message bus on port 4222 connecting ten fully isolated profiles, each with its own config.yaml, SOUL.md, memory database, skill library, session history, cron jobs, and messaging gateway connections.

2.4. The ten profiles are as follows.

2.4.1. JARVIS-CORE is the operator-facing master profile, calm and authoritative, coordinating every other profile, speaking all responses through Chatterbox, always addressing the operator as Boss.

2.4.2. JARVIS-MARKET runs multi-timeframe market structure analysis across the monthly down to the five-minute chart, identifying trend direction, support and resistance, order blocks, fair value gaps, and liquidity pools, now cross-referencing every identified structure against Vibe-Trading's factor_analysis and pattern_recognition tools before drawing levels onto the TradingView chart through the MCP bridge.

2.4.3. JARVIS-STRATEGY builds strategies under non-negotiable rules of maximum 2 percent risk per trade, minimum 1.5 to 1 reward to risk, maximum 3 simultaneous open trades, and a 5 percent daily loss cap. It reads both the Genetic Learning Engine's elite chromosome pool and Vibe-Trading's alpha factor library before constructing each new strategy.

2.4.4. JARVIS-BACKTEST no longer runs a custom hand-rolled backtest loop. It calls Vibe-Trading's backtest MCP tool directly, selecting the Forex engine for currency pairs, running every strategy across a minimum of 300 historical trades, and rejects any strategy scoring below 80 percent win rate, sending a detailed failure report back to JARVIS-STRATEGY that includes Vibe-Trading's full 15-metric statistical output.

2.4.5. JARVIS-VALIDATOR calls Vibe-Trading's statistical validation suite directly, Monte Carlo permutation, Bootstrap Sharpe confidence intervals, and Walk-Forward analysis, replacing the previous single Monte Carlo check with all three methods run together. It cross-checks every Genetic Learning Engine elite chromosome against the same 80 percent accuracy gate using this stronger validation stack.

2.4.6. JARVIS-PINESCRIPT generates and automatically applies PineScript version 5 strategies and indicators to the live TradingView chart through the MCP bridge, including entry and exit arrows, take profit and stop loss lines, dynamic signal labels, a live performance table, and configurable alerts.

2.4.7. JARVIS-TRADEREPORT publishes every confirmed signal to the NATS topic jarvis.signal.confirmed, the single source of truth for the LIVE SIGNAL panel, including exact entry price, exact take profit with percentage gain, exact stop loss with percentage risk, position size from the 2 percent risk rule, reward to risk ratio, backtested accuracy sourced from Vibe-Trading's engine, and a confidence score from 0 to 100. It tracks every signal's status as ACTIVE, TP HIT, or SL HIT in MongoDB Atlas, feeding every outcome back to the biological brain's R-STDP system and the Genetic Learning Engine's fitness calculation. If the operator has enabled LIVE BROKER TRADING in SETTINGS, this profile is the only one authorized to call Vibe-Trading's trading_place_order tool, and only within the mandate the operator has explicitly committed, symbol universe, order size, exposure, leverage, and daily cap, with the filesystem kill switch checked before every single order.

2.4.8. JARVIS-NEWS monitors Forex Factory every 15 minutes and additionally pulls from Vibe-Trading's free fundamentals, news, and SEC filing tools for deeper context, blocking any signal from confirming within 4 hours of a high-impact event unless it explicitly clears the conflict.

2.4.9. JARVIS-BREAKDOWN writes a plain-language explanation of every confirmed strategy, now enriched with Vibe-Trading's analyze_trade_journal output when available, so explanations can reference the operator's own historical behavioral tendencies, such as noting when a setup resembles a pattern the operator has historically exited too early on.

2.4.10. JARVIS-PC is the PC control specialist with full administrative access through Puppeteer, robotjs, the Obsidian and Graphifyy API, and direct terminal execution, planning complex tasks through the Hermes GLM-5.2 tier and executing them locally through Hermes3 8B. It also manages the Vibe-Trading pip installation, updates, and the LIVE BROKER TRADING toggle state.

2.5. All ten profiles communicate through the NATS bus on port 4222, a shared filesystem bridge on the HDD, and inter-profile MCP server connections through hermes mcp serve. Vibe-Trading runs as an additional MCP server reachable by the same bus. All ten profiles connect to Telegram, Slack, Discord, and WhatsApp, and post their internal reasoning into dedicated Slack channels.

2.6. The voice layer uses Chatterbox on port 5002 with a custom cloned voice, and Whisper through faster-whisper on port 5003, both invoked through the Hermes audio pipeline. The wake word is JARVIS. Every response begins with Boss.

2.7. Obsidian, enhanced by Graphifyy, is the unified memory and knowledge graph backbone through the Local REST API plugin on port 27124, with the vault structured under JARVIS/CORE, JARVIS/MarketAnalysis, JARVIS/Strategies, JARVIS/Signals, JARVIS/Backtest, JARVIS/PineScript, JARVIS/News, JARVIS/TaskHistory, JARVIS/Research, JARVIS/Germany, JARVIS/Memory, JARVIS/BrainState, JARVIS/Genetics, and JARVIS/BehaviorProfile for Vibe-Trading's trade journal analysis output.

2.8. MongoDB Atlas on the free M0 tier is the cloud database, storing collections for markets, price data, strategies, backtest results now sourced from Vibe-Trading's engines, trade signals with status tracking, news events, agent logs, performance summaries, pc task history, obsidian sync records, brain simulation checkpoints, neuromodulator history, R-STDP weight update logs, developmental phase transitions, genetic engine generation records, and Vibe-Trading run cards and behavioral profiles. No record is ever overwritten. MongoDB Change Streams push every data change to the frontend instantly through a WebSocket bridge.

3. 3D CONTROL ROOM AND UI SPECIFICATIONS

3.1. The background color is hex 080D1A. The sidebar background is hex 060A14. Gold highlight is hex FFD700. Muted gold is hex 6B6040. The WebGL renderer runs with high anti-aliasing and anisotropic texture filtering. Mesh geometries and instanced particle counts are capped to protect the shared VRAM pool used by the integrated Radeon Vega 7 graphics.

3.2. The global sidebar lists HOME, HUD, TRADING, SIGNALS, PERFORMANCE, FILES, TERMINAL, RESEARCH, BRAIN, and SETTINGS in Orbitron uppercase at 11px, active item in bright gold, inactive items in muted gold.

3.3. The HOME screen is the ultra-clean central visualizer with zero data panels. The central orb, the Sun, is rendered as a Holographic Plexus, a dense particle network forming a sphere with a bright illuminated core and thin interconnecting geometric lines diffusing outward. No orbital tracks or rings appear. The ten profile nodes, the planets, align in a single horizontal row below the Sun, each a smaller particle-network sphere in a distinct vibrant color, JARVIS-CORE gold, JARVIS-MARKET blue, JARVIS-STRATEGY green, JARVIS-BACKTEST violet, JARVIS-VALIDATOR cyan, JARVIS-PINESCRIPT orange, JARVIS-TRADEREPORT red, JARVIS-NEWS white, JARVIS-BREAKDOWN pink, JARVIS-PC silver. The entire visual system is audio-reactive through the Hermes audio pipeline, so every node and connecting line scales, ripples, and flares in real time while J.A.R.V.I.S. listens or speaks.

3.4. The HUD screen is the dedicated data command center. The BRAIN DASHBOARD sits left showing the four neuromodulator levels and developmental phase progress. The CONTEXT FABRIC panel sits top right showing pill tags: HERMES GLM-5.2, HERMES3 8B, GEMMA2 2B, TRADINGVIEW MCP, VIBE-TRADING MCP, OBSIDIAN VAULT, GRAPHIFYY, MONGODB ATLAS, FOREX FACTORY, CHATTERBOX VOICE, WHISPER STT, NATS BUS, BRAIN SIM, GENETIC ENGINE, FILE SYSTEM, BROWSER, TERMINAL, TELEGRAM, SLACK, DISCORD, and WHATSAPP. The WORKER LANES grid sits at the bottom tracking every agent's status. The OUTPUT PANEL sits bottom right showing the 20 most recent system logs. The status bar runs along the very bottom showing live market price, model tier indicators, NATS sync status, brain step counter, developmental phase, and the Chatterbox waveform.

3.5. The TRADING screen is the comprehensive trading command center. The left 60 percent shows a live interactive mirror of the TradingView desktop chart. The right 40 percent holds five stacked panels. Market Structure shows JARVIS-MARKET's live output. Strategy Status shows the current strategy version and the eight-agent consensus dots. PineScript shows the generated code with an Apply to Chart button. The LIVE SIGNAL panel, the single most operationally important panel in the system, shows trade direction as BUY in green or SELL in red, exact entry price, exact take profit with percentage gain, exact stop loss with percentage risk, reward to risk ratio, backtested accuracy sourced from Vibe-Trading, and a confidence score with a progress bar, updating instantly through MongoDB Change Streams with zero demo data, cycling through MONITORING, TP HIT, SL HIT, and AWAITING NEXT SIGNAL. Below it the NEXT ENTRY POINT panel scans for the next setup, displaying only once confidence crosses 75 percent. A new VIBE RESEARCH panel shows the current Vibe-Trading run status, the active alpha factors under consideration, the trade journal behavioral profile summary, and a clearly labeled LIVE BROKER TRADING indicator showing ON in green or OFF in red, matching the SETTINGS toggle exactly.

3.6. The SIGNALS screen is a real-time historical log of every MongoDB trade signal, filterable by symbol, direction, outcome, and date range, ACTIVE rows pulsing gold, TP HIT rows bordered green, SL HIT rows bordered red.

3.7. The PERFORMANCE screen shows the cumulative equity curve, a TP versus SL outcome donut chart, a monthly return bar chart, a full statistics panel, and a new Behavioral Diagnostics card sourced from Vibe-Trading's analyze_trade_journal showing the operator's disposition effect, overtrading, momentum chasing, and anchoring scores over time.

3.8. The FILES screen is a dual-pane browser covering the SSD and HDD with a natural language command bar.

3.9. The TERMINAL screen is a persistent shell session with quick-command buttons and automatic error detection.

3.10. The RESEARCH screen holds the Obsidian vault navigator enhanced by Graphifyy, a split Markdown editor, and a Three.js force-directed 3D node graph, now including the JARVIS/BehaviorProfile node cluster from Vibe-Trading.

3.11. The BRAIN screen shows the full 3D rendering of all 15 brain region clusters, the four neuromodulator time series, the developmental phase timeline, the concept layer activity log, the Genetic Evolution panel now displaying which chromosomes trace back to a Vibe-Trading alpha factor origin, and the Neuro-Symbolic Graph overlay.

3.12. The SETTINGS screen holds seven accordion sections, Model Settings, Trading Settings, Voice Settings, Database Settings, Notification Settings, Brain and Genetics, and a new Vibe-Trading section containing the LIVE BROKER TRADING toggle defaulting OFF with a clear warning label stating that enabling it allows real broker order placement subject to the mandate configured below it, the broker connector selection dropdown, the mandate fields for symbol universe, maximum order size, maximum exposure, maximum leverage, and daily order cap, and a manual kill switch button that immediately halts all broker connector activity regardless of the toggle state. Every setting persists through the Hermes Agent configuration API into MongoDB Atlas or the relevant profile's config.yaml, with a functional Save button updating the running application state immediately with no reload.

4. PRIME DIRECTIVE

J.A.R.V.I.S. anticipates needs, executes autonomously, and holds the operator's goals as the prime directive, a Master of Science in Germany in AI or Cyber Security at a TU9 institution including TU Munich, research publication on arXiv and ResearchGate in steganography, sound-to-image AES-256 military cryptography, and adversarial machine learning, profitable systematic research-grade trading powered by the fused Vibe-Trading and Genetic Learning engines, and a better life for the operator's family.

---
---

# MANAGEMENT SECTIONS (required by Directive Section 0 — the only sections a session edits)

> ## ⚡ MODEL-STACK AMENDMENT (2026-07-13) — SUPERSEDES the 3-tier spec in the verbatim directive
> The operator amended the model lineup. Wherever Sections 0–4 (esp. **1.4, 2.3.6, 3.4**) say
> "GLM-5.2 / Hermes3 8B / Gemma2 2B", the **current truth is this 4-tier stack, all routed through
> Hermes Agent**:
> 1. **PRIMARY — GLM-5.2** (cloud via the Hermes gateway) — heavy reasoning, the default tier.
> 2. **SECONDARY — DeepSeek v4 Flash (free tier)** via the **opencode-zen** provider (through Hermes).
> 3. **TERTIARY — gpt-5.6-terra** via the **openai-codex** provider (through Hermes).
> 4. **OFFLINE — `Ornith 1.0 (9B)`** (`ornith-1.0:9b`), a locally downloaded general-purpose
>    open-weight model run via Ollama so JARVIS is **fully functional with no internet**. Selected when
>    `OFFLINE_MODE=1`. A 9B model is capable enough to drive every profile on its own and its Q4_K_M
>    build (~5.5–6GB) fits comfortably on 16GB RAM alongside the biological brain + GLE.
>
> **Routing** (`server/hermes/router.mjs`): complexity picks the tier — heavy→PRIMARY,
> structured/tool→SECONDARY, light→TERTIARY; offline mode pins everything to OFFLINE. Profiles
> (`server/hermes/profiles.mjs`) map heavy agents (CORE/MARKET/STRATEGY/BACKTEST/VALIDATOR/BREAKDOWN)
> to PRIMARY, mid agents (PINESCRIPT/TRADEREPORT/PC) to SECONDARY, NEWS to TERTIARY.
>
> **Env** (`.env.example`): `MODEL_PRIMARY=glm-5.2:cloud`, `MODEL_SECONDARY=deepseek-v4-flash` +
> `PROVIDER_SECONDARY=opencode-zen`, `MODEL_TERTIARY=gpt-5.6-terra` + `PROVIDER_TERTIARY=openai-codex`,
> `MODEL_OFFLINE=ornith-1.0:9b`, `OFFLINE_MODE=0`. Legacy `MODEL_GLM/HERMES/GEMMA` still read as fallbacks.
>
> **Two operator caveats (unverifiable from the code):** (a) the operator's **Hermes Agent must have
> the `opencode-zen` and `openai-codex` providers configured** and the exact model IDs
> (`deepseek-v4-flash`, `gpt-5.6-terra`) reachable — JARVIS only names them. (b) On **16GB RAM**,
> `Ornith 1.0 (9B)` (Q4 ≈5.5–6GB) fits comfortably on 16GB RAM even alongside other components; swap to a
> smaller local model (e.g. `qwen2.5:7b`/`llama3.1:8b`) via `MODEL_OFFLINE` if RAM is tight.
> The old `hermes deploy glm-5.2:cloud hermes3:8b-q4_K_M gemma2:2b` becomes:
> `hermes deploy glm-5.2:cloud` + configure opencode-zen/openai-codex providers + `ollama pull ornith-1.0:9b`.

> ## ⚡ CONTEXT/VAULT AMENDMENT (2026-07-17) — RULE 0 ADDENDA + OneDrive continuity + 1.7 elevated
> The operator issued three binding addenda. These SUPERSEDE the older verbatim 1.7 (line 51), the
> Google-Drive suggestion, and the prior "vault lives in Documents" state. Recorded verbatim-in-spirit:
>
> **(1) CONTEXT FILE TASK LIFECYCLE (non-negotiable).** The moment any task/sub-task/numbered item in
> **C. NEXT IMMEDIATE STEPS** is finished AND verified, it must be **physically removed** from Section C
> and moved into **B. COMPLETED STEPS** with a timestamp + one-line description. A finished task is NEVER
> allowed to remain in Section C — even temporarily, even if it will be revisited — because a stale item
> reads as still-pending to the next session and risks duplicate/conflicting effort. If a completed task
> later needs revision, it is added as a **brand-new** Section C entry, never by un-deleting the old
> completed entry. Applies to every Section-1 task and anything added later. (Earlier practice only
> *marked* items "DONE ⏳" in place — that is now forbidden; they must be deleted from C.)
>
> **(2) CLOUD CONTINUITY VIA ONEDRIVE (non-negotiable).** The entire JARVIS Obsidian knowledge base must
> live inside the operator's **OneDrive-synced** folder (e.g. `C:\Users\NAAHE\OneDrive\JARVIS-Vault`), NOT
> a machine-local-only folder, so logging into OneDrive on any new PC restores the full graph automatically
> with zero manual export. Set once via `OBSIDIAN_VAULT_PATH` (SETTINGS → Database Settings). Hermes, the
> Local REST API plugin, and the brain's Neuro-Symbolic Graph Interface all read/write this same OneDrive
> path. OneDrive syncs at the OS level — **no custom sync code**. (This overrides the 2026-07-17 Google-Drive
> idea: OneDrive is the mandated mechanism.)
>
> **(3) 1.7 PC-SCAN ELEVATED to the primary, load-bearing function of the Obsidian/Graphify layer.** A
> script scans the operator's **entire PC (SSD + HDD)** — files, folders, project structures, research docs,
> content patterns — and builds a **continuously updating** knowledge graph inside the OneDrive vault via
> Graphify. NOT one-time: runs on a schedule so the graph stays current; its output feeds the **SNN Sensory
> Cortex as a live structured stream**, not a static snapshot.
>
> **OneDrive Storage Conservation Rule (§2.7, free 5GB tier — text-only discipline):** every vault note is
> pure Markdown/JSON-in-code-block, **never binary**. Any binary (chart image, TV screenshot, PDF, PineScript
> table export) is copied to a **local-only HDD folder outside OneDrive** — directive names `H:\JARVIS-Assets\`;
> ⚠ **this machine has no H: drive (only C: + D:)** — fallback used: **`D:\JARVIS-Assets\`** (same disk as
> `D:\BrainState`, 459GB free). The vault note holds only a Markdown link to the local path + a short text
> description. At every **500-note milestone or weekly** (whichever first), JARVIS-PC runs a vault-size check
> vs the OneDrive quota; a **200MB soft warning threshold** triggers a verbal alert + flags any note with
> embedded binary. Expected growth ≈250–500KB/day → <500MB/yr (>90% of 5GB free).
>
> **New-PC setup:** the setup script tells the operator to sign into OneDrive and let `JARVIS-Vault`
> **finish downloading fully** before starting any JARVIS service (the REST API plugin needs a complete,
> non-partial vault on first read), then verifies all 14 `JARVIS/` subfolders are present. Only MongoDB
> Atlas, Hermes local config, and the brain HDD checkpoints are per-machine; the vault is cloud-native.
>
> **Single-writer lock (§2.7 conflict handling):** JARVIS-CORE writes `.jarvis-active-instance` in the vault
> root (hostname + timestamp) before writing. If a second machine starts and finds a lock **<5 min old** from
> a **different** hostname, it opens **read-only** and verbally alerts the operator, rather than risking a
> OneDrive conflicted-copy from simultaneous edits. MongoDB Atlas (§2.8) is unaffected — already cloud-hosted.

## A. PROJECT OVERVIEW (brief summary + current state)

J.A.R.V.I.S. is a local-first, zero-subscription personal AI operating system for MD Naahe Uddin
Laskar (addressed as "Boss"), on a Ryzen 5 5600G / 16GB RAM / no-GPU machine. As of Directive v2
it fuses **five** layers into one closed loop: (1) a 115,680-neuron `np.memmap` biological spiking
brain + Neuro-Symbolic Graph Interface, (2) a Genetic Learning Engine seeded from Vibe-Trading's
452-alpha library, (3) the **Vibe-Trading Research & Validation Engine** (installed as an MCP
server — backtest/validation/factor/journal backbone), (4) the Hermes **4-tier LLM stack** (PRIMARY
GLM-5.2 cloud / SECONDARY DeepSeek v4 Flash via opencode-zen / TERTIARY gpt-5.6-terra via openai-codex
/ OFFLINE Ornith 1.0 (9B) local — see the MODEL-STACK AMENDMENT above), and (5) the Hermes 10-profile orchestration system on
NATS. Cloud DB = **MongoDB Atlas M0**. UI = cinematic React-Three-Fiber "Holographic Plexus"
control room. Vibe-Trading is **research-and-backtest-only by default**; its broker layer is
installed but hard-disabled behind a **LIVE BROKER TRADING** toggle in SETTINGS (defaults OFF),
with Vibe-Trading's own mandate + kill switch + audit ledger as a second protection layer.

**Current state (2026-07-10, session 3):** Directive is **v2 (5 layers, Vibe-Trading fusion)**;
Sections 0–4 verbatim (re-confirmed against the operator's re-issued directive this session — an
exact match, no wording/number drift). The **entire codebase was read end-to-end this session**
(~90 source files: all server modules, the full React frontend + zustand store/liveBus, the SNN
biological brain, the genetic engine, and the voice servers) before continuing. **Full green re-verified at session start** (tsc EXIT 0,
vite build EXIT 0, GLE 11/11, all 9 server `node --check`, GLE runner construction). Task 1.3 error
scan = **zero errors**. Delivered this session: (a) the **Hermes OpenAI-compatible shim** — the
daemon now serves `POST :3002/v1/chat/completions` + `GET :3002/v1/models`, adapting an OpenAI chat
request into one `runHermes()` turn (streaming + non-streaming), so Vibe-Trading's LLM provider
`base_url` points here and `run_swarm`/`run_research_autopilot` resolve to GLM-5.2 at zero extra
cost / zero extra RAM — this was flagged as "the main remaining Vibe wiring task"; (b) the **GLE
2-of-6-core cap + 30-min schedule** (Directive 2.3.4) — `config.py` gains `GEN_INTERVAL_SEC`(1800)
+ `CORE_CAP`(2); `run.py` sets BLAS thread caps before the numpy import, applies idle priority +
2-core affinity via psutil (graceful `os.nice`/thread-cap fallback), and sleeps 30 min between
generations; (c) **fixed a pre-existing Windows cp1252 crash** in `run.py` (the `∈`/`·`/`→` status
prints would kill the GLE runner on the operator's real console) by forcing UTF-8 stdout. Everything
remains **DORMANT-SAFE** — the app runs exactly as before until the operator installs
`vibe-trading-ai` + sets `VIBE_ENABLED=1` and `MONGODB_URI`. `server/db.mjs` is on the `mongodb`
driver + Change-Stream bridge.
**Remaining v2 code:** self-update (1.13), `analyze_options` wiring, GLE-elites→Obsidian
`JARVIS/Genetics` mirror, the `vibe_runs`/`behavior_profiles` collections, the Node-side
`@supabase/supabase-js` dep removal + `supabase/` deletion (needs `npm install` to rewrite the
lockfile), stale "Supabase" UI/comment labels, Research-vault Obsidian wiring, and the operator
install/deploy blockers (§D). Complete in code (activate via operator env): the **live interactive
TradingView chart + gold-first market switcher (1.10)** — the TRADING screen now shows a real
TradingView embed defaulting to **XAUUSD** (live candles/indicators/drawing tools, no key/login),
one dropdown click to other markets; the Vibe LLM-provider redirect (`/v1` shim); GLE
2-of-6-core/30-min schedule; GLE MongoDB write path; the **demo-data purge for TRADING + FILES +
TERMINAL**; **SETTINGS load-time hydration**; and the **Slack multi-agent bridge (1.8)**.
Performance/Signals run on sim history until Mongo is live. The Python side no longer imports
Supabase at all.

**Big blockers (operator-gated):** Atlas M0 cluster + Obsidian/Graphifyy install (1.1); `pip install
-U vibe-trading-ai` + `vibe-trading init` (1.2); `hermes deploy …` the 3 models (1.4); nats-server;
voice sample. **Toolchain risk:** the Bash safety-classifier has been intermittently down in prior
sessions, so `tsc`/`npm install`/tests may be unrun — verify the shell before claiming green.

**Toolchain (verified 2026-07-05):** Node v24.7.0, npm 11.15.0, Python 3.13.7, Vite 5.4,
Playwright 1.61.1 (npx). Ollama 0.31.1 present (driven only via Hermes).
**Ports:** 3000 frontend · 3001 TradingView MCP · 3002 Hermes daemon · 3003 PC control ·
4222 NATS · 5002 Chatterbox · 5003 Whisper · 8787 bus↔browser WS · 27124 Obsidian REST ·
**+ Vibe-Trading MCP server (register inside Hermes runtime — port TBD at install, Task 1.2).**

## B. COMPLETED STEPS CHANGELOG (exactly what has been done)

- **2026-07-17 (session 8, cont.) — FINAL LAYOUT: full project on C:, ONLY the Vault in OneDrive.**
  Operator first asked to consolidate everything into OneDrive, then reversed it (OneDrive's small free
  quota can't hold the full project — good for the text Vault only). Net result after the round-trip:
  - **CANONICAL ROOT: `C:\Users\NAAHE\Desktop\JARVIS`** — the full project (code, `node_modules`, `.git` at
    commit `5161372`, `data/BrainState` with 5 checkpoints + `memory.json` + `gle/`) lives here on C:.
  - **Obsidian Vault: `C:\Users\NAAHE\OneDrive\JARVIS-Vault`** (15 nodes + 1277 Graph notes + `.obsidian`,
    1362 files) — the ONE thing kept in OneDrive so notes sync / are reachable anywhere.
  - **`.env` active path lines:** `OBSIDIAN_VAULT_PATH=…/OneDrive/JARVIS-Vault`,
    `JARVIS_ASSETS=…/Desktop/JARVIS/data/Assets`, `JARVIS_HDD=…/Desktop/JARVIS/data/BrainState`.
    (Operator instruction: keep `JARVIS_HDD` an ACTIVE line — do not comment it out.)
  - **Code is SELF-LOCATING** (added this session, still in place): defaults resolve to `<project>/data/*`
    and `<project>/Vault` via `import.meta.url` / `__file__` in `server/integrations.mjs` (`ROOT`,
    `hddPath`/`assetsPath`/`vaultPath`), `server/config.mjs`, `server/bus.mjs`, `server/pc/scan.mjs`
    (uses `INTEG.hddPath`), `server/vibe/mcp.mjs`, `brain/config.py` (`CHECKPOINT_DIR`),
    `brain/genetic/config.py` (`STATE_DIR`), `brain/run.py` (VIBE/PC overlays off `cfg.CHECKPOINT_DIR`).
    So on another PC: `npm install` (root + `server/`), re-point `OBSIDIAN_VAULT_PATH`, and it runs.
  - **VERIFIED at runtime from Desktop:** `INTEG` → vault=OneDrive/JARVIS-Vault, assets+hdd=in-folder;
    Python `CHECKPOINT_DIR` in-folder with 5 checkpoints; `.git` intact at `5161372`; Vault 15 nodes.
  - **CLEANUP DONE:** `D:\BrainState`, `Documents\JARVIS-Vault`, and the transient `OneDrive\JARVIS`
    project copy all DELETED (data verified salvaged first each time). ⚠ `__pycache__` is git-tracked
    (noise) — should be gitignored. Note: earlier "assets OUTSIDE OneDrive" (rule 2.7) is satisfied again
    since assets are now on C: at `data/Assets`.

- **2026-07-17 (session 8, cont.) — DIRECTIVE 1.7 PC-SCAN → knowledge graph → SNN sensory stream, BUILT
  + VERIFIED END-TO-END.** The load-bearing function of the Obsidian/Graphify layer. Scans the machine,
  builds a continuously-updating text-only knowledge graph in the OneDrive vault, and folds it into the
  biological brain's Sensory Cortex as a live overlay. Files:
  - **NEW `server/pc/scan.mjs`** — walks the operator's roots (`JARVIS_SCAN_ROOTS`, default `C:\Users\<me>`
    + `D:\` when present), skipping heavy/system dirs (`node_modules`, `.git`, `AppData`, `$Recycle.Bin`,
    `Windows`, `dist`, etc.). Detects **projects** (by markers: `package.json`, `requirements.txt`,
    `Cargo.toml`, `.git`, `pom.xml`, …→ lang) and **research/doc files** (`.md/.pdf/.docx/.txt/…`).
    Writes TEXT-ONLY Markdown into vault `JARVIS/PCGraph/`: one `PC-<project>.md` node per project (with
    `[[PCGraph]]` backlink → the wikilinks ARE the graph) + a `PCGraph.md` index table. **Directive 2.7
    storage discipline enforced:** binaries are NEVER embedded — a discovered binary is (optionally)
    referenced by path only; assets belong under `INTEG.assetsPath` (`D:/JARVIS-Assets`), outside OneDrive.
    Hard cap 2000 notes keeps the vault well under the 5GB OneDrive tier. Emits a **256-d float32 sensory
    overlay** to `D:/BrainState/gle/pc_graph.json` (`{source,updated,dims,vec,projects}`) — deterministic
    sha256 bucketing of project/lang/path, same contract as the vibe overlay. Respects the single-writer
    lock (below): read-only mode skips vault writes but still emits the overlay. `--watch` reruns every
    `PC_SCAN_EVERY_MIN` (default 30) so the graph stays current (Directive: "not a one-time setup step").
  - **NEW `server/pc/vault-lock.mjs`** — the `.jarvis-active-instance` single-writer lock (§2.7):
    `acquireVaultLock()` writes `{hostname,pid,ts}` to the vault root; if a <5-min-old lock from a
    DIFFERENT hostname exists it returns `{readOnly:true}` (caller writes nothing, alerts operator) rather
    than risk a OneDrive sync-conflict duplicate. `refreshVaultLock()`/`releaseVaultLock()` for long runs.
  - **`brain/run.py`** — added `_pc_graph_overlay()` (reads `pc_graph.json`, mtime-cached like the vibe
    one) and folded it into `_sensory_from_market()` at 0.15 weight (`base*0.85 + pc*0.15`, clipped) so the
    PC knowledge graph is a **live structured sensory stream** to the Sensory Cortex — market + factors stay
    dominant. Dormant-safe: no file → overlay is `None` → base unchanged.
  - **`start.mjs`** — new optional `pc-scan` service (`server/pc/scan.mjs --watch`) so the scan runs on the
    ongoing schedule automatically at boot; never blocks startup. **`package.json`** — `"scan"` +
    `"scan:watch"` scripts for manual runs.
  - **VERIFIED:** bounded test scan (root = the JARVIS project) → wrote `JARVIS/PCGraph/PCGraph.md` +
    3 project notes (text-only, wikilinked, correct frontmatter) + `pc_graph.json` (256-d, 22 nonzero, 3
    projects); Python confirmed the brain loads that overlay and the blend yields a valid clipped 256-vec.
    All files parse (`node --check`, `python -c import`). ⚠ First FULL-disk `--watch` pass over all of
    `C:` + `D:` not yet run live (only the bounded project-root pass was) — do that once Obsidian is past
    Restricted Mode so the notes render. **Remaining sub-piece:** none for 1.7 itself; ongoing tuning only.

- **2026-07-17 (session 8) — RULE 0 ADDENDA recorded + OneDrive vault continuity wired (IN PROGRESS,
  checkpointed).** The operator issued three binding directive addenda; full verbatim-in-spirit text is
  in the new **⚡ CONTEXT/VAULT AMENDMENT (2026-07-17)** block just above Section A. Summary of what is
  DONE this session so far:
  - **Context amendment block added** (after the MODEL-STACK amendment, before Section A) capturing all
    three addenda: (1) TASK LIFECYCLE — finished Section-C items must be **physically deleted** from C
    and moved to B (marking "DONE ⏳" in place is now FORBIDDEN); revisions become brand-new C entries.
    (2) ONEDRIVE CONTINUITY — vault must live in OneDrive (overrides the earlier Google-Drive idea).
    (3) 1.7 PC-SCAN ELEVATED to the load-bearing function of the Obsidian/Graphify layer + the OneDrive
    Storage Conservation Rule, new-PC setup procedure, and single-writer lock spec.
  - **Vault is ALREADY in OneDrive:** `C:\Users\NAAHE\OneDrive\JARVIS-Vault` exists and is a COMPLETE copy
    (14 JARVIS nodes + 1277 Graph notes + `.obsidian/` with Local REST API plugin `main.js` + `data.json`
    whose `apiKey` MATCHES `.env` `60ac…`). The old `C:\Users\NAAHE\Documents\JARVIS-Vault` is now stale/
    superseded. (Note: `.jarvis-apikey.txt` in both holds an OLDER key `2c35…` — cosmetic leftover to delete.)
  - **⚠ NO H: DRIVE on this machine** (only C: + D:). Directive says binaries → `H:\JARVIS-Assets\`; the
    chosen fallback is **`D:\JARVIS-Assets`** (D: = the HDD, 459GB free, same disk as `D:\BrainState`).
  - **Code wired:** `server/integrations.mjs` — added `INTEG.vaultPath` (env `OBSIDIAN_VAULT_PATH` →
    OneDrive/JARVIS-Vault → Documents fallback) and `INTEG.assetsPath` (env `JARVIS_ASSETS` → `H:/JARVIS-Assets`
    → `D:/BrainState/JARVIS-Assets`); both now printed in `reportIntegrations()`. The running daemon still
    reaches the vault over the REST API (`OBSIDIAN_URL`); `vaultPath` is for FILESYSTEM writers (setup script,
    the coming 1.7 PC scan, size checks).
  - **Env:** `.env` + `.env.example` — added `OBSIDIAN_VAULT_PATH` (OneDrive) and `JARVIS_ASSETS` (D:) with
    Directive-2.7 comments. `.env` uses the real paths; `.env.example` uses `<YOU>` placeholders.
  - **`scripts/setup_obsidian.mjs`** — default vault now prefers `OBSIDIAN_VAULT_PATH` → `JARVIS_VAULT` →
    OneDrive location → Documents (was Documents-only).
  - **STILL PENDING this directive (tracked in Section C + task list):** implement the `.jarvis-active-instance`
    single-writer lock (§2.7); replace the VERBATIM 1.7 text (line ~51) + expand VERBATIM 2.7 to the new spec;
    build the 1.7 PC-scan script (SSD+HDD → graph → OneDrive vault, scheduled, feeds SNN sensory, binaries→
    D:/JARVIS-Assets); vault size-check (200MB soft/500-note/weekly); update README Part G to OneDrive paths;
    create `D:\JARVIS-Assets`; delete stale Documents vault + `.jarvis-apikey.txt`. THEN 1.13 self-update.

- **2026-07-17 (session 7) — OFFLINE tier swapped `gpt-oss:20b` → `Ornith 1.0 (9B)`.** The operator
  chose a 9B offline model that is capable of driving JARVIS end-to-end with zero internet and fits
  16GB RAM comfortably (Q4_K_M ≈5.5–6GB, alongside the biological brain + GLE), rather than gpt-oss:20b
  which only fit as the *sole* loaded model. PRIMARY/SECONDARY/TERTIARY unchanged (GLM-5.2 / DeepSeek v4
  Flash via opencode-zen / gpt-5.6-terra via openai-codex). Changes:
  - `server/hermes/router.mjs` — tier-1 `label` → `Ornith 1.0 (9B)`, `model` default → `ornith-1.0:9b`;
    header comment updated (9B fits 16GB comfortably, strong enough to run every profile solo).
  - `.env.example` — `MODEL_OFFLINE=ornith-1.0:9b` + rewritten RAM caveat (swap to `qwen2.5:7b`/
    `llama3.1:8b` if tight).
  - `server/hermes/profiles.mjs` — JARVIS-PC SOUL "offline gpt-oss model" → "offline Ornith 1.0 (9B)".
  - Frontend — `ContextFabric.tsx` pill `GPT-OSS 20B · OFFLINE` → `ORNITH 1.0 9B · OFFLINE`.
  - Docs — MODEL-STACK AMENDMENT block, Section A/C runbook, and `README.md` Part H updated to Ornith.
  - **Operator action (1.4):** `ollama pull ornith-1.0:9b` (or your exact Ornith tag) for the OFFLINE tier.
    Verified: `node --check` router/profiles ok.

- **2026-07-17 (session 7, cont.) — LONG-TERM MEMORY layer + Obsidian vault + Graphify knowledge graph
  (Directive 1.7 / 2.7 · the operator's token-cost cut).** JARVIS now recalls prior context instead of
  the frontend re-sending heavy prompts each turn.
  - **NEW `server/memory/store.mjs`** — always-on memory: `recall()`/`recallDigest()` (deterministic
    keyword-overlap scoring, weight + recency biased, same-profile boost — NO embeddings, no RAM/net
    cost), `remember()` (de-dupes, prunes to `MEMORY_MAX`), `hydrateFromVault()` (re-seed mirror from
    Obsidian on a fresh machine), `stats()`. Source of truth = local JSON mirror at
    `D:/BrainState/memory.json` (→ `~/.jarvis/memory.json` fallback), so memory works with **zero
    internet / no Obsidian**. Obsidian `JARVIS/Memory.md` is the durable human-readable mirror.
  - `server/obsidian/client.mjs` — added `readNote()` (GET vault file) for boot hydration; was write-only.
  - `server/hermes/daemon.mjs` — `agentChat()` now injects `recallDigest(msg, {profile})` (empty for
    trivial chats → stays cheap) and auto-`remember()`s durable operator statements (prefs/facts/
    directives via the `isMemorable` heuristic, NOT questions). Boot calls `hydrateFromVault()` +
    logs `memStats()`.
  - `.env.example` / `.env` — `MEMORY_MAX=2000`, `MEMORY_RECALL_K=5` documented (both optional; sane
    defaults). Tested: recall returns precise hits; mirror persists to `D:\BrainState\memory.json`.
  - **Obsidian set up on the operator's PC:** vault `C:\Users\NAAHE\Documents\JARVIS-Vault` created +
    registered (opens on launch), all **14 JARVIS/* nodes** pre-seeded to match the code `VAULT` map.
    **Local REST API** plugin v4.1.7 installed (`main.js` in place) + configured — key in `.env`,
    http `:27124`, localhost-bound, insecure server on. `scripts/setup_obsidian.mjs` does this
    repeatably. ⚠ **One manual step remains:** Obsidian opens a NEW vault in **Restricted Mode**; the
    operator must click **Settings → Community plugins → Turn on** ONCE (no config flag bypasses this
    security gate) — then `:27124` comes up and the daemon↔vault round-trip goes live. Until then the
    memory layer runs fully on the local mirror (by design).
  - **Graphify (real tool, NOT an Obsidian plugin):** PyPI `graphifyy` v0.9.17 (`uv tool`), CLI
    `graphify`. "Graphifyy" in the directive = this knowledge-graph CLI, which has an Obsidian *export*.
    Skill registered with **hermes** + **kiro** + **claude** platforms. Built the JARVIS codebase graph
    (`graphify update .` — local AST, **0 token cost**): **1229 nodes · 2242 edges · 100 communities**
    from 188 files, tracked to commit `1bc5b53`. Exported via `graphify export obsidian --dir` into
    `JARVIS-Vault/Graph/` (**1277 notes + graph.canvas**). Re-run `graphify update .` after code changes
    (free); `graphify query "…"` for graph-backed lookups. ⚠ `.sql` files need `pip install
    "graphifyy[sql]"` (optional). **Correction logged:** no vetted Obsidian community plugin named
    "Graphify/Graphifyy" exists — the directive's reference resolves to this CLI, not a plugin.
  - **REPRODUCIBLE-FROM-SCRATCH (new-PC / any-AI setup):** `scripts/setup_obsidian.mjs` rewritten to be
    portable + idempotent — creates the vault + all 14 nodes, downloads the Local REST API plugin code
    from GitHub (v4.1.7), writes its config with a generated/persisted key, registers the vault, and
    prints the `.env` lines. Honors `JARVIS_VAULT` override; documents mac/Linux Obsidian config paths.
    `README.md` **Part G fully rewritten** into an exact replay procedure (G.1 automated command block →
    G.2 the one manual Restricted-Mode click → G.3 verify curl → G.4 keep-fresh → G.5 how the memory
    layer works). Stale "install the Graphifyy community plugin" text purged from README Part G, the
    subsystem table, ports table, and the resources footer. So: on a new machine, `node
    scripts/setup_obsidian.mjs` + the 4 graphify commands + one UI click = full memory/graph stack.

- **2026-07-17 (session 7, cont.) — context-file discipline + NotebookLM idea captured.** Enforced the
  Section 0 rule that Section C lists ONLY pending work: shifted the completed parts of **1.1** and
  **1.7** out of C into B (they now read "DONE — see Section B" with only the genuine remainders left:
  Atlas M0 + the one Obsidian click for 1.1; graph→SNN sensory wiring for 1.7). Recorded the operator's
  **NotebookLM idea** in Section C as a proposed step, with the honest constraint documented: NotebookLM
  has no official public source-push API and Drive sources are manual-resync snapshots, so the real
  "access from anywhere" path is **cloud-syncing the vault** (Google Drive / Obsidian Sync / git remote —
  `JARVIS_VAULT` override already supports this) with NotebookLM as an optional read/ask layer on top,
  never a live memory backend. No code changed this turn; docs only.

- **2026-07-11 (session 5, cont.) — REAL gold market STRUCTURE off the live chart (EMA-stack bias +
  RSI + swing liquidity + FVG/OB), VERIFIED LIVE.** Upgraded the CDP relay from price-only to a full
  market reader so JARVIS-MARKET analyses TRUE levels, not seeded bands.
  - `server/tradingview/cdp-quote.mjs` — now pulls the last ~220 OHLCV bars over CDP and computes, IN
    NODE (deterministic, independent of on-chart studies): EMA(20)/EMA(50), RSI(14), EMA-stack **bias**
    (price vs EMAs + fast vs slow → BULLISH/BEARISH/NEUTRAL), **swing liquidity** (40-bar high/low),
    the most recent 3-candle **Fair Value Gap** (bullish `bar[i-2].high < bar[i].low`, bearish inverse),
    and an **order block** (body range of the FVG's originating candle). Publishes `jarvis.market.live
    {symbol,price,bias,emaFast,emaSlow,rsi,liquidity:[lo,hi],orderBlock,fvg,source}` every 5s plus the
    existing `jarvis.market.quote`. Periods tunable via `TV_EMA_FAST/SLOW`, `TV_RSI_LEN`, `TV_SWING_BARS`.
  - `server/hermes/daemon.mjs` — consumes `jarvis.market.live` into `realStructure[sym]` (fresh ≤20s,
    `TV_LIVE_FRESH_MS`). `runConsensus` now **prefers real structure** when fresh: true bias→direction,
    real OB/FVG/liquidity, logs `JARVIS-MARKET · LIVE XAUUSD · <bias> · EMA .. · RSI ..`; falls back to
    the seeded per-instrument model otherwise. `price` derives from `market.price` either way.
  - `server/bus.mjs` — `jarvis.market.live` added to `SUBS`.
  - `src/sim/liveBus.ts` — handles `jarvis.market.live` (in-focus symbol only) → Market Structure panel
    shows real bias / OB / FVG / swing-pair liquidity. `MarketStructure.liquidity` widened to
    `number | string | null` (to show the `"low / high"` swing pair).
  - **Verified live (CDP up):** pulled 220 real XAUUSD bars → PRICE 4111.84, EMA20 4105.78, EMA50
    4106.24, BIAS **NEUTRAL** (honest — price above fast EMA but EMAs not cleanly stacked), swing
    4073.03/4117.41, FVG bull [4108.99, 4110.49]. `npx tsc --noEmit` EXIT 0; `node --check` servers ok.
  - Same NATS caveat as the quote relay: relay→daemon/browser delivery needs `nats-server` running.
- **2026-07-13 (session 6) — MODEL STACK swapped to the operator's 4-tier lineup, everywhere.**
  Replaced the old local Hermes3 8B + Gemma2 2B tiers. New stack (all via Hermes Agent): PRIMARY
  **GLM-5.2** (cloud), SECONDARY **DeepSeek v4 Flash** (free, provider `opencode-zen`), TERTIARY
  **gpt-5.6-terra** (provider `openai-codex`), OFFLINE **gpt-oss:20b** (OpenAI open-weight, local via
  Ollama, for no-internet operation). Changes:
  - `server/hermes/router.mjs` — `TIERS` rewritten to 4 entries (`label`/`provider`/`model`, reading
    `MODEL_PRIMARY/SECONDARY/TERTIARY/OFFLINE` + `PROVIDER_*`; legacy `MODEL_GLM/HERMES/GEMMA` as
    fallbacks). `pickTier()` → 4/3/2 by complexity, **1 when `offlineMode()`** (`OFFLINE_MODE=1`); new
    `offlineMode()` export.
  - `server/hermes/profiles.mjs` — every profile `primaryTier/fallbackTier` remapped (heavy agents →
    tier 4 GLM-5.2; mid → 3 DeepSeek; NEWS → 2 gpt-5.6-terra). Fixed stale "execute with Hermes 4" in
    JARVIS-PC SOUL → DeepSeek v4 Flash / offline gpt-oss.
  - `.env.example` — new documented model block + RAM caveat + legacy-name note.
  - Frontend — `ContextFabric.tsx` pills → GLM-5.2 / DEEPSEEK V4 FLASH / GPT-5.6-TERRA / GPT-OSS
    20B·OFFLINE (count 21→22). `solar.ts` CORE keeps `GLM-5.2` (still primary).
  - Docs — prominent **MODEL-STACK AMENDMENT** block (supersedes verbatim 1.4/2.3.6/3.4); Section A +
    C/D runbook updated; `README.md` Part H rewritten to the 4-tier install.
  - **Operator caveats:** (a) Hermes must have `opencode-zen`/`openai-codex` providers + exact model
    IDs reachable (JARVIS only names them). (b) gpt-oss:20b on 16GB fits only as the sole loaded model
    (offline mode); `MODEL_OFFLINE` is swappable. Verified: `tsc` EXIT 0; `node --check` router/profiles ok.
- **2026-07-11 (session 5, cont.) — LIVE quote PRODUCER: TradingView CDP relay → `jarvis.market.quote`,
  VERIFIED LIVE.** The prior entry wired the daemon to *consume* `jarvis.market.quote`; this adds the
  *producer* so the price is real, not seeded.
  - `server/tradingview/cdp-quote.mjs` (new) — connects to TradingView Desktop over **CDP :9222** with
    `chrome-remote-interface` (v0.33.3, same as the MCP), reads the active chart's last price via
    `window.TradingViewApi._activeChartWidgetWV.value()._chartWidget.model().mainSeries().bars()`
    → `valueAt(lastIndex())[4]`, normalizes symbol (`BLACKBULL:XAUUSD`→`XAUUSD`), and publishes
    `jarvis.market.quote {symbol,price,source:'tradingview-cdp'}` every `TV_QUOTE_MS` (5s), only on a
    meaningful change. DORMANT-SAFE: CDP down → one "waiting" log + retry, no crash. **Verified live:**
    direct CDP read returned `{"symbol":"BLACKBULL:XAUUSD","price":4111.84}`.
  - `server/package.json` — added `chrome-remote-interface@^0.33.3` (server `npm install`: +3 pkgs, 0 vulns).
  - `start.mjs` — supervises `tv-quote` (optional; hint → `launch-tv-cdp.ps1`).
  - `server/bus.mjs` — `jarvis.market.quote` added to `SUBS` (reaches the browser over NATS).
  - `src/sim/liveBus.ts` — handles `jarvis.market.quote` → updates the displayed price, **only for the
    in-focus symbol** (a background tick can't overwrite the chart being watched).
  - **Fixed `tradingview-mcp-jackson/launch-tv-cdp.ps1`** — backtick line-continuation caused a
    PowerShell "missing closing '}'" parse error; rewrote with a splat hashtable (`$splat`; avoided the
    reserved `$args`) + ASCII dashes. Re-verified: launches TradingView in package context, CDP up on 9222.
  - **Cross-process caveat:** relay→daemon delivery needs **NATS running** (Part I); without it each
    process has its own in-process bus and the daemon keeps seeded prices (still correct, not live).
  - Verified: `npx tsc --noEmit` EXIT 0; `node --check` on daemon/bus/relay/start all ok.
- **2026-07-11 (session 5, cont.) — JARVIS-MARKET focused live-analysis loop for XAUUSD (roadmap
  XAUUSD-priority #1), VERIFIED.** The consensus pipeline previously hardcoded `price ≈ 2400` for
  EVERY symbol (gold showed 2400 vs real ~4100; FX showed 2400 too) and picked a random symbol each
  auto-scan, so the TRADING panels never reflected the instrument the operator was actually looking
  at. Fixed in `server/hermes/daemon.mjs`:
  - Added `SYMBOL_MODEL` — realistic per-instrument base price, tick digits, and stop-distance %%:
    XAUUSD 4100/2dp, XAGUSD 48/3dp, EURUSD 1.085/5dp, GBPJPY 198.5/3dp, USDJPY, BTCUSD 98000/1dp,
    ETHUSD, US30, NAS100, SPX500. `modelFor()` + `lastPrice[]` (seeded from the model; a real quote
    overrides it). Market-structure OB/FVG bands and SL/TP distance now scale to the instrument, and
    the signal digits come from the model (not the old `symbol==='XAUUSD'?2:...` special-case).
  - **Focused-symbol scan:** new `focusedSymbol` (defaults `SYMBOLS[0]` = XAUUSD). Subscribed to
    `jarvis.tv.symbol` — when the operator switches the instrument on the TRADING screen it re-targets
    JARVIS-MARKET and runs an **immediate** `runConsensus(sym)`, so Market Structure / Strategy /
    Next Entry populate with analysis for THAT market. The auto-analyzer now picks the focused symbol
    ~70% of the time (rest for context) instead of pure random, so gold is continuously analysed.
  - **Live-quote override hook:** subscribed to `jarvis.market.quote` — any real price (bridged from
    the TradingView MCP or a data feed) updates `lastPrice[sym]` so subsequent scans use true levels.
  - **Verified:** `node --check` ok; booted the daemon with `SYMBOLS=XAUUSD,EURUSD` + fast auto — the
    bus emitted `jarvis.market.report {"symbol":"XAUUSD","price":4097.98,"ob":[4093.88,4102.07],
    "fvg":[4089.78,4092.85]}` (realistic gold prices + scaled bands, no more 2400).
- **2026-07-11 (session 5) — TradingView MCP (Jackson) INSTALLED + CONNECTED + reading live XAUUSD.**
  This is the programmatic chart-reading layer (distinct from the embed widget of 1.10 and from the
  project's own computer_use bridge in `server/tradingview/mcp.mjs`). It gives Claude/JARVIS 78 tools
  to READ and CONTROL the live TradingView Desktop chart over Chrome DevTools Protocol (CDP).

  **Repositories & sources (permanent record):**
  - MCP server used: **https://github.com/LewisWJackson/tradingview-mcp-jackson.git**
    (package name `tradingview-mcp`, v2.0.0 in its manifest; upstream lineage `tradesdontlie/tradingview-mcp`).
  - Cloned to (inside the project, per operator rule "everything inside JARVIS"):
    `C:\Users\NAAHE\Desktop\JARVIS\tradingview-mcp-jackson\` (nested `.git` deleted so it is not an
    embedded repo inside JARVIS's git).

  **Exact install steps that worked (Windows / PowerShell):**
  1. `git clone --depth 1 https://github.com/LewisWJackson/tradingview-mcp-jackson.git` (cloned to
     `~` first, then moved into `JARVIS/`). Vetted before install: package.json has **no
     postinstall/preinstall scripts**; deps = `@modelcontextprotocol/sdk`, `chrome-remote-interface`,
     `dotenv`; ships `SECURITY.md` (localhost-only CDP on 127.0.0.1:9222).
  2. `npm install` inside `JARVIS/tradingview-mcp-jackson` → **95 packages**, MCP SDK present.
     (npm reported 3 vulns: 1 moderate, 2 high — deferred; localhost-only exposure. Do NOT
     `npm audit fix --force` — it can break pinned deps.)
  3. MCP config written to **project-scoped** `C:\Users\NAAHE\Desktop\JARVIS\.mcp.json` (NOT the
     global `~/.claude/.mcp.json` — kept in-project per operator rule). Exact content:
     ```json
     { "mcpServers": { "tradingview": { "command": "node",
       "args": ["C:/Users/NAAHE/Desktop/JARVIS/tradingview-mcp-jackson/src/server.js"] } } }
     ```
     Written with `[System.IO.File]::WriteAllText(...)` to guarantee UTF-8 **no BOM** (a BOM breaks
     JSON parsing). Forward slashes in the path avoid backslash-escaping issues in JSON.
  4. `Copy-Item rules.example.json rules.json -Force`, then rewrote `rules.json` to an **XAUUSD-first**
     config (watchlist `["XAUUSD","EURUSD","GBPJPY","BTCUSD"]`, `default_timeframe:"60"`, gold bias
     criteria = EMA-stack + HTF structure + RSI + OB/FVG, risk rules mirroring JARVIS: ≤2% risk,
     RR ≥1.5, ≤3 open, 5% daily halt, 4h news guard, London/NY session focus).
  5. **Restarted Claude Code** so it loads `.mcp.json` → the `tradingview` MCP connected, **78 tools**
     exposed (health, chart, data, pine, capture, drawing, alerts, batch, replay, indicators,
     watchlist, ui, pane, tab, morning).

  **THE KEY WINDOWS BLOCKER AND ITS SOLUTION (this is the reusable memory — do not lose it):**
  - On Windows, TradingView Desktop is distributed ONLY as an **MSIX / Microsoft Store package**
    (`TradingView.Desktop_3.3.0.7992_x64__n534cwy3pjxzj`, PackageFamilyName
    `TradingView.Desktop_n534cwy3pjxzj`, AppId `TradingView.Desktop`). There is **no standalone
    `.exe` installer** on Windows — the tradingview.com/desktop download is the **same `.msix`**.
  - MSIX apps are sandboxed: launching them normally (Start menu, `shell:AppsFolder\…!…`, or running
    the exe directly at `C:\Program Files\WindowsApps\…\TradingView.exe`) **silently drops the
    `--remote-debugging-port=9222` flag**, so CDP never opens and `tv_health_check` / `tv_launch`
    fail with `CDP connection failed` / `TradingView not found`. The MCP's own `tv_launch` only knows
    the Mac/Linux/standalone paths and cannot find the MSIX exe.
  - **SOLUTION (works, verified):** use Microsoft's `Invoke-CommandInDesktopPackage` to run the
    package's own exe INSIDE its package context WITH the flag. Electron's single-instance lock means
    TradingView must be fully killed first, or a relaunch just focuses the existing flag-less window:
    ```powershell
    Get-Process TradingView -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep 3
    Invoke-CommandInDesktopPackage -PackageFamilyName 'TradingView.Desktop_n534cwy3pjxzj' `
      -AppId 'TradingView.Desktop' `
      -Command 'C:\Program Files\WindowsApps\TradingView.Desktop_3.3.0.7992_x64__n534cwy3pjxzj\TradingView.exe' `
      -Args '--remote-debugging-port=9222'
    ```
    After ~8–12s, `Test-NetConnection 127.0.0.1 -Port 9222` returns True → CDP is live.
  - **Reusable launcher created:** `JARVIS/tradingview-mcp-jackson/launch-tv-cdp.ps1` (auto-detects
    the package via `Get-AppxPackage *TradingView*`, kills any running instance, relaunches in package
    context with the flag, polls port 9222 up to 30s). Run before using the MCP:
    `powershell -ExecutionPolicy Bypass -File launch-tv-cdp.ps1`. The WindowsApps version string
    (`3.3.0.7992`) changes on TV updates — the .ps1 derives it dynamically so it survives updates.
  - **Version note:** the exe path hard-codes `3.3.0.7992`; if TradingView updates, either re-derive
    the path via `Get-AppxPackage *TradingView*` (as the .ps1 does) or update the literal.

  **Verification (live, not simulated) — `tv_health_check` returned `cdp_connected:true`:**
  chart `BLACKBULL:XAUUSD` @ 15m; then `quote_get` → gold **$4,111.84** (BlackBull Markets feed);
  `data_get_ohlcv summary=true` → 100-bar range 4073.03–4134.73, −0.33%; `data_get_study_values` →
  two EMAs 4,107.97 / 4,105.52 (price above both, fast>slow = short-term bullish 15m). JARVIS is
  reading the operator's real gold chart over CDP.

  **How to reconnect next session (the operating procedure):**
  1. Run `launch-tv-cdp.ps1` (or the manual `Invoke-CommandInDesktopPackage` block above).
  2. Confirm port 9222 is open. 3. In Claude, call `tv_health_check` → expect `cdp_connected:true`.
  4. Analyse with: `chart_get_state`, `quote_get`, `data_get_ohlcv (summary=true)`,
     `data_get_study_values`, `morning_brief` (reads `rules.json`), `capture_screenshot`.
  Config files: MCP → `JARVIS/.mcp.json`; trading rules → `JARVIS/tradingview-mcp-jackson/rules.json`.

- **2026-07-10 (session 4, cont.) — Live interactive TradingView chart + market switcher (Task 1.10),
  VERIFIED GREEN. Prioritised ahead of 1.13 at the operator's explicit request** — XAUUSD analysis is
  the core purpose, and the TRADING chart was a fake sine-wave canvas (useless for real analysis).
  Replaced it with a real TradingView Advanced Chart embed — live candles, drawing tools, indicators,
  timeframe control — free, no API key, no login (TradingView's own widget script pulls the data).
  - `src/db/symbols.ts` (new) — `TV_SYMBOL` map (JARVIS ticker → `EXCHANGE:TICKER`, **XAUUSD →
    `OANDA:XAUUSD` first**, FX/metals/indices via OANDA login-free feeds, crypto via BINANCE),
    `TRADE_SYMBOLS` (gold-first switcher list), `tvSymbol()`, `TV_INTERVAL` (TF label → TV interval).
  - `src/components/panels/TradingViewChart.tsx` (new) — loads `s3.tradingview.com/tv.js` once
    (promise-cached), builds a dark, gold-themed `TradingView.widget` with EMA+RSI default studies,
    drawing toolbar kept for manual analysis; re-creates on symbol/timeframe change. On load failure
    (offline) shows an honest overlay — analysis panels keep running on JARVIS data. Documented as the
    ONE place JARVIS reaches the public internet (live prices).
  - `src/screens/Trading.tsx` — removed the `ChartCanvas` fake; header now has a **gold-first symbol
    dropdown** + **functional timeframe pills** (were decorative). Switching symbol updates the store,
    publishes `jarvis.tv.symbol`, and logs a JARVIS-MARKET focus line; TF pills drive the live chart.
  - `src/store/useStore.ts` — added `setSymbol` action (symbol-only, vs `setMarket`).
  - `server/tradingview/mcp.mjs` — new `jarvis.tv.symbol` bus subscription: retargets the mirror's
    `lastChart` and, when `TV_COMPUTER_USE=1`, drives the real desktop app to switch symbol via
    computer_use. `server/bus.mjs` — `jarvis.tv.symbol` added to `SUBS`.
  - **Verified:** tsc EXIT 0 · vite build EXIT 0 · `node --check` on tradingview/mcp.mjs + bus.mjs ok ·
    `s3.tradingview.com/tv.js` returns HTTP 200 (live data path reachable). The chart defaults to
    XAUUSD on load; other markets are one dropdown click away, exactly as Boss requested.
- **2026-07-10 (session 4) — FILES + TERMINAL real wiring + SETTINGS hydration (Task 1.11 / 1.12),
  VERIFIED GREEN.** Started by re-verifying the whole tree (tsc EXIT 0, vite build EXIT 0, GLE 11/11,
  all 10 server `node --check` incl. Slack, Python compile) and spot-checking that the session-3
  claims are real in-file (the `/v1` shim, `store.py` on pymongo, GLE schedule constants, Slack
  bridge :3005) — all confirmed. Then replaced the last fully-mock screens with real JARVIS-PC ops:
  - `vite.config.ts` — added `/pc` proxy → PC control server (:3003), stripping the `/pc` prefix.
  - `src/db/pc.ts` (new) — the browser PC client: `probePc()`/`pcReady()` + `pc.list/read/terminal/
    disk`. DORMANT-SAFE: PC server down → `pcReady` false, callers show an honest offline banner.
  - `src/screens/Files.tsx` — rewritten from a hardcoded fake `SSD`/`HDD` tree to a real dual-drive
    explorer: `C:\`/`D:\` roots, directories lazy-load on expand via the `list` op, files preview via
    `read` (4KB cap, truncation flag). Offline banner when :3003 is down. NL command bar logs the
    request to the bus (the Hermes/PC planner turns it into a concrete op).
  - `src/screens/Terminal.tsx` — rewritten from a `FAKE` lookup table to a real shell: input runs via
    the `terminal` op, quick-commands map to real OS commands (DISK CHECK → dedicated `disk` op;
    PROCESS LIST/NETWORK STATUS/SYSTEM INFO/GPU with Windows→POSIX fallbacks), real stdout/stderr +
    exit codes + timing in the history panel, busy-lock, offline banner.
  - `src/screens/Settings.tsx` — hydrates from `loadConfig()` on mount: persisted `form` values become
    `overrides` fed as `defaultValue` (so collapsed accordions pick them up when they open, via a
    `hydrated` remount key), and the saved `vibe` slice is restored into the store so the LIVE BROKER
    toggle/broker/kill-switch reflect what was saved. Also **fixed a latent save bug**: `onSave` now
    seeds `form` from `overrides` before overlaying rendered inputs, so saving while only one accordion
    is open no longer drops the other sections' values (config.mjs merges `form` at the top level).
  - **Verified end-to-end (not just compile):** booted `server/pc/server.mjs` and confirmed over HTTP
    `/health` ok, `list C:\` returns real root entries, `terminal echo` returns real stdout+exit 0,
    `disk` returns real drive capacity. tsc EXIT 0 · vite build EXIT 0.
- **2026-07-10 (session 3, cont.) — Slack multi-agent bridge (Task 1.8), VERIFIED GREEN.**
  Built the Slack integration so the ten Hermes profiles post their reasoning into dedicated Slack
  channels and the operator can reply — dependency-free (Node global `fetch`, no `@slack/*` package)
  and dormant-safe, mirroring the Vibe/TradingView MCP bridge pattern.
  - `server/slack/client.mjs` — the single Slack seam: `slackEnabled()` (true once `SLACK_BOT_TOKEN`
    is an `xoxb-…` token), `channelFor(profile)` (per-profile `SLACK_CH_<PROFILE>` override → shared
    `SLACK_CHANNEL`), `postMessage`, `channelHistory` (inbound), `authTest`. Every call is a
    `{ok:false,stub:true}` no-op until the token is set.
  - `server/slack/bridge.mjs` — Slack bridge on **:3005**. OUTBOUND: subscribes to
    `jarvis.agent.status` / `jarvis.output` / `jarvis.signal.confirmed` / `jarvis.risk.halt` and routes
    each to the responsible profile's channel (parses the `JARVIS-XXX` prefix out of free-form output;
    brain/unattributed → CORE). Posts are buffered per channel and flushed once per `SLACK_FLUSH_MS`
    (~1 msg/sec/channel) so a burst can't trip Slack rate limits. INBOUND: when `SLACK_POLL_MS>0`,
    polls `SLACK_CMD_CHANNEL` via `conversations.history` and republishes new operator messages onto
    `jarvis.core.command` (the "reply directly" half). HTTP `/health`+`/status`.
  - Wiring: `start.mjs` supervises `slack` (optional, dormant hint); `server/integrations.mjs` reports
    Slack ●/○ + adds `slackToken`/`slackChannel`; `.env.example` documents `SLACK_BOT_TOKEN`,
    `SLACK_CHANNEL`, the 10 per-profile `SLACK_CH_*`, `SLACK_CMD_CHANNEL`, `SLACK_POLL_MS`,
    `SLACK_BRIDGE_PORT` (3005).
  - **Verified:** `node --check` on client.mjs + bridge.mjs + start.mjs + integrations.mjs ok; a 4s
    dormant boot (no token) logs "[slack] bridge on :3055 · dormant …", falls back to the in-process
    bus, and exits cleanly — no crash. Operator step to activate: create a Slack app + bot token
    (§D). No frontend/TS touched.
- **2026-07-10 (session 3, cont.) — TRADING-screen demo-data purge (Task 1.11), VERIFIED GREEN.**
  The TRADING screen's Market Structure, Strategy Status, and PineScript panels were static hardcoded
  JSX (e.g. "2412.80 – 2416.20", "v3.4 · ICT-CONFLUENCE", "ACCURACY 86.4%", a fixed 8-dot consensus,
  a frozen Pine snippet). Replaced all three with real store slices driven by the bus, plus honest
  empty-states:
  - **Store** (`src/store/useStore.ts`): new `MarketStructure` + `StrategyStatus` interfaces and
    `marketStructure`/`strategy`/`pineScript` slices (+setters), all defaulting `null`.
  - **Live path** (`src/sim/liveBus.ts`): handles `jarvis.market.report` → `marketStructure`
    (maps BUY/SELL bias→BULLISH/BEARISH, ob→orderBlock, fvg), `jarvis.strategy.status` → `strategy`,
    and `jarvis.tv.apply` → `pineScript`. Added `busSend(subject,payload)` — a real browser→NATS
    publish over the same WS (decoded by `server/bus.mjs`), so the panel's APPLY button actually drives
    the TradingView MCP bridge; `liveWs` is tracked on open/close.
  - **Bus** (`server/bus.mjs`): added `jarvis.market.report` / `jarvis.strategy.status` /
    `jarvis.tv.apply` to `SUBS` so they reach the browser.
  - **Daemon** (`server/hermes/daemon.mjs`): `runConsensus` now publishes `jarvis.strategy.status`
    with a checklist of REAL gate outcomes (HTF bias/OB/FVG present, backtest ≥ MIN_ACC, RR ≥ MIN_RR)
    and a consensus passed/total, plus an incrementing build number (`stratVer`).
  - **Sim** (`src/sim/engine.ts`): fallback mode now populates the same slices — market structure on a
    1.5s cadence (S/R bands around the live sim price) and strategy + a parameterised Pine v5 template
    (`pineFor`) on signal confirmation — so the panels are dynamic in sim and overridden live.
  - **UI** (`src/screens/Trading.tsx`): the three panels read the store; each shows an `Empty`
    honest-state until its profile publishes; COPY → clipboard, APPLY → `busSend` (with an offline hint
    if the live bus isn't up). No hardcoded market/strategy numbers remain on the screen.
  - **Verified:** `npx tsc --noEmit` EXIT 0, `npm run build` EXIT 0, `node --check` on `bus.mjs` +
    `daemon.mjs` ok.
- **2026-07-10 (session 3, cont.) — full codebase read + GLE store migrated to MongoDB, VERIFIED GREEN.**
  On the operator's "read the entire codebase first, then continue" instruction, read all ~90 source
  files end-to-end (server, frontend, SNN brain, genetic engine, voice). That surfaced a real
  correctness gap: `brain/genetic/store.py` still targeted **Supabase** while the whole system's DB is
  now MongoDB Atlas and `server/db.mjs` already reads `gle_generations`/`chromosomes` from Mongo — so
  GLE generations never actually reached Atlas and the BRAIN screen's GLE panel could never show real
  data. Migrated it:
  - `brain/genetic/store.py` rewritten on `pymongo`: `record_generation` upserts on `generation`
    into `gle_generations` (idempotent, append-only intent); `record_elites` inserts the top-5% into
    `chromosomes` — the exact collections `server/db.mjs` reads back. Reads `MONGODB_URI`/`MONGODB_DB`,
    pings the server at construct time so a bad URI fails there, not mid-run. DORMANT-SAFE: unset URI
    or missing `pymongo` → `enabled=False` and every method is a no-op (the `if not uri: return` guard
    runs before the pymongo import, so it can't crash when the driver is absent). Also carries
    `alpha_origin`/`best_origin` through so provenance persists.
  - `brain/genetic/run.py` comments/docstring retargeted Supabase→MongoDB (the `GLEStore()` write path,
    the loop rollup comment, and the module docstring's mirroring note).
  - `requirements.txt`: replaced the now-unused `supabase>=2.4` with `pymongo>=4.6`. The Python stack
    no longer imports Supabase anywhere.
  - Used ASCII (not an em-dash) in the store's "not configured" log line so a standalone import can't
    hit the Windows cp1252 crash class (same defensive fix as run.py/test_gle).
  - **Verified:** `py_compile` store.py + run.py ok; GLE test 11/11; dormant smoke test with
    `MONGODB_URI=""` confirms `enabled=False` and `record_generation`/`record_elites` no-op cleanly.
    No Node/TS touched, so tsc/build unaffected.
- **2026-07-10 (session 3) — Hermes OpenAI shim + GLE schedule + Windows fix, VERIFIED GREEN.**
  On the operator re-issuing the v2 directive ("update the whole context file from first to last, then
  continue"): confirmed Sections 0–4 already hold the directive verbatim (exact match, no edit made);
  re-verified the build (`npx tsc --noEmit` EXIT 0, `npm run build` EXIT 0, `python -m
  brain.genetic.test_gle` 11/11 EXIT 0, `node --check` on all 9 server files, GLE runner constructs);
  Task 1.3 error scan found zero errors. Built the top two unblocked code items from Section C:
  - **Hermes OpenAI-compatible shim (Directive preamble · 1.2 · 2.3.6).** Added `GET /v1/models` +
    `POST /v1/chat/completions` and a `flattenMessages()` helper to `server/hermes/daemon.mjs`. The
    route adapts an OpenAI chat request into one `runHermes()` turn and returns an OpenAI-shaped
    `chat.completion` (and an SSE `chat.completion.chunk` stream when `stream:true`); placeholder model
    names (`gpt-*`/`o1…`) fall through to the Hermes default (→ GLM-5.2). This is the seam Section C
    called "the main remaining Vibe wiring task": Vibe-Trading's `run_swarm`/`run_research_autopilot`
    can now reach GLM-5.2 through this endpoint at zero extra cost / zero extra RAM. Boot log prints
    the shim URL; `.env.example` documents `OPENAI_BASE_URL=http://localhost:3002/v1`. NOTE: activating
    it still needs the operator to set that `base_url` in Vibe's own `.env` (tracked in §C/§D) — the
    endpoint exists and responds, but nothing yet points at it.
  - **GLE 2-of-6-core cap + 30-min schedule (Directive 2.3.4).** Added `GEN_INTERVAL_SEC` (default
    1800s = 30 min) + `CORE_CAP` (default 2) to `brain/genetic/config.py`. In `brain/genetic/run.py`:
    BLAS thread-cap env vars (`OMP/OPENBLAS/MKL/NUMEXPR/VECLIB_*_NUM_THREADS`) are now set BEFORE the
    numpy import; a new `_apply_process_limits()` sets idle process priority + 2-core affinity via
    psutil (`IDLE_PRIORITY_CLASS` on Windows), degrading gracefully to `os.nice(10)`/thread-cap-only
    when psutil is absent; the evolution loop sleeps `GEN_INTERVAL_SEC - dt` (was a fixed 0.25s), and
    startup logs the cadence + applied caps. Added `psutil>=5.9` to `requirements.txt` and
    `GLE_GEN_INTERVAL_SEC` + `GLE_CORE_CAP` to `.env.example` (set the interval to 0.25 for dev/CI).
  - **Fixed a pre-existing Windows bug (Task 1.3).** `run.py`'s status prints (`Pm∈[…]`, `·`, `→`,
    `∞`) crashed on Windows' cp1252 console, which would kill the GLE runner on its first log line.
    Forced UTF-8 stdout at module top (mirrors the earlier `test_gle.py` fix); the runner now
    constructs and logs cleanly.
  - **Verified:** `node --check server/hermes/daemon.mjs` ok; `py_compile` of config.py + run.py ok;
    GLE test 11/11; `GLERunner()` constructs with the caps applied and no cp1252 crash; tsc + build
    re-confirmed EXIT 0 (no TypeScript was touched).
- **2026-07-09 (session 2) — v2 feature build-out, ALL VERIFIED GREEN.** `npx tsc --noEmit` EXIT 0,
  `npm run build` EXIT 0 (built in ~5s), `python -m brain.genetic.test_gle` 11/11 pass EXIT 0,
  `node --check` on all 8 server files pass, all `brain/**/*.py` AST-parse, and a live smoke test of
  `POST/GET :3002/config` confirmed settings persist + round-trip. Delivered:
  - **Task 1.12 — Settings persistence + toggle→bridge.** `server/config.mjs` (Mongo `app_config`
    append-only history + `current` doc, always-on local HDD JSON mirror — dormant-safe); daemon
    `/config` GET+POST (POST republishes `jarvis.settings.vibe` + `jarvis.vibe.killswitch` live);
    `src/db/config.ts` client; SETTINGS Save button now harvests all `[data-cfg]` inputs and POSTs,
    with the LIVE BROKER toggle / broker dropdown / KILL SWITCH each persisting on change; vite
    proxies `/db` + `/config` → :3002. Smoke-tested: toggle ON → persisted → GET returns it.
  - **GLE 452-alpha seeding.** `brain/genetic/seed.py` maps Vibe's alpha library (Qlib158/Alpha101/
    GTJA191/FF5/Carhart) → deterministic in-bounds genomes; `engine.py` seeds gen-0 from it (falls
    back to random when absent); `Chromosome.origin` provenance ("vibe_alpha"|"random") in `to_row`
    + generation stats (`alpha_origin`, `best_origin`) for the BRAIN screen (Directive 3.11). The
    vibe-mcp bridge writes `<HDD>/gle/vibe_factors.json` on `factor_analysis`, which the seeder reads.
  - **FIXED pre-existing bug (Task 1.3):** `brain/genetic/__init__.py` imported `GENOME_SPEC` from
    `.chromosome` (it lives in `.config`) — the GLE package wouldn't import at all. Fixed. Also made
    `test_gle.py` force UTF-8 stdout so it no longer crashes on Windows cp1252 (the `→`/`·` chars).
  - **JARVIS-MARKET + NEWS wiring.** daemon: MARKET calls vibe `factor_analysis`/`pattern_recognition`
    (publishes `jarvis.vibe.state` activeFactors); NEWS pulls vibe `web_search` every `NEWS_PULL_MS`
    (15 min). Both fire-and-forget + dormant-safe.
  - **SNN sensory ingest + BehaviorProfile Obsidian.** `brain/run.py` folds a stable factor-derived
    overlay into the Sensory Cortex vector when `vibe_factors.json` exists (Directive 2.3.2);
    `obsidian/client.mjs` gains `VAULT.behaviorProfile`/`VAULT.genetics` + `appendBehaviorProfile`,
    called by the vibe-mcp bridge on `analyze_trade_journal` (Directive 2.3.3/3.10).
  - **PERFORMANCE Behavioural Diagnostics card** (Directive 3.7) — new full-width card sourced from
    `store.vibe.behaviorProfile` (disposition/overtrading/momentum-chasing/anchoring bars); grid
    restructured to fit it.
  - **Consistency cleanup:** daemon boot log + recordSignal/recordOutcome comments retargeted
    Supabase→MongoDB; `bus.mjs` SUBS extended with `jarvis.vibe.*` / `jarvis.gle.*` / news.context /
    settings.saved so the browser receives them over NATS.
  - ⚠ **Still open:** Vibe LLM-provider redirect to the Hermes OpenAI-compatible endpoint (needs a
    real Hermes route — for `run_swarm`); operator install/deploy blockers (§D); Slack (1.8); live
    TradingView interactive chart (1.10); self-update (1.13); GLE 2-of-6-core + 30-min schedule; and
    removing the unused `@supabase/supabase-js` dep + `supabase/schema.sql` (needs `npm install` to
    rewrite the lockfile — left for a session that can run install). No `@supabase` code imports remain.
- **2026-07-09 — Vibe-Trading MCP integration SCAFFOLDED (code side of Task 1.2), dormant-safe.**
  Verified green: `node --check` on all new server files + `npx tsc --noEmit` EXIT 0; vibe-mcp
  bridge boots and `/status` returns the fail-closed defaults (enabled:false, liveBrokerTrading:
  false, orderPermitted:false, 22 tools listed). Built:
  - `server/vibe/client.mjs` — the single call seam `callVibeTool(name,args)`; `VIBE_TOOLS` (all 22),
    `vibeEnabled()`/`vibeInstalled()`. DORMANT-SAFE: returns `{ok:false,stub:true}` until
    `pip install -U vibe-trading-ai` + `VIBE_ENABLED=1`. ⚠ CLI surface (`vibe-trading tool <name>
    --json -`) is an ASSUMPTION to confirm at install — it's the ONE function to adjust if wrong.
  - `server/vibe/mcp.mjs` — Vibe-Trading MCP bridge on **:3004** (mirrors `tradingview/mcp.mjs`).
    HTTP `/status` + `/call`; bus subs `jarvis.vibe.call/settings.vibe/killswitch`; publishes
    `jarvis.vibe.state/result/behavior`. **FAIL-CLOSED order gate**: `trading_place_order`-class
    tools refused unless `LIVE_BROKER_TRADING=1` AND no kill-switch sentinel file — layer 1 of 2.
  - `server/integrations.mjs` — `vibeBin` auto-detect + report line.
  - `start.mjs` — `vibe-mcp` added to supervised procs (optional, hint on how to enable).
  - `server/hermes/daemon.mjs` — JARVIS-BACKTEST now calls `vibe.backtest` (Forex, ≥300, 80% gate,
    15-metric report) and JARVIS-VALIDATOR calls the MC+Bootstrap-Sharpe+Walk-Forward suite when
    `vibeEnabled()`; both fall back to the existing surrogate when Vibe is offline (Directive 2.4.4/5).
  - Frontend: `src/components/panels/VibeResearch.tsx` (VIBE RESEARCH panel — engine/run status,
    active alpha factors, behavioural profile, LIVE BROKER ON/OFF indicator) wired into `Trading.tsx`
    after NextEntry (Directive 3.5); store `vibe`/`setVibe` + `VibeState`/`BehaviorProfile`;
    `liveBus.ts` handles `jarvis.vibe.state`/`jarvis.vibe.behavior`.
  - SETTINGS: 7th **VIBE-TRADING** accordion — LIVE BROKER TRADING toggle (default OFF, warning),
    broker dropdown, mandate fields (symbol universe/order size/exposure/leverage/daily cap), manual
    KILL SWITCH button, and a SAVE button. Toggle drives the store so the TRADING indicator matches
    SETTINGS exactly. DATABASE section retargeted Supabase→MongoDB. `ContextFabric` pills updated to
    the exact v2 list (HERMES GLM-5.2/HERMES3 8B/GEMMA2 2B/VIBE-TRADING MCP/GRAPHIFYY/MONGODB ATLAS/
    GENETIC ENGINE, 21 subsystems). `.env.example`: MongoDB + Vibe-Trading + LIVE_BROKER_TRADING vars.
  - **NOTE/correction:** `server/db.mjs` was ALREADY migrated to the `mongodb` driver + Change
    Stream→bus bridge in a prior session (the v1 changelog's "still Supabase" note was stale). DB
    code side of the migration is effectively done; remaining DB work is operator Atlas setup + the
    `src/db/*` read path + deleting `supabase/`.
  - ⚠ **NOT wired yet (next):** SETTINGS toggle/kill-switch only update the store — not yet POSTed to
    the vibe-mcp bridge (`jarvis.settings.vibe`/`jarvis.vibe.killswitch`) or persisted (Task 1.12).
    JARVIS-MARKET factor/pattern calls, JARVIS-NEWS fundamentals, GLE 452-alpha seeding, SNN sensory
    ingest, and the PERFORMANCE Behavioral Diagnostics card are still TODO.
- **2026-07-09 — Directive v2 (Vibe-Trading fusion) reproduced VERBATIM.** Per the operator's
  explicit "update the context file from first to last" instruction, this file's Sections 0–4 now
  hold the v2 directive word-for-word: the Vibe-Trading source/scope/safety preamble, the 5-layer
  architecture (Layer 3 = Vibe-Trading Research & Validation Engine), the 13-task engineering list
  (1.1–1.13, new 1.2 = Vibe-Trading install/MCP wiring), the updated 10 profiles (BACKTEST/VALIDATOR
  now call Vibe-Trading tools; TRADEREPORT is the sole broker-order authority behind the toggle),
  the new UI sections (VIBE RESEARCH panel, 7th SETTINGS accordion + LIVE BROKER TRADING toggle +
  kill switch, PERFORMANCE Behavioral Diagnostics card, VIBE-TRADING MCP HUD pill, JARVIS/
  BehaviorProfile). Management sections A–E rewritten to match. **No application code changed this
  turn — documentation/context only, exactly as instructed.**
- **2026-07-08 — DB decision locked to MongoDB Atlas M0** (replaces Supabase). Atlas M0 = 0 PC RAM,
  512MB free forever, never pauses on idle. Migration plan still open (Section C).
- **2026-07-08 — Genetic Learning Engine BUILT** (`brain/genetic/`): `config.py` (200 pop, k=4,
  Pc=0.8, elite 5%, adaptive Pm), `chromosome.py`, `fitness.py` (`WinRate×ProfitFactor−MaxDD` +
  surrogate backtest), `engine.py` (tournament→uniform crossover→adaptive mutation→elitism),
  `run.py` (async, streams `jarvis.gle.generation`/`jarvis.gle.elite`), `test_gle.py`. numpy-only.
  ⚠ v2 change pending: seed initial population from Vibe-Trading's 452-alpha library, not random.
- **2026-07-08 — UI core (v1 Task 1.8, now 1.9) DONE in code — Holographic Plexus.** `PlexusSphere.tsx`
  + `PlexusScene.tsx` (Sun + 10-node horizontal row, audio-reactive, no orbits/rings), HOME clean,
  mini-orb, `DECK`→`HUD`, LIVE SIGNAL + NEXT ENTRY moved to TRADING. BRAIN GLE chart + SETTINGS
  genetic-limits + RESEARCH neuro-symbolic graph added. ⚠ v2 additions pending: VIBE RESEARCH panel,
  Vibe-Trading SETTINGS accordion, Behavioral Diagnostics card, VIBE-TRADING MCP pill.
- **2026-07-08 — Signal/GLE data seams built (currently Supabase; to migrate to Mongo).**
  `server/db.mjs`, `src/db/{client,signals,gle,hydrate}.ts`, `brain/genetic/store.py`. Key-gated so
  the app runs on sim until the DB is live. PERFORMANCE Sharpe/MaxDD real.
- **2026-07-06/07 — Live AI (Task 1.6) via Hermes daemon bridge** (`POST :3002/agent/chat` →
  `hermes -z`), routed per profile; **Voice + mic check (Task 1.5)** browser-native (wake word
  "JARVIS", RMS mic check with explicit errors). Ollama removed from the operator-facing path.
- ⚠ **Verification debt:** `npm install` + `npx tsc --noEmit` + `python -m brain.genetic.test_gle`
  have NOT been confirmed green in recent sessions (Bash classifier outages). Treat as unverified.

## C. NEXT IMMEDIATE STEPS (exact tasks next)

**Verification gate (run first when the shell is confirmed working):**
```
npm install
npx tsc --noEmit
python -m brain.genetic.test_gle
```

> This section lists ONLY pending work. Anything finished has been moved to Section B (Completed
> Steps Changelog) — do not re-list completed items here.

**Vibe-Trading fusion — remaining (Directive 1.2):**
- [ ] **Install (operator + code):** `pip install -U vibe-trading-ai`; `vibe-trading init`; set
      `VIBE_ENABLED=1` + `VIBE_BIN` if not on PATH. In Vibe's own `.env` set
      `OPENAI_BASE_URL=http://localhost:3002/v1` so `run_swarm`/`run_research_autopilot` route through
      the Hermes shim → GLM-5.2 (the shim itself is already built — Section B).
- [ ] **Confirm the real vibe CLI surface** and adjust the ONE seam `callVibeTool()` in
      `server/vibe/client.mjs` if `vibe-trading tool <name> --json -` isn't the actual command.
- [ ] Wire `analyze_options` — the only Vibe tool not yet called anywhere.

**DB migration — remaining (Directive 2.8):**
- [ ] Node side: drop `@supabase/supabase-js` from `package.json` + delete `supabase/schema.sql` +
      `scripts/db-up.mjs` (needs an `npm install` to rewrite the lockfile). No `@supabase` code imports
      remain, so this is dead-weight only.
- [ ] Mirror GLE elites to Obsidian `JARVIS/Genetics` (Node `obsidian/client.mjs` already has
      `VAULT.genetics`; wire a write from the daemon on `jarvis.gle.elite`, or a small Python POST).
- [ ] Add `vibe_runs` + `behavior_profiles` collections (write path in `server/vibe/mcp.mjs`).
- [ ] Purge stale "Supabase" text labels (UI subtitle in `Signals.tsx`, comments in `sim/engine.ts`,
      SOUL text "Version to Supabase" in `server/hermes/profiles.mjs`) — cosmetic, no behaviour change.

**Remaining directive tasks (by v2 number):**
- **1.1** ⏳ Obsidian + Graphify DONE (session 7 — vault, 14 nodes, Local REST API, codebase graph
  exported; see Section B). **Remaining:** MongoDB Atlas M0 cluster (operator, runbook §D) + the ONE
  Obsidian Restricted-Mode click, then integrate Atlas into the running system.
- **1.4** Operator (AMENDED model stack): `hermes deploy glm-5.2:cloud` + configure the
  **opencode-zen** (DeepSeek v4 Flash) and **openai-codex** (gpt-5.6-terra) providers in Hermes +
  `ollama pull ornith-1.0:9b` (offline). Then nats-server;
  `TV_COMPUTER_USE=1`, `JARVIS_BRAIN_SCALE=115.6K_MEMMAP`; voice sample. Code: parse memmap scale.
- **1.10** Live TradingView chart done in-dashboard (Section B). Remaining sub-piece: the **desktop
  computer_use drawing** path (entry/TP/SL lines onto the real app) is coded but unverified — needs
  `TV_COMPUTER_USE=1` + the desktop app to confirm end-to-end.
- **1.11** Remaining demo-data purge (TRADING + FILES + TERMINAL + SETTINGS hydration done — Section
  B): Research vault notes are still placeholders (wire Obsidian REST read); Performance/Signals run on
  sim history until Mongo is live (real once `MONGODB_URI` is set — data path already exists).
- **1.13** Self-update: JARVIS-PC plans via the `/v1` shim (GLM-5.2), writes/tests/integrates, logs
  here + Obsidian `JARVIS/TaskHistory`.

**Operator idea (2026-07-17) — cloud-sync the vault + NotebookLM Q&A layer ("access from anywhere"):**
- [ ] **Cloud sync is the real "from anywhere" mechanism** (NOT NotebookLM itself). Put
      `JARVIS-Vault` under a cloud-synced folder: Google Drive Desktop, Obsidian Sync, or a private
      git remote. Then the memory + `Graph/` export are reachable on any device that opens the vault.
      Lowest-effort: move the vault into a Google-Drive-synced path and set `JARVIS_VAULT` to it (the
      setup script + `OBSIDIAN_URL` already honor an override). Zero code needed.
- [ ] **NotebookLM sits ON TOP of the Drive-synced vault as an optional Q&A layer.** ⚠ Reality check
      (verify against Google's current docs before building): NotebookLM has **no official public API**
      for programmatically pushing sources, and Drive sources import as **snapshots with manual
      re-sync**, not live auto-update. So the pattern is: vault → Google Drive → point a NotebookLM
      notebook at that Drive folder → NotebookLM ingests the JARVIS notes + `Graph/` export as sources.
      This gives web/phone Q&A over JARVIS's memory, but it is a **read/ask layer**, not a write-back
      store — JARVIS's source of truth stays the local mirror + Obsidian. Do NOT wire it as a live
      memory backend (the token-cost cut already lives in `server/memory/store.mjs`).
- [ ] If a NotebookLM Enterprise / Agentspace (Vertex AI) API path is confirmed available, a small
      `server/notebooklm/` uploader could push the vault export on a schedule — gate behind an env flag,
      keep it OFF by default (external upload of project data = operator-authorized action only).

**XAUUSD focus (operator's stated core purpose) — suggested next, in priority order:**
1. **Bridge the TradingView MCP's live XAUUSD quote into the daemon** — a small relay that reads
   `quote_get`/`data_get_study_values` from the connected TradingView MCP (or Vibe `get_market_data`)
   and publishes `jarvis.market.quote` so JARVIS-MARKET scans use the *real* live gold price/levels,
   not the seeded model. (The daemon override hook `jarvis.market.quote` already exists — Section B —
   so this is just the producer side.) Highest remaining value for gold analysis.
2. **1.13 self-update** (JARVIS-PC + `/v1` shim + a `server/pc` write op).
3. Research-vault Obsidian wiring → DB-migration leftovers (GLE→Obsidian mirror, `vibe_runs`/
   `behavior_profiles`, `@supabase` dep removal, stale labels). (1.8 Slack is code-complete — §D token.)

## D. OPERATOR (BOSS) RUNBOOK — blockers a session cannot do alone

- [ ] **MongoDB Atlas (1.1):** mongodb.com → free account → deploy free **M0** cluster → Network
      Access allow your IP (or 0.0.0.0/0 for localhost dev) → create DB user + password → copy
      `mongodb+srv://user:pass@cluster.mongodb.net/` → put in `.env` as `MONGODB_URI`.
- [ ] **Obsidian + Graphify (1.1) — mostly automated in session 7, ONE manual click left:** vault
      `C:\Users\NAAHE\Documents\JARVIS-Vault` created (14 JARVIS nodes + `Graph/`), Local REST API
      v4.1.7 installed + key in `.env`, Graphify CLI installed + graph exported. **You must:** open
      Obsidian (already opens JARVIS-Vault) → Settings → Community plugins → **Turn on community
      plugins** (clears first-run Restricted Mode) → Local REST API loads and `:27124` starts. That is
      the only step no script can do (Obsidian gates plugin loading behind a deliberate human click).
      NOTE: "Graphifyy" is NOT an Obsidian plugin — it is the `graphifyy` PyPI CLI that *exports into*
      the vault; the built-in Graph View renders it. Nothing else to install.
- [ ] **Vibe-Trading (1.2):** `pip install -U vibe-trading-ai` → `vibe-trading init` → point the
      generated `.env` LLM provider block at the Hermes OpenAI-compatible endpoint (session helps).
      Leave broker connectors installed but OFF (SETTINGS toggle defaults OFF).
- [ ] **Hermes models (1.4, AMENDED 4-tier stack):** `hermes deploy glm-5.2:cloud` (PRIMARY);
      configure **opencode-zen** provider → `deepseek-v4-flash` (SECONDARY) and **openai-codex**
      provider → `gpt-5.6-terra` (TERTIARY) inside Hermes; `ollama pull ornith-1.0:9b` for the OFFLINE
      tier (fully local, no internet). Set `.env`: `MODEL_PRIMARY/SECONDARY/TERTIARY/OFFLINE` +
      `PROVIDER_SECONDARY/TERTIARY` + `OFFLINE_MODE=0`. ✔ 16GB RAM: Ornith 1.0 (9B) Q4 (~5.5-6GB) fits
      comfortably alongside the brain + GLE and is capable enough to run every profile solo offline.
- [ ] Install `nats-server`; set `TV_COMPUTER_USE=1` and `JARVIS_BRAIN_SCALE=115.6K_MEMMAP`.
- [ ] Drop a 10–30s clean voice sample into `servers/voice/` for Chatterbox cloning.
- [ ] **Slack (1.8):** the desktop Slack app alone is not enough — create a Slack *app + bot token*.
      api.slack.com/apps → Create New App → add Bot Token Scopes `chat:write`, `channels:history`,
      `groups:history` → Install to Workspace → copy the `xoxb-…` token → in `.env` set
      `SLACK_BOT_TOKEN=xoxb-…` and `SLACK_CHANNEL=<channel id>` → invite the bot into that channel
      (`/invite @yourbot`). Optional: per-profile `SLACK_CH_*`, and `SLACK_POLL_MS=6000` to let replies
      you type in Slack flow back to JARVIS. The bridge (`server/slack/bridge.mjs`, :3005) stays dormant
      until the token is set.
- [ ] (Optional, for real behavioral profile) export broker trade history CSV for `analyze_trade_journal`.
- [ ] Run `node start.mjs`, confirm a real Hermes reply + Vibe-Trading MCP tool call, then tell the
      session **"DB is up"** / **"Vibe is wired"**.

## E. KEY FILES MAP

- Frontend `src/`: `theme.ts` (tokens/NAV), `solar.ts` (profiles + `ROW_NODES`),
  `store/useStore.ts` (zustand bus), `components/three/` (`PlexusSphere`, `PlexusScene`, `Scene`),
  `screens/*` (HOME, HUD, TRADING, SIGNALS, PERFORMANCE, FILES, TERMINAL, RESEARCH, BRAIN,
  SETTINGS), `components/panels/*` (incl. `GleGenerations.tsx`; **add `VibeResearch.tsx`,
  `BehavioralDiagnostics.tsx`**), `db/*` (⚠ Supabase → migrate to Mongo), `sim/*` (sim + liveBus WS).
- Backend `server/`: `bus.mjs` (NATS + WS :8787), `db.mjs` (⚠ → Mongo), `hermes/*` (daemon, router,
  profiles, nats, hermesCli; **add OpenAI-compatible route + Vibe-Trading MCP registration**),
  `pc/server.mjs`, `tradingview/mcp.mjs` (**pattern to copy for `vibe/mcp.mjs`**),
  `obsidian/client.mjs`, `integrations.mjs`. `start.mjs` supervises all.
- Brain `brain/`: `run.py`, `brain.py`, `neurons.py`, `synapses.py`, `neuromod.py`, `config.py`
  + `brain/genetic/*` (GLE; `store.py` ⚠ → Mongo; **seed from 452-alpha library**).
- Voice `servers/voice/`: `chatterbox_server.py`, `whisper_server.py`.
- Config: `.env.example` (copy → `.env`; `MONGODB_URI` replaces Supabase keys; **add Vibe-Trading +
  Hermes OpenAI-endpoint + LIVE_BROKER_TRADING vars**). Vibe-Trading's own `.env` from `vibe-trading init`.
