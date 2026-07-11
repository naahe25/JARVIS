// ── Slack Multi-Agent Bridge (:3005) ─────────────────────────────────────────
// Directive 1.8 / 2.5: the ten Hermes profiles post their reasoning + outputs into
// dedicated Slack channels so the operator can watch every agent think — and reply
// directly. Mirrors the Vibe / TradingView MCP bridges.
//
//   • OUTBOUND: subscribes to jarvis.agent.status / jarvis.output /
//     jarvis.signal.confirmed / jarvis.risk.halt and posts each to the responsible
//     profile's channel (per-profile SLACK_CH_<PROFILE>, else SLACK_CHANNEL).
//   • INBOUND: polls SLACK_CMD_CHANNEL every SLACK_POLL_MS for new operator
//     messages and republishes them onto jarvis.core.command so the orchestrator
//     acts on them — the "reply directly" half of the directive.
//
// Rate-limit friendly: posts are buffered per channel and flushed at most once per
// SLACK_FLUSH_MS (Slack allows ~1 msg/sec/channel), coalescing bursts into one post.
//
// DORMANT-SAFE: with no SLACK_BOT_TOKEN every post is a no-op and inbound polling
// never starts — the system runs exactly as before.
import http from 'node:http'
import 'dotenv/config'
import { makeBus } from '../hermes/nats.mjs'
import { slackEnabled, channelFor, postMessage, channelHistory, authTest } from './client.mjs'

const PORT = Number(process.env.SLACK_BRIDGE_PORT || 3005)
const FLUSH_MS = Number(process.env.SLACK_FLUSH_MS || 1200)
const POLL_MS = Number(process.env.SLACK_POLL_MS || 0) // 0 = inbound disabled
const CMD_CH = (process.env.SLACK_CMD_CHANNEL || process.env.SLACK_CHANNEL || '').trim()
const bus = await makeBus()

const stateInfo = { enabled: slackEnabled(), team: null, botUser: null, posts: 0, inbound: 0 }
function out(text) { bus.publish('jarvis.output', { kind: 'agent', text: `SLACK · ${text}` }) }

// ── outbound: per-channel buffered queue (respects Slack rate limits) ──
const queues = new Map() // channel -> string[]
function enqueue(channel, line) {
  if (!channel || !line) return
  const q = queues.get(channel) || []
  q.push(line)
  queues.set(channel, q.slice(-25)) // cap buffer so a storm can't grow unbounded
}
async function flush() {
  if (!slackEnabled()) return
  for (const [channel, q] of queues) {
    if (!q.length) continue
    const chunk = q.splice(0, q.length).join('\n').slice(0, 3500)
    postMessage(channel, chunk).then((r) => { if (r.ok) stateInfo.posts++ }).catch(() => {})
  }
}
setInterval(() => { flush().catch(() => {}) }, Math.max(500, FLUSH_MS))

// Parse a "JARVIS-XXX · …" prefix out of a free-form output line → profile id.
function profileFromText(text) {
  const m = /\b(JARVIS-[A-Z]+)\b/.exec(String(text || ''))
  return m ? m[1] : null
}

// ── bus → Slack routing ──
bus.subscribe('jarvis.agent.status', (m) => {
  enqueue(channelFor(m.profile), `*${m.profile || 'AGENT'}* — ${m.text || ''}`)
})
bus.subscribe('jarvis.output', (m) => {
  if (!m || !m.text) return
  const prof = profileFromText(m.text)
  // agent lines → the profile's channel; brain events & unattributed → CORE channel
  const channel = prof ? channelFor(prof) : channelFor('core')
  enqueue(channel, m.kind === 'brain' ? `🧠 ${m.text}` : m.text)
})
bus.subscribe('jarvis.signal.confirmed', (s) => {
  const line = `:dart: *SIGNAL ${s.direction} ${s.symbol}*  entry ${s.entry} · TP ${s.tp} (+${s.tp_pct ?? '—'}%) · ` +
    `SL ${s.sl} (-${s.sl_pct ?? '—'}%) · RR ${s.rr} · acc ${s.accuracy}% · conf ${s.confidence}`
  enqueue(channelFor('tradereport'), line)
  enqueue(channelFor('core'), line)
})
bus.subscribe('jarvis.risk.halt', (m) => {
  enqueue(channelFor('core'), `:octagonal_sign: RISK HALT — ${m.reason || 'trading halted'}`)
})

// ── inbound: poll a command channel for operator replies → jarvis.core.command ──
let lastTs = String(Math.floor(Date.now() / 1000)) // only messages after boot
async function poll() {
  if (!slackEnabled() || !CMD_CH) return
  const res = await channelHistory(CMD_CH, lastTs)
  if (!res.ok || !Array.isArray(res.messages)) return
  // Slack returns newest-first; process oldest-first, skip the bot's own posts.
  const human = res.messages.filter((m) => !m.bot_id && !m.subtype && m.text).reverse()
  for (const m of human) {
    lastTs = m.ts
    stateInfo.inbound++
    bus.publish('jarvis.core.command', { text: m.text, source: 'slack' })
    out(`operator → "${String(m.text).slice(0, 80)}"`)
  }
}
if (POLL_MS > 0) setInterval(() => { poll().catch(() => {}) }, Math.max(3000, POLL_MS))

// ── HTTP: health + status ──
http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*')
  const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)) }
  if (req.url.startsWith('/health') || req.url === '/' || req.url.startsWith('/status')) {
    return json(200, {
      ok: true, service: 'slack-bridge', port: PORT,
      enabled: slackEnabled(), inboundPolling: slackEnabled() && POLL_MS > 0 && Boolean(CMD_CH),
      cmdChannel: CMD_CH || null, ...stateInfo,
    })
  }
  json(404, { ok: false, error: 'not found' })
}).listen(PORT, async () => {
  if (slackEnabled()) {
    const a = await authTest().catch(() => ({}))
    stateInfo.team = a.team || null; stateInfo.botUser = a.user || null
    console.log(`[slack] bridge on :${PORT} · ENABLED · team ${a.team || '?'} · bot ${a.user || '?'} · ` +
      `inbound ${POLL_MS > 0 && CMD_CH ? `poll ${POLL_MS}ms on ${CMD_CH}` : 'off'}`)
  } else {
    console.log(`[slack] bridge on :${PORT} · dormant (set SLACK_BOT_TOKEN=xoxb-… + SLACK_CHANNEL to enable)`)
  }
})
