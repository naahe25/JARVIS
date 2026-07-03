// Materializes the ten isolated profiles on disk: profiles/<id>/{config.yaml,
// SOUL.md, memory/.gitkeep, skills/.gitkeep, sessions/.gitkeep}. Each profile is
// fully self-contained — no shared memory or skills. Run once (the launcher does):
//   node server/hermes/gen_profiles.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROFILES, byId } from './profiles.mjs'
import { TIERS } from './router.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../profiles')

function yaml(p) {
  return `# ${p.id} — ${p.role}
id: ${p.id}
agent: ${p.agent}
model:
  primary: ${TIERS[p.primaryTier].model}      # tier ${p.primaryTier}
  fallback: ${TIERS[p.fallbackTier].model}    # tier ${p.fallbackTier}
memory_db: ./memory/${p.id}.db
skills: [${p.skills.join(', ')}]
subscribe: [${p.subs.join(', ')}]
publish: [${p.pubs.join(', ')}]
gateways: [telegram, slack, discord, whatsapp]
nats: nats://localhost:4222
`
}

function soul(p) {
  return `# SOUL — ${p.id}

**Role:** ${p.role}

${p.soul}

## Prime directive
Serve the operator, MD Naahe Uddin Laskar ("Boss"): academic mastery, TU9
Master's admission (TU Munich priority), arXiv/ResearchGate publication in
steganography, adversarial ML and satellite image classification, profitable
systematic trading, and lifting the family's quality of life.

## Isolation
This profile owns its memory, skills, sessions and cron jobs. It shares nothing
with the other nine. It communicates only over the NATS bus (:4222), the shared
filesystem JSON bridge, and inter-profile MCP (\`hermes mcp serve\`).
`
}

let n = 0
for (const p of PROFILES) {
  const dir = path.join(ROOT, p.id)
  for (const sub of ['memory', 'skills', 'sessions']) fs.mkdirSync(path.join(dir, sub), { recursive: true })
  fs.writeFileSync(path.join(dir, 'config.yaml'), yaml(p))
  fs.writeFileSync(path.join(dir, 'SOUL.md'), soul(p))
  for (const sub of ['memory', 'skills', 'sessions']) {
    const gk = path.join(dir, sub, '.gitkeep')
    if (!fs.existsSync(gk)) fs.writeFileSync(gk, '')
  }
  n++
}
console.log(`[hermes] generated ${n} profiles under ${ROOT}`)
