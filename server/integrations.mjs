// ── Detected local integrations ─────────────────────────────────────────────
// Auto-detected on MD Naahe Uddin Laskar's machine (2026-07). Override any of
// these in .env. These are the REAL installed tools J.A.R.V.I.S. drives.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'

const HOME = os.homedir()
// Project root, resolved from THIS file (server/integrations.mjs → ../..). Lets
// the whole system be self-contained + portable: move/copy the folder to any PC
// or username and the in-folder data/ + Vault/ paths still resolve with zero
// setup, honouring the "one folder, no reconfiguration" continuity goal.
const ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..')

function firstExisting(...cands) {
  for (const c of cands) { try { if (c && fs.existsSync(c)) return c } catch {} }
  return cands[cands.length - 1]
}

export const INTEG = {
  // Hermes Agent v0.18.0 — the SOLE reasoning backend (real CLI)
  hermesBin: process.env.HERMES_BIN || firstExisting(
    path.join(HOME, 'AppData/Local/hermes/hermes-agent/venv/Scripts/hermes.exe'),
    path.join(HOME, 'AppData/Local/hermes/hermes-agent/venv/Scripts/hermes'),
    'hermes',
  ),
  // Which Hermes model answers (blank = Hermes' own configured default).
  hermesModel: process.env.HERMES_MODEL || '',

  // TradingView Desktop — UWP Store app (no HTTP API; driven via computer-use)
  tradingViewPackage: process.env.TV_PACKAGE || 'TradingView.Desktop_n534cwy3pjxzj',
  // full AUMID for `explorer shell:AppsFolder\<AUMID>` launch
  tradingViewAppId: process.env.TV_APPID || 'TradingView.Desktop_n534cwy3pjxzj!TradingView.Desktop',

  // Obsidian Local REST API
  obsidianUrl: process.env.OBSIDIAN_URL || 'http://127.0.0.1:27124',
  obsidianKey: process.env.OBSIDIAN_API_KEY || '',
  // Vault lives in OneDrive so logging into OneDrive on any PC restores the full
  // JARVIS knowledge graph automatically (Directive 2.7 cloud-continuity rule).
  // Filesystem writers (setup script, the 1.7 PC scan, size checks) use this path;
  // the running daemon still talks to the vault over the REST API above.
  // Default: the in-folder Vault/ (self-contained). Override with OBSIDIAN_VAULT_PATH.
  // Falls back to the legacy external locations if the in-folder one isn't present.
  vaultPath: process.env.OBSIDIAN_VAULT_PATH || firstExisting(
    path.join(ROOT, 'Vault'),
    path.join(process.env.OneDrive || path.join(HOME, 'OneDrive'), 'JARVIS-Vault'),
    path.join(HOME, 'Documents', 'JARVIS-Vault'),
  ),
  // Binary assets (screenshots, PDFs, chart images) — kept text-only out of the
  // vault notes (Directive 2.7). Defaults to in-folder data/Assets so everything
  // stays in one place; override with JARVIS_ASSETS to move binaries off OneDrive
  // if the 5GB quota is ever a concern.
  assetsPath: process.env.JARVIS_ASSETS || path.join(ROOT, 'data', 'Assets'),

  // Vibe-Trading engine (github.com/HKUDS/Vibe-Trading · pip install vibe-trading-ai)
  // Installed as an MCP server; the CLI is `vibe-trading`. Blank until installed.
  vibeBin: process.env.VIBE_BIN || firstExisting(
    path.join(HOME, 'AppData/Local/Programs/Python/Python313/Scripts/vibe-trading.exe'),
    path.join(HOME, 'AppData/Local/Programs/Python/Python312/Scripts/vibe-trading.exe'),
    path.join(HOME, 'AppData/Roaming/Python/Python313/Scripts/vibe-trading.exe'),
    'vibe-trading',
  ),

  // Slack — the ten profiles post reasoning into dedicated channels (Directive 1.8).
  // Dormant until SLACK_BOT_TOKEN (xoxb-…) is set; no @slack/* dependency.
  slackToken: (process.env.SLACK_BOT_TOKEN || '').trim(),
  slackChannel: (process.env.SLACK_CHANNEL || '').trim(),

  hddPath: process.env.JARVIS_HDD || path.join(ROOT, 'data', 'BrainState'),
}

export function reportIntegrations() {
  const ok = (p) => (fs.existsSync(p) ? '●' : '○')
  console.log('[integrations] detected:')
  console.log(`  ${ok(INTEG.hermesBin)} hermes   ${INTEG.hermesBin}  (sole reasoning backend)`)
  console.log(`  · model    ${INTEG.hermesModel || '(hermes default)'}`)
  console.log(`  · tv app   ${INTEG.tradingViewAppId}`)
  console.log(`  ${ok(INTEG.vaultPath)} obsidian ${INTEG.obsidianUrl}  · vault ${INTEG.vaultPath}`)
  console.log(`  ${ok(INTEG.assetsPath)} assets   ${INTEG.assetsPath}  (binaries — outside OneDrive)`)
  console.log(`  ${ok(INTEG.vibeBin)} vibe     ${INTEG.vibeBin}  (research/backtest engine · MCP)`)
  console.log(`  ${INTEG.slackToken.startsWith('xoxb-') ? '●' : '○'} slack    ${INTEG.slackChannel || '(set SLACK_CHANNEL)'}  (10 profiles → dedicated channels)`)
}
