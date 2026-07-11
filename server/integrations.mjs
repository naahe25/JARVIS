// ── Detected local integrations ─────────────────────────────────────────────
// Auto-detected on MD Naahe Uddin Laskar's machine (2026-07). Override any of
// these in .env. These are the REAL installed tools J.A.R.V.I.S. drives.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import 'dotenv/config'

const HOME = os.homedir()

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

  hddPath: process.env.JARVIS_HDD || 'D:/BrainState',
}

export function reportIntegrations() {
  const ok = (p) => (fs.existsSync(p) ? '●' : '○')
  console.log('[integrations] detected:')
  console.log(`  ${ok(INTEG.hermesBin)} hermes   ${INTEG.hermesBin}  (sole reasoning backend)`)
  console.log(`  · model    ${INTEG.hermesModel || '(hermes default)'}`)
  console.log(`  · tv app   ${INTEG.tradingViewAppId}`)
  console.log(`  · obsidian ${INTEG.obsidianUrl}`)
  console.log(`  ${ok(INTEG.vibeBin)} vibe     ${INTEG.vibeBin}  (research/backtest engine · MCP)`)
  console.log(`  ${INTEG.slackToken.startsWith('xoxb-') ? '●' : '○'} slack    ${INTEG.slackChannel || '(set SLACK_CHANNEL)'}  (10 profiles → dedicated channels)`)
}
