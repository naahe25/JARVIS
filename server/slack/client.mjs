// ── Slack Web API client (dependency-free) ───────────────────────────────────
// The single seam through which J.A.R.V.I.S. talks to Slack. Uses Node's global
// fetch (Node 18+/24) against the Slack Web API — no `@slack/*` dependency.
//
// DORMANT-SAFE: until the operator sets SLACK_BOT_TOKEN (an `xoxb-…` bot token),
// `slackEnabled()` is false and every call returns { ok:false, stub:true } — the
// rest of J.A.R.V.I.S. runs exactly as before.
//
// Required Slack scopes (Bot Token): chat:write (post), channels:history +
// groups:history (poll operator replies). Invite the bot into each channel.
import 'dotenv/config'

const TOKEN = (process.env.SLACK_BOT_TOKEN || '').trim()

/** True once the operator has configured a Slack bot token. */
export function slackEnabled() {
  return TOKEN.startsWith('xoxb-')
}

/** Normalise a profile id ('JARVIS-MARKET' | 'market') → env key suffix ('MARKET'). */
function normId(id) {
  return String(id || 'core').replace(/^jarvis-/i, '').toUpperCase().replace(/[^A-Z0-9]/g, '_')
}

/**
 * Resolve the Slack channel for a profile. Per-profile override
 * `SLACK_CH_<PROFILE>` (e.g. SLACK_CH_MARKET), else the shared SLACK_CHANNEL.
 * Returns '' when nothing is configured (caller skips the post).
 */
export function channelFor(id) {
  return (process.env[`SLACK_CH_${normId(id)}`] || process.env.SLACK_CHANNEL || '').trim()
}

async function api(method, path, params) {
  if (!slackEnabled()) return { ok: false, stub: true, error: 'SLACK_BOT_TOKEN unset' }
  try {
    const url = `https://slack.com/api/${path}`
    const opts = { method, headers: { authorization: `Bearer ${TOKEN}` } }
    if (method === 'POST') {
      opts.headers['content-type'] = 'application/json; charset=utf-8'
      opts.body = JSON.stringify(params || {})
    }
    const res = await fetch(method === 'GET' ? `${url}?${new URLSearchParams(params)}` : url, opts)
    const j = await res.json().catch(() => ({ ok: false, error: 'bad json' }))
    return j
  } catch (e) {
    return { ok: false, error: String(e.message) }
  }
}

/** Post a message to a channel (id or name). Returns Slack's response. */
export function postMessage(channel, text) {
  if (!channel) return Promise.resolve({ ok: false, error: 'no channel' })
  return api('POST', 'chat.postMessage', { channel, text, unfurl_links: false, unfurl_media: false })
}

/** Read recent messages from a channel since `oldest` (Slack ts). For inbound polling. */
export function channelHistory(channel, oldest) {
  if (!channel) return Promise.resolve({ ok: false, error: 'no channel' })
  return api('GET', 'conversations.history', { channel, oldest: String(oldest || 0), limit: '20' })
}

/** Verify the token (auth.test) — used at bridge boot for a clear status line. */
export function authTest() {
  return api('POST', 'auth.test', {})
}
