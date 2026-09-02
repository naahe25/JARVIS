// ── J.A.R.V.I.S. Bus Bridge ─────────────────────────────────────────────────
// Bridges the NATS message bus (:4222) to the browser over WebSocket (:8787),
// and re-publishes browser commands back onto NATS. If NATS isn't running it
// falls back to polling the file-bridge that brain/run.py writes on the HDD, so
// the dashboard shows real brain state even before the broker is up.
//
//   node server/bus.mjs
//
// Subjects mirrored to the browser: jarvis.brain.state, jarvis.signal.*,
// jarvis.voice.*, jarvis.output, jarvis.cognitive.*, jarvis.pc.*, jarvis.news.*
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'

const WS_PORT = Number(process.env.BUS_WS_PORT || 8787)
const NATS_URL = process.env.NATS_URL || 'nats://localhost:4222'
const HDD = process.env.JARVIS_HDD || path.join(path.resolve(fileURLToPath(import.meta.url), '..', '..'), 'data', 'BrainState')
const BRIDGE_DIR = path.join(HDD, 'bus')

const clients = new Set()
let nc = null
let codec = null

// ── minimal RFC6455 server (no deps) ──
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const wsAccept = (k) => crypto.createHash('sha1').update(k + GUID).digest('base64')
function wsFrame(obj) {
  const b = Buffer.from(JSON.stringify(obj))
  const n = b.length
  let h
  if (n < 126) h = Buffer.from([0x81, n])
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(n, 2) }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2) }
  return Buffer.concat([h, b])
}
function wsDecode(buf) {
  // decode a single masked client text frame (commands are small)
  try {
    const len = buf[1] & 0x7f
    let off = 2, mask
    if (len === 126) { off = 4 } else if (len === 127) { off = 10 }
    mask = buf.slice(off, off + 4); off += 4
    const data = buf.slice(off)
    const out = Buffer.alloc(data.length)
    for (let i = 0; i < data.length; i++) out[i] = data[i] ^ mask[i % 4]
    return JSON.parse(out.toString())
  } catch { return null }
}

function broadcast(subject, payload) {
  const msg = wsFrame({ subject, payload, t: Date.now() })
  for (const s of clients) { try { s.write(msg) } catch { clients.delete(s) } }
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({
      ok: true, service: 'jarvis-bus', nats: !!nc, clients: clients.size,
      ports: { frontend: 3000, tvMcp: 3001, hermes: 3002, pc: 3003, chatterbox: 5002, whisper: 5003, nats: 4222, obsidian: 27124, ws: WS_PORT },
    }))
    return
  }
  res.writeHead(200, { 'content-type': 'text/plain' })
  res.end('J.A.R.V.I.S. bus bridge — WebSocket + /health')
})

server.on('upgrade', (req, socket) => {
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${wsAccept(req.headers['sec-websocket-key'])}\r\n\r\n`)
  clients.add(socket)
  socket.on('data', (buf) => {
    const cmd = wsDecode(buf)
    if (cmd?.subject) publish(cmd.subject, cmd.payload)   // browser → NATS
  })
  socket.on('close', () => clients.delete(socket))
  socket.on('error', () => clients.delete(socket))
})

async function publish(subject, payload) {
  if (nc && codec) nc.publish(subject, codec.encode(JSON.stringify(payload)))
  broadcast(subject, payload)   // echo locally too
}

const SUBS = ['jarvis.brain.state', 'jarvis.signal.confirmed', 'jarvis.signal.outcome',
  'jarvis.voice.say', 'jarvis.output', 'jarvis.cognitive.query', 'jarvis.pc.result',
  'jarvis.cognitive.answer', 'jarvis.brain.concept', 'jarvis.brain.reward',
  'jarvis.zero.task', 'jarvis.zero.result', 'jarvis.advisor.suggestion',
  'jarvis.news.calendar',
  'jarvis.evolve.proposal',
  'jarvis.pc.selfupdate.result',
  'jarvis.news.flag', 'jarvis.news.context', 'jarvis.risk.halt', 'jarvis.agent.status',
  'jarvis.gle.generation', 'jarvis.gle.elite',
  'jarvis.vibe.state', 'jarvis.vibe.behavior', 'jarvis.vibe.options', 'jarvis.settings.saved',
  'jarvis.market.report', 'jarvis.strategy.status', 'jarvis.tv.apply', 'jarvis.tv.symbol',
  'jarvis.market.quote', 'jarvis.market.live', 'jarvis.vault.size']

async function connectNats() {
  try {
    const { connect, StringCodec } = await import('nats')
    nc = await connect({ servers: NATS_URL })
    codec = StringCodec()
    console.log(`[bus] NATS connected · ${NATS_URL}`)
    for (const subject of SUBS) {
      const sub = nc.subscribe(subject)
      ;(async () => { for await (const m of sub) { try { broadcast(subject, JSON.parse(codec.decode(m.data))) } catch {} } })()
    }
  } catch (e) {
    console.log(`[bus] NATS not available (${e.message}); polling file-bridge ${BRIDGE_DIR}`)
    pollFileBridge()
  }
}

// fallback: brain/run.py writes jarvis_brain_state.json etc. when NATS is down
function pollFileBridge() {
  setInterval(() => {
    if (!fs.existsSync(BRIDGE_DIR)) return
    for (const f of fs.readdirSync(BRIDGE_DIR)) {
      if (!f.endsWith('.json')) continue
      try {
        const subject = f.replace('.json', '').replace(/_/g, '.')
        const payload = JSON.parse(fs.readFileSync(path.join(BRIDGE_DIR, f), 'utf8'))
        broadcast(subject, payload)
      } catch {}
    }
  }, 250)
}

server.listen(WS_PORT, () => {
  console.log(`[bus] ws+http on http://localhost:${WS_PORT}`)
  connectNats()
})
