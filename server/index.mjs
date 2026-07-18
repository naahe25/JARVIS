// ── J.A.R.V.I.S. bus bridge (scaffold) ──────────────────────────────────────
// A dependency-free WebSocket + HTTP broadcaster that mirrors the real NATS
// subjects the frontend expects. Today it emits synthetic events so you can
// point the UI at a live socket instead of the in-browser engine; swap the
// `synthesize()` body for real subscriptions to your NATS bus (:4222), MongoDB
// Atlas change streams, and the Python brain checkpoint stream.
//
//   node server/index.mjs        →  ws://localhost:8787   +  http://localhost:8787/health
//
// To make the frontend consume this instead of the local sim, connect a
// WebSocket in src/sim/engine.ts and call the same store setters on message.

import http from 'node:http'
import crypto from 'node:crypto'

const PORT = 8787
const clients = new Set()

// ── minimal RFC6455 WebSocket (no external deps) ──
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
function accept(key) {
  return crypto.createHash('sha1').update(key + GUID).digest('base64')
}
function frame(data) {
  const json = Buffer.from(JSON.stringify(data))
  const len = json.length
  let header
  if (len < 126) header = Buffer.from([0x81, len])
  else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(len, 2) }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2) }
  return Buffer.concat([header, json])
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, service: 'jarvis-bus', clients: clients.size, ports: {
      frontend: 3000, tradingviewMcp: 3001, hermesDaemon: 3002, pcControl: 3003,
      chatterbox: 5002, whisper: 5003, nats: 4222, obsidian: 27124,
    } }))
    return
  }
  res.writeHead(200, { 'content-type': 'text/plain' })
  res.end('J.A.R.V.I.S. bus bridge — connect via WebSocket. GET /health for status.')
})

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key']
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept(key)}\r\n\r\n`
  )
  clients.add(socket)
  socket.on('close', () => clients.delete(socket))
  socket.on('error', () => clients.delete(socket))
})

function broadcast(subject, payload) {
  const msg = frame({ subject, payload, t: Date.now() })
  for (const s of clients) { try { s.write(msg) } catch {} }
}

// ── replace this with real NATS / MongoDB Atlas / brain subscriptions ──
function synthesize() {
  broadcast('jarvis.brain.step', { step: Math.floor(Math.random() * 3_000_000) })
  if (Math.random() < 0.1) {
    broadcast('jarvis.signal.confirmed', {
      symbol: 'XAUUSD', direction: Math.random() > 0.5 ? 'BUY' : 'SELL',
      confidence: 80 + Math.floor(Math.random() * 18),
    })
  }
}

server.listen(PORT, () => {
  console.log(`[jarvis-bus] ws+http on http://localhost:${PORT}  (mirrors NATS subjects)`)
  console.log('[jarvis-bus] GET /health for subsystem port map')
  setInterval(synthesize, 1000)
})
