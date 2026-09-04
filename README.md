# J.A.R.V.I.S. — Complete Setup Manual (Zero to Running)

> **Just A Rather Very Intelligent System** — a local, zero-subscription personal AI operating
> system for **MD Naahe Uddin Laskar** ("Boss"): a **self-improving biologically-adaptive spiking
> brain** (a "neuralink brain" that fires neurons, rewires its own synapses via STDP, and is designed
> to learn from every outcome the ten agents feed back into it — see §1a), a genetic
> learning engine, a 10-profile multi-agent **Forex trading intelligence (primary focus: XAUUSD /
> gold)** built on the Vibe-Trading research engine, a full PC-automation engine, and a cinematic 3D
> control room — unified over a NATS message bus, running on **localhost at zero subscription cost**.

**This README is a migration manual.** If you buy a new PC or reinstall Windows, follow it top to
bottom and you will get the entire system running. It assumes **no prior knowledge** — every command,
link, account step, and troubleshooting tip is spelled out. Do the steps **in order**. You can stop
after any "✅ Checkpoint" and the system will work at that level; later sections add more power.

> Reference hardware (what it was built and verified on): **Ryzen 5 5600G · 16GB RAM · no dedicated
> GPU · 256GB SSD + 500GB HDD · Windows 11 · Node 24 · Python 3.13**. It will run on anything similar.

---

## Table of contents

