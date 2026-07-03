// Thin NATS wrapper with an in-process fallback so the orchestrator works even
// before nats-server is installed. Same publish/subscribe surface either way.
import 'dotenv/config'

const NATS_URL = process.env.NATS_URL || 'nats://localhost:4222'

export async function makeBus() {
  try {
    const { connect, StringCodec } = await import('nats')
    const nc = await connect({ servers: NATS_URL })
    const sc = StringCodec()
    console.log(`[hermes] NATS connected · ${NATS_URL}`)
    return {
      live: true,
      publish: (subj, obj) => nc.publish(subj, sc.encode(JSON.stringify(obj))),
      subscribe: (subj, cb) => {
        const sub = nc.subscribe(subj)
        ;(async () => { for await (const m of sub) { try { cb(JSON.parse(sc.decode(m.data))) } catch {} } })()
      },
      close: () => nc.drain(),
    }
  } catch (e) {
    console.log(`[hermes] NATS not available (${e.message}); using in-process bus`)
    const handlers = new Map()
    return {
      live: false,
      publish: (subj, obj) => { for (const [pat, cbs] of handlers) if (match(pat, subj)) cbs.forEach((cb) => cb(obj)) },
      subscribe: (subj, cb) => { if (!handlers.has(subj)) handlers.set(subj, []); handlers.get(subj).push(cb) },
      close: () => {},
    }
  }
}

function match(pattern, subject) {
  if (pattern === subject || pattern === '>') return true
  const p = pattern.split('.'), s = subject.split('.')
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '>') return true
    if (p[i] === '*') continue
    if (p[i] !== s[i]) return false
  }
  return p.length === s.length
}
