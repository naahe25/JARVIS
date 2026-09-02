// ── Real web research for JARVIS-NEWS (Directive 2.4.8 · F.2) ────────────────
// Firecrawl gives JARVIS genuine web search WITH full page content, rather than
// snippet-only results. JARVIS-NEWS uses it to (a) find high-impact events for the
// focused instrument and (b) read the actual article text so BREAKDOWN can explain
// *why* a level matters, not just that a headline exists.
//
//   key   https://www.firecrawl.dev/  (already in the .env CREDENTIALS block)
//   docs  https://docs.firecrawl.dev/
//
// DORMANT-SAFE + HONEST: with no FIRECRAWL_API_KEY every call returns
// { ok:false, reason } and JARVIS-NEWS simply reports it has no real research
// source - it never invents a headline. Same discipline as the F.5 real-data law.
import 'dotenv/config'

const KEY = (process.env.FIRECRAWL_API_KEY || '').trim()
const BASE = process.env.FIRECRAWL_URL || 'https://api.firecrawl.dev/v2'
const TIMEOUT_MS = Number(process.env.FIRECRAWL_TIMEOUT_MS || 45000)

/** Returns true when a Firecrawl API key is configured. */
export function researchEnabled() { return Boolean(KEY) }

const dormant = (what) => ({
  ok: false,
  reason: `Firecrawl key missing - set FIRECRAWL_API_KEY in the .env CREDENTIALS block to enable ` +
          `real ${what}. Refusing to fabricate news.`,
})

async function post(path, body) {
  // NOTE: no AbortController here. An abort signal fired while the body is still
  // streaming surfaces as an opaque "fetch failed", which is exactly the kind of
  // misleading error that wastes debugging time. Node's default socket timeout is
  // sufficient for this API, so we keep the failure messages truthful instead.
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    })
    const text = await res.text()
    if (!res.ok) return { ok: false, reason: `Firecrawl HTTP ${res.status}: ${text.slice(0, 160)}` }
    try { return { ok: true, data: JSON.parse(text) } }
    catch { return { ok: false, reason: 'Firecrawl: unparseable response' } }
  } catch (e) {
    return { ok: false, reason: `Firecrawl unreachable (${e.message}${e.cause?.code ? ' / ' + e.cause.code : ''})` }
  }
}

/**
 * Real web search. Returns { ok, query, count, results:[{title,url,snippet}] }.
 * `limit` is kept small by default - NEWS runs every 15 min and we are on a free tier.
 */
export async function search(query, { limit = 5 } = {}) {
  if (!KEY) return dormant('web search')
  const r = await post('/search', { query, limit })
  if (!r.ok) return r
  const items = r.data?.data?.web || r.data?.data || r.data?.results || []
  return {
    ok: true, query, count: items.length,
    results: items.slice(0, limit).map((x) => ({
      title: x.title || x.metadata?.title || '(untitled)',
      url: x.url || x.metadata?.sourceURL || '',
      snippet: (x.description || x.snippet || x.markdown || '').slice(0, 300),
    })),
  }
}

/** Scrape one URL to clean markdown - used when a headline needs the full story. */
export async function scrape(url) {
  if (!KEY) return dormant('page scraping')
  const r = await post('/scrape', { url, formats: ['markdown'] })
  if (!r.ok) return r
  const md = r.data?.data?.markdown || ''
  return { ok: true, url, chars: md.length, markdown: md.slice(0, 20000) }
}

/**
 * High-impact event scan for one instrument. This is what JARVIS-NEWS calls every
 * NEWS_PULL_MS: a targeted query plus a crude impact heuristic so the daemon can
 * decide whether to block signal confirmation (2.4.8 - no signals within 4h of a
 * high-impact event unless explicitly cleared).
 */
export async function marketEvents(symbol) {
  const q = `${symbol} forex high impact news central bank rate decision today`
  const r = await search(q, { limit: 6 })
  if (!r.ok) return r
  const HIGH = /rate decision|fomc|cpi|nfp|non-farm|payroll|inflation|central bank|ecb|boe|fed |gdp/i
  const flagged = r.results.filter((x) => HIGH.test(`${x.title} ${x.snippet}`))
  return { ok: true, symbol, count: r.count, highImpact: flagged.length, results: r.results, flagged }
}

// ── CLI check: node server/data/research.mjs [symbol] ───────────────────────
if (process.argv[1] && process.argv[1].endsWith('research.mjs')) {
  console.log(`[research] firecrawl key: ${KEY ? 'present' : 'MISSING'}`)
  if (!KEY) { console.log('[research] DORMANT - ' + dormant('research').reason) }
  else {
    const r = await marketEvents(process.argv[2] || 'XAUUSD')
    if (!r.ok) console.log('[research] ' + r.reason)
    else {
      console.log(`[research] ${r.count} results · ${r.highImpact} high-impact for ${r.symbol}`)
      r.results.slice(0, 3).forEach((x, i) => console.log(`  ${i + 1}. ${x.title.slice(0, 80)}`))
    }
  }
}