1. [What you are installing (plain English)](#1-what-you-are-installing-plain-english)
2. [Part A — Prerequisites (install these programs first)](#part-a--prerequisites-install-these-programs-first)
3. [Part B — Get the JARVIS code](#part-b--get-the-jarvis-code)
4. [Part C — Install JARVIS's own dependencies](#part-c--install-jarviss-own-dependencies)
5. [Part D — Configure environment (.env)](#part-d--configure-environment-env)
6. [Part E — First launch (the dashboard)](#part-e--first-launch-the-dashboard)
7. [Part F — MongoDB Atlas (cloud database)](#part-f--mongodb-atlas-cloud-database)
8. [Part G — Obsidian + Graphify (knowledge graph + long-term memory)](#part-g--obsidian--graphify-knowledge-graph--long-term-memory)
9. [Part H — Hermes Agent + the 5 free AI models](#part-h--hermes-agent--the-5-free-ai-models)
10. [Part I — NATS message bus](#part-i--nats-message-bus)
11. [Part J — Voice (Chatterbox + Whisper)](#part-j--voice-chatterbox--whisper)
12. [Part K — Vibe-Trading research engine](#part-k--vibe-trading-research-engine)
13. [Part L — TradingView MCP (JARVIS reads your live chart) ⭐ XAUUSD](#part-l--tradingview-mcp-jarvis-reads-your-live-chart--xauusd)
14. [Part M — Slack multi-agent channels (optional)](#part-m--slack-multi-agent-channels-optional)
15. [Part N — Broker trading (OFF by default — safety)](#part-n--broker-trading-off-by-default--safety)
16. [Everyday operating procedure](#everyday-operating-procedure)
17. [All ports & all repository links](#all-ports--all-repository-links)
18. [Troubleshooting](#troubleshooting)

---

## 1. What you are installing (plain English)

JARVIS is made of several programs that talk to each other over a "message bus" (like a group chat
for software). You do **not** need all of them to start — the dashboard runs on a built-in
simulation and lights up more features as you add each piece.

| Piece | What it does | Required to start? |
|---|---|---|
| **The dashboard** (React 3D UI) | The cinematic control room you look at | ✅ Yes |
| **The bus** (Node) | The "group chat" all parts use to talk | ✅ Yes (auto-starts) |
| **The brain** (Python) | A simulated biological neural network that learns | Recommended |
| **Hermes Agent** | The AI that actually thinks/answers (5-tier free model stack) | For real AI replies |
| **MongoDB Atlas** | Free cloud database that never sleeps | For saving data |
| **Obsidian + Graphify** | JARVIS's long-term memory + codebase knowledge graph (token-cost cut) | Recommended |
| **Vibe-Trading** | Backtests, 452 alpha factors, journal analysis | For real research |
| **TradingView MCP** | Lets JARVIS **read your live gold chart** | ⭐ For XAUUSD analysis |
| **NATS / Voice / Slack** | Real message broker, spoken replies, agent chat | Optional |

**The golden rule of this project:** everything lives **inside the JARVIS folder**
(`C:\Users\<YOU>\Desktop\JARVIS`). Don't scatter files outside it unless a step explicitly says so.

---

## 1a. The Neuralink Brain — what it is, and its honest status ⭐

JARVIS's centerpiece is a **biological adaptive brain**, not a chatbot wrapper. It is a real
**spiking neural network** (SNN) in `brain/` — 115,680 simulated leaky integrate-and-fire neurons
across 15 brain regions, wired by 19 pathways, with **four dendritic compartments per neuron** and
**six learning rules running every step**: STDP, eligibility traces, BCM metaplasticity, four-channel
neuromodulation (dopamine/acetylcholine/norepinephrine/serotonin), synaptic scaling, and R-STDP. It
fires neurons, forms and prunes synapses, extracts concepts by sparse coding, and passes through
developmental phases. **Unlike ChatGPT or Claude — transformer LLMs whose weights are frozen at
inference — this brain physically rewires itself from experience on every step.** That continual,
online self-improvement is the whole point.

**The brain is SEPARATE from Obsidian — by operator ruling (2026-07-18).** Obsidian is just text
files; the brain is a living network that thinks. The brain is the **main and only brain** of JARVIS:
its real memory lives in its own synaptic weights and HDD checkpoints, and it runs, learns, and
improves fully on its own even if the vault is deleted. Obsidian's only role for the brain is an
**optional one-way export journal** — persistent concepts the brain discovers get written out as
notes so *you* can read what it learned; nothing from the vault is ever fed back in, and no brain
function depends on the vault. The cloud LLM tier is the brain's slow deliberate reasoning partner — the
"emerging" intelligence is the **fusion of the fast SNN and the LLM through a closed loop.**

**Honest status (audited session 11, then wired):** the SNN simulation is **real and complete — not a
mock**, and as of session 11 the **closed self-improvement loop is wired end-to-end in code.** All five
connections that were previously built on only one side are now closed (see
`JARVIS_MASTER_CONTEXT.md` Section B for the implementation detail):

1. ✅ **Reward loop** — the brain subscribes to `jarvis.brain.reward` (NATS, with an HDD bus-bridge
   fallback), so **R-STDP now learns from real trade and task outcomes** instead of a decaying
   placeholder. Reward is clamped to [-1,1] and decays toward neutral between real events.
2. ✅ **Cognitive escalation** — when prediction error stays high on an unrecognized pattern, the brain
   raises `jarvis.cognitive.query`; the Hermes daemon answers it with GLM-5.2 and publishes
   `jarvis.cognitive.answer`, which the brain converts to a stable 256-d vector and **injects back as
   sensation.** Rate-limited to one escalation per 2,000 steps.
3. ✅ **Concept export journal (one-way)** — a concept that stays in the top-5 for ~120 steps fires
   `jarvis.brain.concept`, and the daemon journals it to vault `JARVIS/BrainConcepts.md`
   fire-and-forget. **The brain never reads the vault back** (separation ruling — the vault is never in
   the brain's data path, and nothing in the brain blocks on or degrades without Obsidian).
4. ✅ **Genetic → brain** — the brain subscribes to `jarvis.gle.elite` and applies the five evolved
   synaptic-weight genes onto their matching live pathways (bounded nudge, re-clipped to biological
   bounds, stale generations ignored). **Evolution now genuinely improves the running network.**
5. ✅ **Agents ↔ brain** — the daemon caches live brain state and injects a compact brain-context line
   (top concepts, prediction error, dopamine, phase) into **every one of the ten profiles' prompts**, so
   what the brain perceives biases what each agent attends to; completed agent work publishes reward
   back into the brain — closing the "feed → work → return → improve → repeat" cycle.

You can **watch this happen live** on the BRAIN screen: the new **Self-Improvement Loop** panel shows the
reward feed, the prediction-error trend (falling = the brain is learning), the brain↔LLM escalation log,
the last evolution weight-set applied, and the concepts it has journaled.

> ⚠️ **What's still unproven:** the loop is verified in code (unit + wiring tests, typecheck, build, GLE
> all green) but has **not yet run at full scale live**, because that needs `nats-server` running and the
> Hermes model stack deployed (operator steps 4-5 in Section C). Full-scale proof happens at the final
> integration run.

---

## Part A — Prerequisites (install these programs first)

Install each of these once. After each install, **open a brand-new terminal** so it picks up the new
program, then run the "verify" command.

> **Which terminal?** On Windows use **PowerShell** (search "PowerShell" in the Start menu). When a
> command below is labelled **PowerShell**, paste it there. A few optional commands are **bash** (Git
> Bash, installed with Git) — those are labelled too. **Do not paste bash commands into PowerShell** —
> PowerShell does not understand `&&`, `rm`, `cp`, `printf`, or a leading `!`. This is the #1 beginner
> mistake.

### A1. Node.js (runs the dashboard + servers) — **required**
1. Go to **https://nodejs.org/** → download the **LTS** Windows installer (v20 or newer; built on v24).
2. Run it, click Next through all defaults, Finish.
3. **Verify** (PowerShell):
   ```powershell
   node -v
   npm -v
   ```
   You should see version numbers (e.g. `v24.7.0` and `11.x`). If "not recognized", close and reopen
   PowerShell, or restart the PC.

### A2. Python 3.11+ (runs the brain + voice) — **required for the brain**
1. Go to **https://www.python.org/downloads/** → download Python **3.11, 3.12, or 3.13** for Windows.
2. Run the installer. **CRITICAL:** on the first screen tick **"Add python.exe to PATH"** before
   clicking Install. (If you forget, re-run the installer → Modify → tick it.)
3. **Verify** (PowerShell):
   ```powershell
   python --version
   pip --version
   ```

### A3. Git (downloads the code) — **required**
1. Go to **https://git-scm.com/download/win** → download and install (all defaults are fine). This
   also gives you **Git Bash** for the few bash commands.
2. **Verify** (PowerShell): `git --version`

### A4. A code editor — **strongly recommended**
- **VS Code**: https://code.visualstudio.com/ — used to edit `.env`, `rules.json`, etc.
- **Claude Code** (the AI coding tool that runs this project's AI features and the TradingView MCP):
  https://claude.com/claude-code — install and sign in. JARVIS's AI-assist and the TradingView MCP
  connection run **through Claude Code**.

### A5. TradingView Desktop — **required for live XAUUSD chart reading** (details in Part L)
1. Go to **https://www.tradingview.com/desktop/** → install the Windows app.
2. On Windows this installs as a **Microsoft Store (MSIX) package** — this matters a lot; Part L
   explains the special way it must be launched so JARVIS can read it.

> ✅ **Checkpoint A:** `node -v`, `python --version`, `git --version` all print versions.

---

## Part B — Get the JARVIS code

You should already have the `JARVIS` folder (it contains this README). If you're on a **new PC** and
need to copy it over, put the whole folder at:

```
C:\Users\<YOUR_USERNAME>\Desktop\JARVIS
```

Replace `<YOUR_USERNAME>` with your Windows username (on the reference machine it's `NAAHE`, so the
path is `C:\Users\NAAHE\Desktop\JARVIS`). **Every path in this manual uses that folder.**

Open PowerShell **inside** the JARVIS folder for all following commands:
```powershell
cd "C:\Users\<YOUR_USERNAME>\Desktop\JARVIS"
```

---

## Part C — Install JARVIS's own dependencies

Run these three, in order, from inside the JARVIS folder (PowerShell):

```powershell
# 1. Frontend (dashboard) dependencies
npm install

# 2. Backend (bus, servers) dependencies
cd server
npm install
cd ..

# 3. Python dependencies (brain + genetic engine + voice)
pip install -r requirements.txt
```

- `requirements.txt` includes **numpy** (the brain needs it), **pymongo** (cloud DB), and **psutil**
  (limits the genetic engine to 2 CPU cores). Voice extras are optional.
- If `pip` is slow or blocked, that's fine — only numpy is strictly required to run the brain.

> ✅ **Checkpoint C:** all three finish without red "ERROR" lines. (npm "vulnerabilities" warnings are
> normal and safe to ignore — do **not** run `npm audit fix --force`.)

---

## Part D — Configure environment (.env)

JARVIS reads settings from a file called `.env` in the JARVIS folder. A template is provided.

```powershell
Copy-Item .env.example .env
```

Open `.env` in VS Code. **You can leave everything blank to start** — the system has safe defaults and
runs on simulation. You'll fill specific values in the later parts (each part tells you exactly which
line). The important ones you'll set later:

| Variable | Set in Part | Purpose |
|---|---|---|
| `MONGODB_URI`, `MONGODB_DB` | F | Cloud database connection |
| `OBSIDIAN_API_KEY`, `OBSIDIAN_URL` | G | Knowledge graph |
| `HERMES_MODEL`, `MODEL_GLM/HERMES/GEMMA` | H | Which AI models answer |
| `VIBE_ENABLED`, `VIBE_BIN`, `LIVE_BROKER_TRADING` | K, N | Research engine + broker safety |
| `SLACK_BOT_TOKEN`, `SLACK_CHANNEL` | M | Agent chat in Slack |
| `SYMBOLS` | now | Markets to watch — **put XAUUSD first** |
| `TV_COMPUTER_USE` | L | Let JARVIS drive the TradingView app |

**Do this one now** — set your markets, gold first, by editing this line in `.env`:
```
SYMBOLS=XAUUSD,EURUSD,GBPJPY,BTCUSD
```

> **Never commit `.env` to git or share it** — it holds your private keys. It's already git-ignored.

---

## Part E — First launch (the dashboard)

From inside the JARVIS folder (PowerShell):

```powershell
node start.mjs
```

This supervises and boots every available piece; missing optional pieces are skipped with a printed
hint (no crash). When it settles, open a browser to:

```
http://localhost:3000
```

You'll see the **Holographic Plexus** control room. To run **only** the dashboard (no servers):
```powershell
npm run dev
```

The dashboard runs fully on its **in-browser simulation** and **auto-upgrades to live data** the
moment the bus (`node server/bus.mjs`) or the database is up — no code change needed.

**The 10 screens** (left sidebar): HOME · HUD · **TRADING** (live chart + signals) · SIGNALS ·
PERFORMANCE · FILES · TERMINAL · RESEARCH · BRAIN · SETTINGS.

> ✅ **Checkpoint E:** `http://localhost:3000` shows the animated control room. **You now have a
> working JARVIS.** Everything below adds real data and intelligence.

---

## Part F — MongoDB Atlas (cloud database)

**Why Atlas M0:** 512MB free forever, no credit card, and — critically — **it never pauses on
inactivity** (other free tiers sleep after a few idle days, which would take JARVIS's memory offline).

> **"Is 512MB really enough?" — yes, with room to spare. Here's the actual math.**
> The heavy data does **not** live in MongoDB. Only small text records do:
>
> | What | Where it lives | In MongoDB? |
> |---|---|---|
> | Brain state (1M+ neurons) | local HDD `data/BrainState` (+ memmap) | ❌ no |
> | Knowledge graph / notes | OneDrive vault | ❌ no |
> | Charts, PDFs, screenshots | local `JARVIS_ASSETS` | ❌ no |
> | Trade signals + outcomes | MongoDB | ✅ ~300 bytes each |
> | Genetic generations + elites | MongoDB | ✅ ~200–400 bytes each |
> | Vibe research logs | MongoDB | ✅ small |
>
> Worst case that's **~90MB per year** of continuous 24/7 running — so 512MB is **5+ years**. And JARVIS
> now **auto-prunes** the two collections that grow: elite chromosomes and vibe research logs get a
> **TTL index** so rows older than a year (chromosomes) / 180 days (vibe runs) expire automatically — the
> lasting value is already mirrored to the vault + HDD. Tune with `GLE_CHROMO_TTL_DAYS` / `VIBE_RUN_TTL_DAYS`
> (set either to `0` to keep forever). **You do not need a bigger database, and there isn't a better free
> one** — M0's never-pauses guarantee is exactly what a 24/7 system needs.

1. Go to **https://www.mongodb.com/cloud/atlas/register** → create a free account.
2. **Deploy a free cluster:** choose the **M0 (Free)** tier → pick a nearby region → Create.
3. **Create a database user:** Atlas → *Database Access* → *Add New Database User* → username +
   password (save these) → built-in role *Read and write to any database*.
4. **Allow network access:** Atlas → *Network Access* → *Add IP Address* → for localhost dev choose
   **Allow access from anywhere** (`0.0.0.0/0`) → Confirm.
5. **Get the connection string:** Atlas → *Database* → *Connect* → *Drivers* → copy the string, it
   looks like:
   ```
   mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Put it in `.env` (replace `<user>`/`<password>` with your real ones):
   ```
   MONGODB_URI=mongodb+srv://YOURUSER:YOURPASS@cluster0.xxxxx.mongodb.net/
   MONGODB_DB=jarvis
   ```
7. Restart `node start.mjs`. The Hermes daemon logs `MongoDB connected · jarvis` when it works.

> ✅ **Checkpoint F:** the daemon prints `signal persistence: MongoDB Atlas`. Trade signals and genetic
> generations/elites now persist to the cloud and stream live to the dashboard. (Brain checkpoints stay on
> the local HDD by design — they're large and machine-specific; see Part G.7 + the storage table above.)

---

## Part G — Obsidian + Graphify (knowledge graph + long-term memory)

Obsidian is JARVIS's long-term memory (a folder of linked notes). **Graphify** turns the codebase into
a queryable knowledge graph and exports it *into* the Obsidian vault. This is the layer that lets JARVIS
recall prior context instead of re-reading files every turn — the token-cost cut.

> ⚠️ **Two facts that trip everyone up — read first:**
> 1. **"Graphify/Graphifyy" is NOT an Obsidian community plugin.** It does not exist in Obsidian's plugin
>    registry under any spelling. It is a **Python CLI** (PyPI package `graphifyy`, command `graphify`)
>    that *exports* a graph into your vault. Obsidian's **built-in Graph View** then renders it. Do not
>    go looking for it in *Browse* — you will not find it, and a look-alike would be a typosquat.
> 2. Obsidian opens every **new** vault in **Restricted Mode**, which blocks community plugins from
>    loading until you flip **one switch in the UI**. No script can bypass this (it is a deliberate
>    security gate). Until you do, the Local REST API port `:27124` stays closed.

### G.0 — Where the vault lives, and WHY (OneDrive residency — read this first) ⭐

**The JARVIS vault must live inside your OneDrive-synced folder**, not a normal local folder. On the
reference machine that is:

```
C:\Users\NAAHE\OneDrive\JARVIS-Vault
```

set in `.env` as `OBSIDIAN_VAULT_PATH=C:/Users/<YOU>/OneDrive/JARVIS-Vault`.

**Why OneDrive (Directive §2.7 — cloud continuity):** the vault is JARVIS's entire long-term memory —
every note, the knowledge graph, genetic winners, trade history summaries, task history. If it sat in a
plain local folder and your PC died, that memory would be gone. By living in OneDrive, the operating
system syncs it to the cloud automatically, with **no custom sync code**. So on **any new PC**, you just
sign into OneDrive, wait for `JARVIS-Vault` to download, and JARVIS wakes up with its full memory intact.
Three components all read/write this same OneDrive path: **Hermes** (the agent), the **Obsidian Local
REST API** plugin, and the **brain's Neuro-Symbolic Graph Interface**.

**The text-only rule (protects the free 5GB OneDrive tier):** every note is pure text (Markdown / JSON in
a code block). Binaries — chart images, PDFs, screenshots — are **never** put in the vault; they go to a
**local-only folder outside OneDrive** (`JARVIS_ASSETS`, e.g. `D:\JARVIS-Assets`), and a note just stores
a text link pointing at them. Two background services enforce this automatically — see **G.7**.

**Restoring JARVIS on a brand-new PC (the whole point of OneDrive residency):**
1. Install OneDrive and **sign into the same Microsoft account**. Let it finish syncing so
   `C:\Users\<YOU>\OneDrive\JARVIS-Vault` exists and is fully downloaded (not "online-only" — right-click
   the folder → **Always keep on this device**).
2. Copy the JARVIS code folder to the Desktop (Part B) and run the dependency install (Part C).
3. In `.env` set `OBSIDIAN_VAULT_PATH` to the new machine's OneDrive vault path, and `JARVIS_ASSETS` to a
   local drive on the new machine. **`MONGODB_URI` is the same string as before** — the cloud DB is shared,
   so trade history and genetic generations are already there, nothing to migrate.
4. Open the vault once in Obsidian and turn off **Restricted Mode** (G.2). That's it — JARVIS is back with
   its full memory. The knowledge graph re-hydrates from the synced notes; the memory layer re-loads from
   `JARVIS/Memory.md`.

> ⚠️ Binaries (`JARVIS_ASSETS`) and brain checkpoints (`JARVIS_HDD` → `data/BrainState`) are **local to each
> machine** by design and do **not** follow you across PCs — that's intentional (they're large and
> machine-specific). Only the OneDrive vault (memory/graph) and MongoDB (trade history) are portable, and
> together they're everything JARVIS needs to feel continuous.

### G.1 — Automated setup (one command)

From the JARVIS folder, run the setup script. It creates the vault, all 14 `JARVIS/…` nodes, installs +
configures the Local REST API plugin, installs the Graphify CLI, builds the codebase graph, and exports
it into the vault:

```bash
node scripts/setup_obsidian.mjs          # vault + Local REST API plugin + key → prints the key
uv tool install graphifyy                # the Graphify CLI (or: pipx install graphifyy)
graphify install                         # register the /graphify skill with your AI assistants
graphify update .                        # build the codebase graph (local AST, 0 token cost)
graphify export obsidian --dir "C:/Users/<YOU>/Documents/JARVIS-Vault/Graph"   # export into the vault
```

The script prints your `OBSIDIAN_API_KEY` — paste it into `.env` (it also pre-writes it into the plugin
config, so the two already match). `OBSIDIAN_URL=http://127.0.0.1:27124` is the default.

### G.2 — The one manual step (Restricted Mode — ~15 seconds, only a human can do it)

1. Open **Obsidian** (the script registers the vault so Obsidian opens **JARVIS-Vault** automatically).
2. **Settings (gear) → Community plugins → "Turn on community plugins"** (this clears Restricted Mode).
3. **Local REST API** loads immediately and the `:27124` server starts. The key is already set — nothing
   to paste inside Obsidian.

### G.3 — Verify

```bash
curl -s -H "Authorization: Bearer <YOUR_KEY>" http://127.0.0.1:27124/vault/     # should list JARVIS/ and Graph/
```

If that returns JSON, the round-trip works: the Hermes daemon reads/writes the vault, the memory layer
mirrors into `JARVIS/Memory.md`, and the built-in Graph View shows the `Graph/` folder as a live graph.

### G.4 — Keeping the graph fresh (two ways)

**Manual** — after you change code, rebuild the graph (no API cost, local only) and re-export:

```bash
graphify update .
graphify export obsidian --dir "C:/Users/<YOU>/Documents/JARVIS-Vault/Graph"
```

Inside any AI assistant you can also just type `/graphify .` (the skill was registered by `graphify install`).

**Automatic (recommended) — a live watcher so the graph is never stale.** Instead of remembering to
rebuild, run graphify's file-watcher once and leave it running. It rebuilds the graph the moment any
**code** file changes (event-driven, local AST, 0 token cost) so every query reflects the current code:

```bash
# one-time: the watcher needs the 'watchdog' package in graphify's environment
uv tool install --with watchdog graphifyy

# start the watcher (leave running in its own terminal). --debounce 1 = rebuild ~1s after you stop editing
python -m graphify.watch . --debounce 1
```

> **Path note (this machine):** graphify is installed via `uv`, so it is **not on PATH**. The real Python
> is `C:\Users\NAAHE\AppData\Roaming\uv\tools\graphifyy\Scripts\python.exe` and the CLIs (`graphify.exe`,
> `graphify-mcp.exe`) live in that same `Scripts\` folder — call them by full path if `graphify` isn't found.
> Note the venv dir is spelled **`graphifyy`** (double-y), matching the PyPI package name.

**Why a watcher, not a 1-second timer:** a full rebuild takes ~20-30s (AST-extracts ~170 files), so a
literal "every second" timer would stack rebuilds and never finish while pinning the CPU. The watcher is
strictly better — it fires the instant you save and sits idle (0 CPU) when nothing changes, so the graph
is effectively always current.

**Limitations to know:**
- The watcher auto-rebuilds on **code** changes only (`.ts/.tsx/.mjs/.py/...`). **Doc/markdown** changes
  (this README, `JARVIS_MASTER_CONTEXT.md`, vault notes) need a manual `graphify update .` because semantic
  doc extraction needs an LLM key. For cutting tokens on the actual code, code coverage is what matters.
- The watcher survives reboots on this machine — it is wired to **auto-start at every Windows logon** (see
  G.6 below). To move it to a new PC, redo the G.6 steps there.
- Community **names** in `GRAPH_REPORT.md` are only refreshed by `graphify cluster-only .`; the watcher
  keeps the graph *structure* (nodes/edges/`file:line`) current, which is what `graphify query` needs.

**How an AI assistant uses this to cut your tokens** — query the graph for exact `file:line` locations,
then open only that tight range instead of reading whole files:

```bash
graphify query "<natural-language question>" --budget 800   # → NODE <sym> [src=path loc=Lnn]
graphify query "<symbol>" --context-filter call --budget 300 # pinpoint one symbol cheaply
graphify path "AuthModule" "Database"                        # shortest path between two concepts
graphify explain "<node>"                                    # plain-language explanation of a node
```

> **Reading the watcher log:** `[graphify watch] Rebuilt: N nodes, M edges` = the graph was updated.
> `No code-graph topology changes detected; outputs left untouched` = your edit changed no nodes/edges
> (e.g. a comment or whitespace), so it correctly skipped rewriting an identical graph — not an error.

### G.6 — Make the watcher permanent (auto-start at logon)

So you never have to remember to start it, the watcher auto-launches at every Windows logon via two files
(both kept inside the JARVIS folder / your user profile — no admin rights needed):

1. **`scripts/graphify-watch.cmd`** (in the repo) — the launcher. `cd`s into the JARVIS folder and runs
   `pythonw.exe -m graphify.watch . --debounce 1` (windowless, using graphify's uv `graphifyy` env).
2. **A Startup shortcut** — `%AppData%\Microsoft\Windows\Start Menu\Programs\Startup\JARVIS-GraphifyWatch.cmd`
   which does `start "" /min "C:\Users\<YOU>\Desktop\JARVIS\scripts\graphify-watch.cmd"`. Anything in that
   Startup folder runs automatically when you log in.

To recreate on a new PC (PowerShell), after `uv tool install --with watchdog graphifyy`:

```powershell
# point these two paths at your machine, then:
$startup = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\JARVIS-GraphifyWatch.cmd"
'@echo off',
'start "" /min "C:\Users\<YOU>\Desktop\JARVIS\scripts\graphify-watch.cmd"' | Set-Content -Encoding ASCII $startup
```

Manual control any time:

```bash
# start now without rebooting:
"C:\Users\<YOU>\Desktop\JARVIS\scripts\graphify-watch.cmd"
# see if it's running:
wmic process where "name='pythonw.exe'" get commandline | findstr graphify.watch
# stop it (find the PID from the line above, then):
taskkill /PID <pid> /F
```

> **What a reboot spawns:** one *logical* watcher = a **pair** of `pythonw.exe` processes — the uv shim in
> `...\uv\tools\graphifyy\Scripts\` plus its child real interpreter in `...\uv\python\cpython-3.11...\`.
> That parent+child pair is normal for a single watcher; you do not have two watchers.

> ✅ **Checkpoint G:** `curl` to `:27124` lists your vault; the memory layer writes to `JARVIS/Memory.md`;
> the `Graph/` folder renders in Obsidian's Graph View. **Note:** the memory layer works even *without*
> Obsidian — it keeps a local mirror at `D:/BrainState/memory.json` (see Part G.5), so JARVIS remembers
> across sessions offline. Obsidian is the human-readable, durable copy.

### G.5 — How the memory layer works (`server/memory/store.mjs`)

- On every operator turn the daemon (`agentChat`) recalls a **short digest of relevant remembered facts**
  and injects only that — instead of the frontend re-sending heavy context. That is the token saving.
- After a turn, durable operator statements (preferences, standing instructions, facts) are auto-remembered.
- Recall is **deterministic keyword-overlap scoring** — no embeddings, no network, no RAM for a vector
  model. Cheap and stable on the 16GB box, and **works fully offline**.
- Source of truth is the local mirror `D:/BrainState/memory.json` (falls back to `~/.jarvis/memory.json`);
  Obsidian `JARVIS/Memory.md` is a best-effort durable mirror, re-hydrated on boot if the local file is empty.
- Tunables in `.env`: `MEMORY_MAX` (cap, default 2000), `MEMORY_RECALL_K` (facts injected per turn, default 5).

### G.7 — Keeping the vault inside the OneDrive 5GB tier (Directive §2.7)

The vault lives in OneDrive so it restores on any PC at login. To stay within the free **5GB** tier, every
note is **text-only** (Markdown / JSON-in-code-block) — binaries (chart images, PDFs, screenshots) go to a
**local assets folder outside OneDrive** (`JARVIS_ASSETS`, e.g. `D:\JARVIS-Assets`) and a note just links to
them. Two background services enforce this and prevent sync conflicts:

- **`vault-size`** (`server/pc/vault-size.mjs`) — audits the vault **weekly or every 500 notes** (whichever
  first). If total size crosses the **200MB soft warning** (`VAULT_SIZE_WARN_MB`) or any note embeds binary
  (a base64 `data:` URI, a `![[binary]]` embed, or a stray binary file in the vault), JARVIS **says a verbal
  alert** and publishes a `jarvis.vault.size` report. Run a one-off audit any time:
  `node server/pc/vault-size.mjs`. Tunables: `VAULT_SIZE_WARN_MB` (200), `VAULT_QUOTA_MB` (5120),
  `VAULT_SIZE_EVERY_MIN` (10080 = weekly), `VAULT_NOTE_MILESTONE` (500).
- **single-writer lock** (`server/pc/vault-lock.mjs`) — before writing, JARVIS drops `.jarvis-active-instance`
  (hostname + timestamp) in the vault root. If a second machine starts and finds a **<5-min-old** lock from a
  *different* host, it opens **read-only** and alerts the operator, so two PCs never create a OneDrive
  "conflicted copy" by editing at once.

Both start automatically with `node start.mjs` (optional services — they never block boot).

---

## Part H — Hermes Agent + the 5 free AI models

**Hermes Agent** is the only "brain" that reasons/answers. JARVIS only **names** models; Hermes
reaches the providers. It runs a **5-tier ZERO-COST stack** — every cloud tier is a genuinely free
model on **OpenRouter**, and the offline tier runs locally via **Ollama**.

> ⚠️ **Verified the hard way (session 14).** Do NOT use `opencode-zen` — every model on it
> (`gpt-5.6-luna/terra/sol`, `claude-haiku-4-5`, `gemini-3.8-flash`, `gpt-5-nano`) returns
> **"No payment method"**. `gpt-5.6-luna` on OpenAI is real but needs credits. These tiers were chosen
> by **benchmarking free models on an actual XAUUSD trading task**, not by reputation — several
> well-named candidates (`cohere/north-mini-code`, `inclusionai/ling-3.0-flash-fin`) passed a trivial
> "say OK" but **errored on real work**.

| Tier | Model | Where it runs | RAM |
|---|---|---|---|
| CODE · PineScript + self-update | **`minimax/minimax-m3:free`** | Cloud (OpenRouter) | 0 local |
| PRIMARY · heavy reasoning | **`minimax/minimax-m3:free`** | Cloud (OpenRouter) | 0 local |
| SECONDARY · structured/tool | **`nvidia/nemotron-3-ultra-550b-a55b:free`** (550B) | Cloud (OpenRouter) | 0 local |
| TERTIARY · fast/light | **`minimax/minimax-m2.7:free`** | Cloud (OpenRouter) | 0 local |
| OFFLINE · no-internet fallback | **`qwen2.5:7b-instruct`** (Q4, 4.7GB) | Local CPU (Ollama) | ≤6GB |

1. Install **Hermes Agent** (its own installer). Verify: `hermes status`.
2. Point Hermes at OpenRouter and pull the offline model:
   ```
   # ~/AppData/Local/hermes/config.yaml  →  model block:
   #   default:  minimax/minimax-m3:free
   #   provider: openrouter
   #   base_url: https://openrouter.ai/api/v1
   ollama pull qwen2.5:7b-instruct
   ```
   You need an **OpenRouter API key** (free tier) in Hermes's `.env` as `OPENROUTER_API_KEY`.
3. In `.env`, point JARVIS at the same models:
   ```
   HERMES_MODEL=
   MODEL_CODE=minimax/minimax-m3:free
   MODEL_PRIMARY=minimax/minimax-m3:free
   MODEL_SECONDARY=nvidia/nemotron-3-ultra-550b-a55b:free
   MODEL_TERTIARY=minimax/minimax-m2.7:free
   MODEL_OFFLINE=qwen2.5:7b-instruct
   PROVIDER_CODE=openrouter
   PROVIDER_PRIMARY=openrouter
   PROVIDER_SECONDARY=openrouter
   PROVIDER_TERTIARY=openrouter
   OFFLINE_MODE=0
   ```
   > **Why hosted for the heavy tiers?** Of 16GB, Windows (~3.5GB) + Vega 7 UMA + the JARVIS runtime +
   > the 115.6K-neuron SNN + the GLE leave only **~5.5-7GB** for weights — exactly one 9B-class Q4
   > build. So the big models run free in the cloud at **0 local RAM**, and `qwen2.5:7b-instruct`
   > (4.7GB) is the local fallback. `OFFLINE_MODE=1` pins everything local.
   > **Expect a quality gap offline:** on the same XAUUSD+FOMC prompt the cloud tier answered
   > *"Skip — don't trade pre-FOMC"* (it noticed the EMAs were flat) while the 7B said *"Trade."*
   > Offline is directionally useful, not risk-disciplined.

4. (Optional) create matching profiles so each agent keeps isolated memory:
   `hermes profile create JARVIS-MARKET` … (else all use your default profile).

The browser cannot run a CLI, so it talks to Hermes through the daemon bridge
(`POST http://localhost:3002/agent/chat`). If the daemon is down, the UI shows a clear "Hermes daemon
unreachable" message — there is **no silent fallback**, by design.

> ✅ **Checkpoint H:** in the dashboard, type a command (or press `/`) and get a real model reply.

---

## Part I — NATS message bus

Optional but recommended: the real message broker (JARVIS falls back to an in-process/file bus
without it, so everything still works).

1. Install **nats-server**: https://github.com/nats-io/nats-server/releases (download the Windows
   binary, put it on your PATH). Or via Chocolatey: `choco install nats-server`.
2. `start.mjs` launches it automatically on **port 4222** if found.

> ✅ **Checkpoint I:** `start.mjs` logs `NATS connected` instead of `using in-process bus`.

---

## Part J — Voice (Chatterbox + Whisper)

Optional. Without these, the dashboard uses the browser's built-in speech as a stand-in.

1. Voice deps: `pip install faster-whisper chatterbox-tts` (both are already listed in
   `requirements.txt`; `fastapi`/`uvicorn` come with the rest of the Python deps in Part C).
2. Drop a **10–30 second clean voice sample** (`.wav`) into `servers/voice/` for Chatterbox to clone.
3. `start.mjs` launches Chatterbox (**:5002**) and Whisper (**:5003**) if their deps are present.
4. Wake word is **"JARVIS"**; every reply begins with "Boss".

> ⚠️ **The servers start even when the deps are missing — they just degrade silently.** If you see these
> two lines in the boot log, the packages are not installed and voice is running on fallbacks:
> ```
> [whisper]    faster-whisper unavailable (No module named 'faster_whisper'); install to enable STT
> [chatterbox] chatterbox-tts unavailable (No module named 'chatterbox'); using Windows SAPI fallback
> ```
> That means **speech-to-text is off entirely** (no wake word, no voice input) and replies speak in a
> generic Windows SAPI voice rather than your cloned one — even if `voice_sample.wav` is sitting right
> there. Run the Part J step 1 install and reboot the stack; `chatterbox-tts` pulls a CPU torch build
> (~200MB+ download), so give it time.

> ✅ **Checkpoint J:** say "JARVIS" → the mic check passes and it listens; replies speak in the cloned
> voice.

---

## Part K — Vibe-Trading research engine

This is JARVIS's professional backtest + validation + factor library + trade-journal analyzer, added
as an MCP server the trading agents call.

- Repository: **https://github.com/HKUDS/Vibe-Trading**
- Install:
  ```powershell
  pip install -U vibe-trading-ai
  vibe-trading init
  ```
- **Route its AI through Hermes (zero extra cost):** JARVIS's Hermes daemon exposes an
  OpenAI-compatible endpoint at `http://localhost:3002/v1`. In Vibe-Trading's own `.env` (created by
  `vibe-trading init`) set:
  ```
  OPENAI_BASE_URL=http://localhost:3002/v1
  OPENAI_API_KEY=anything      # ignored by the shim, but the field must be non-empty
  ```
  so `run_swarm` / `run_research_autopilot` resolve to GLM-5.2 with no separate key.
- Enable it in JARVIS's `.env`:
  ```
  VIBE_ENABLED=1
  VIBE_BIN=            # leave blank to auto-detect the vibe-trading CLI on PATH
  ```
- **21 of 22 tools need no API key** (backtest, factor_analysis, pattern_recognition,
  analyze_trade_journal, get_market_data, web_search, …). The broker layer stays OFF (Part N).

> ✅ **Checkpoint K:** JARVIS-BACKTEST/VALIDATOR use real Vibe-Trading backtests; the TRADING screen's
> VIBE RESEARCH panel shows engine status.

---

## Part L — TradingView MCP (JARVIS reads your live chart) ⭐ XAUUSD

**This is what lets JARVIS actually READ and analyze your live gold chart** (indicator values, price
bars, structure) — not just show you a picture. It connects to TradingView **Desktop** over Chrome
DevTools Protocol (CDP).

- MCP repository: **https://github.com/LewisWJackson/tradingview-mcp-jackson.git**
- It lives **inside JARVIS** at `C:\Users\<YOU>\Desktop\JARVIS\tradingview-mcp-jackson\`.

### L1. Install the MCP server
PowerShell, from inside the JARVIS folder:
```powershell
git clone https://github.com/LewisWJackson/tradingview-mcp-jackson.git tradingview-mcp-jackson
cd tradingview-mcp-jackson
Remove-Item -Recurse -Force .git   # so it's not a nested git repo inside JARVIS
npm install
Copy-Item rules.example.json rules.json
cd ..
```

### L2. Register it with Claude Code (project-scoped config)
Create `C:\Users\<YOU>\Desktop\JARVIS\.mcp.json`. Use this exact content (forward slashes; replace
`<YOU>` with your username). Writing it via PowerShell guarantees clean UTF-8 (no BOM, which would
break JSON):
```powershell
$json = @'
{
  "mcpServers": {
    "tradingview": {
      "command": "node",
      "args": ["C:/Users/<YOU>/Desktop/JARVIS/tradingview-mcp-jackson/src/server.js"]
    }
  }
}
'@
[System.IO.File]::WriteAllText("C:\Users\<YOU>\Desktop\JARVIS\.mcp.json", $json)
```
Then **restart Claude Code** so it loads the config. It exposes **78 tools** (health, chart, data,
pine, drawing, alerts, replay, indicators, morning brief, …).

### L3. ⚠ The critical Windows step — launch TradingView with CDP
On Windows, TradingView Desktop is an **MSIX (Microsoft Store) package**. **Launching it normally
DROPS the debug flag**, so CDP never opens and JARVIS cannot read the chart. There is **no standalone
`.exe`** on Windows — the website download is the same MSIX.

**The solution** (already scripted for you). From inside the mcp folder:
```powershell
cd tradingview-mcp-jackson
powershell -ExecutionPolicy Bypass -File launch-tv-cdp.ps1
```
This script (created during setup): finds the TradingView package, **fully quits** any running copy
(Electron's single-instance lock would otherwise ignore the flag), relaunches it **inside its package
context with `--remote-debugging-port=9222`** using Microsoft's `Invoke-CommandInDesktopPackage`, and
waits until port 9222 is open.

If you ever need to do it by hand (e.g. the script's version path is stale after a TV update):
```powershell
Get-Process TradingView -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 3
$pkg = Get-AppxPackage *TradingView*
Invoke-CommandInDesktopPackage -PackageFamilyName $pkg.PackageFamilyName -AppId 'TradingView.Desktop' `
  -Command (Join-Path $pkg.InstallLocation 'TradingView.exe') -Args '--remote-debugging-port=9222'
```

### L4. Verify JARVIS is reading gold
In Claude Code, ask: **"run tv_health_check"**. Expected: `cdp_connected: true` and your chart symbol
(e.g. `BLACKBULL:XAUUSD`). Then try:
- **"run chart_get_state"** — symbol, timeframe, indicators on the chart
- **"get a quote for XAUUSD"** — live gold price
- **"get OHLCV summary"** — range, % change, last bars
- **"run morning_brief"** — reads your `rules.json` and gives a session bias for each watchlist symbol

### L5. Make it XAUUSD-first
Edit `tradingview-mcp-jackson\rules.json`:
```json
"watchlist": ["XAUUSD", "EURUSD", "GBPJPY", "BTCUSD"],
"default_timeframe": "60",
```
and fill in your gold bias criteria and risk rules (a complete XAUUSD template is already written into
this file — refine it to how you trade).

> ✅ **Checkpoint L:** `tv_health_check` → `cdp_connected: true`; you can pull live XAUUSD price + EMAs.

**Two TradingView layers, don't confuse them:**
- **This MCP (Part L)** = Claude/JARVIS *reads & controls* the real chart over CDP. Highest fidelity.
- **`server/tradingview/mcp.mjs` (port 3001)** = JARVIS's own bridge that *draws* entry/TP/SL lines on
  the chart via Hermes `computer_use` (vision + input). Set `TV_COMPUTER_USE=1` + run
  `hermes computer-use install` once to enable real chart writes.
- The **embed widget** on the TRADING screen is just a live *view* for you (an iframe; code can't read
  from it).

---

## Part M — Slack multi-agent channels (optional)

Watch the ten agents "think" in Slack and reply to them.

1. Create a Slack app: **https://api.slack.com/apps** → *Create New App* → *From scratch*.
2. *OAuth & Permissions* → add **Bot Token Scopes**: `chat:write`, `channels:history`, `groups:history`.
3. *Install to Workspace* → copy the **Bot User OAuth Token** (`xoxb-…`).
4. In Slack, create a channel and invite the bot: `/invite @yourbot`. Copy the channel ID.
5. In `.env`:
   ```
   SLACK_BOT_TOKEN=xoxb-your-token
   SLACK_CHANNEL=C0XXXXXXX
   SLACK_POLL_MS=6000      # lets replies you type in Slack flow back to JARVIS
   ```
6. The Slack bridge (`server/slack/bridge.mjs`, **port 3005**) stays dormant until the token is set.

> ✅ **Checkpoint M:** agent reasoning appears in your Slack channel; typing there reaches JARVIS.

---

## Part N — Broker trading (OFF by default — safety)

JARVIS is **research-and-analysis by default**. Real order placement is **hard-disabled** behind two
independent safety layers.

1. **SETTINGS screen → Vibe-Trading section → LIVE BROKER TRADING toggle** (defaults **OFF**). Turning
   it on is the only way real orders can ever be placed.
2. Even ON, Vibe-Trading's own **mandate** (symbol universe, max order size, exposure, leverage, daily
   cap), a **filesystem kill switch**, and an **audit ledger** must all pass — a second layer.
3. A **manual KILL SWITCH** button halts all broker activity instantly regardless of the toggle.

Leave it **OFF** unless you have deliberately configured a broker and mandate. `.env` mirrors it:
```
LIVE_BROKER_TRADING=0
VIBE_BROKER=none
```
Other safety: `ALLOW_DESTRUCTIVE=0` (JARVIS-PC won't delete/overwrite files until you opt in).

---

## Everyday operating procedure

Once installed, a normal session:

1. **Start JARVIS:** PowerShell in the JARVIS folder → `node start.mjs` → open `http://localhost:3000`.
2. **Enable live chart reading (for XAUUSD):**
   ```powershell
   cd "C:\Users\<YOU>\Desktop\JARVIS\tradingview-mcp-jackson"
   powershell -ExecutionPolicy Bypass -File launch-tv-cdp.ps1
   ```
   then in Claude Code: **"run tv_health_check"** → expect `cdp_connected: true`.
3. **Analyze gold:** ask for `morning_brief`, `quote_get XAUUSD`, `data_get_study_values`,
   `chart_get_state`, or a `capture_screenshot`.
4. **Let the agents work:** the consensus pipeline (MARKET→STRATEGY→BACKTEST→VALIDATOR→PINESCRIPT→
   BREAKDOWN→TRADEREPORT) runs and publishes confirmed signals to the LIVE SIGNAL panel.
5. **Stop:** `Ctrl+C` in the `start.mjs` terminal.

---

## All ports & all repository links

**Ports:**
| Port | Service | File |
|---|---|---|
| 3000 | React 3D dashboard | `src/` |
| 3001 | TradingView bridge (computer_use draw) | `server/tradingview/mcp.mjs` |
| 3002 | Hermes daemon (+ `/v1` OpenAI shim, `/db`, `/config`) | `server/hermes/daemon.mjs` |
| 3003 | PC control (files/terminal) | `server/pc/server.mjs` |
| 3004 | Vibe-Trading MCP bridge | `server/vibe/mcp.mjs` |
| 3005 | Slack bridge | `server/slack/bridge.mjs` |
| 4222 | NATS message bus | `server/bus.mjs` (+ nats-server) |
| 5002 | Chatterbox voice (TTS) | `servers/voice/chatterbox_server.py` |
| 5003 | Whisper (STT) | `servers/voice/whisper_server.py` |
| 8787 | Bus ↔ browser WebSocket | `server/bus.mjs` |
| 9222 | TradingView CDP (debug port) | TradingView Desktop (via `launch-tv-cdp.ps1`) |
| 27124 | Obsidian Local REST | Obsidian "Local REST API" plugin (see Part G) |
| — | TradingView MCP (Jackson) | `tradingview-mcp-jackson/src/server.js` (stdio, no port) |

**Repositories & downloads:**
- JARVIS TradingView MCP: **https://github.com/LewisWJackson/tradingview-mcp-jackson.git**
- Vibe-Trading engine: **https://github.com/HKUDS/Vibe-Trading** (`pip install vibe-trading-ai`)
- Node.js: https://nodejs.org/ · Python: https://www.python.org/downloads/ · Git: https://git-scm.com/download/win
- Claude Code: https://claude.com/claude-code · VS Code: https://code.visualstudio.com/
- MongoDB Atlas: https://www.mongodb.com/cloud/atlas/register
- Obsidian: https://obsidian.md/ · Local REST API plugin: https://github.com/coddingtonbear/obsidian-local-rest-api/releases
- Graphify (knowledge-graph CLI — **not** an Obsidian plugin): `uv tool install graphifyy` · https://github.com/Graphify-Labs/graphify
- TradingView Desktop: https://www.tradingview.com/desktop/
- NATS server: https://github.com/nats-io/nats-server/releases
- Slack apps: https://api.slack.com/apps

---

## Troubleshooting

| Problem | Cause & fix |
|---|---|
| **`&&` / `!` / `rm` errors in the terminal** | You pasted a **bash** command into **PowerShell**. Use the PowerShell version, or run bash commands in **Git Bash**. |
| **`tv_health_check` → `cdp_connected: false`** | TradingView isn't running with the debug flag. Run `launch-tv-cdp.ps1` (Part L3). Confirm with `Test-NetConnection 127.0.0.1 -Port 9222`. |
| **`tv_launch` → "TradingView not found"** | Expected on Windows (MSIX). Don't use `tv_launch`; use `launch-tv-cdp.ps1` instead. |
| **Port 9222 still closed after launch** | TradingView was already open flag-less. The script kills it first; if you launched TV manually, fully quit it and re-run the script. |
| **TradingView updated, script path stale** | The `.ps1` derives the path from `Get-AppxPackage *TradingView*`, so it self-heals. If you hard-coded a version, re-derive it. |
| **MCP server not showing in Claude** | Check `JARVIS/.mcp.json` is valid JSON (no BOM — use the `WriteAllText` method), then **restart Claude Code**. |
| **`node -v` "not recognized"** | Reopen the terminal or restart the PC after installing Node. |
| **`python` opens Microsoft Store** | Python wasn't added to PATH. Re-run the installer → Modify → tick "Add to PATH". |
| **Dashboard loads but no live data** | Normal — it's on simulation. Start `node start.mjs` and/or set `MONGODB_URI` (Part F). It auto-upgrades to live. |
| **"Hermes daemon unreachable"** | Hermes isn't installed/running. Complete Part H; there is no fallback by design. |
| **MongoDB won't connect** | Check Network Access allows your IP (or `0.0.0.0/0`), and the user/password in `MONGODB_URI` are correct and URL-safe. |
| **npm reports vulnerabilities** | Common and low-risk (localhost tools). Ignore. Do **not** run `npm audit fix --force`. |

---

*This manual is kept in sync with `JARVIS_MASTER_CONTEXT.md` (the technical memory). Whenever the
system changes, both files are updated. Build order and every integration are recorded there in full.*
