// Multi-timeframe XAUUSD analysis via TradingView Desktop CDP (:9222).
// Walks MN/W/D/H4/H1/M15/M5, reads bars + indicators on each, computes
// trend / S/R / liquidity / FVG / OB / BOS / volume profile / structure.
import 'dotenv/config'
import fs from 'node:fs'
import CDP from 'chrome-remote-interface'

const HOST = 'localhost'
const PORT = 9222
const TFS = ['1M', '1W', '1D', '240', '60', '15', '5']
const TF_NAME = { '1M': 'MN', '1W': 'W', '1D': 'D', '240': 'H4', '60': 'H1', '15': 'M15', '5': 'M5' }
const BARS = { '1M': 220, '1W': 220, '1D': 300, '240': 300, '60': 400, '15': 500, '5': 600 }

const CHART_API = 'window.TradingViewApi._activeChartWidgetWV.value()'
const READ_BARS = `
(function () {
  try {
    var api = ${CHART_API};
    var sym = ''; var tf = '';
    try { sym = api.symbol(); } catch (e) {}
    if (!sym) { try { sym = api.symbolExt().symbol; } catch (e) {} }
    try { tf = api.resolution(); } catch (e) {}
    var bars = api._chartWidget.model().mainSeries().bars();
    var out = [];
    if (bars && typeof bars.lastIndex === 'function') {
      var last = bars.lastIndex(), first = bars.firstIndex();
      var start = Math.max(first, last - 600 + 1);
      for (var i = start; i <= last; i++) {
        var b = bars.valueAt(i);
        if (b) out.push([b[0], b[1], b[2], b[3], b[4], b[5] || 0]);
      }
    }
    var studies = [];
    try {
      var ss = api._chartWidget.model().studies();
      ss.forEach(function (s) { studies.push(s.name + '|' + (s.metaInfo && s.metaInfo.description || s.name)); });
    } catch (e) {}
    return JSON.stringify({ symbol: sym, tf: tf, bars: out, studies: studies });
  } catch (e) { return JSON.stringify({ error: String(e && e.message || e) }); }
})()`

function ema(values, period) {
  if (values.length < period) return null
  const k = 2 / (period + 1)
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period
  for (let i = period; i < values.length; i++) e = values[i] * k + e * (1 - k)
  return e
}
function rsi(closes, period) {
  if (closes.length < period + 1) return null
  let gain = 0, loss = 0
  for (let i = 1; i <= period; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) gain += d; else loss -= d }
  gain /= period; loss /= period
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1]
    gain = (gain * (period - 1) + Math.max(d, 0)) / period
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period
  }
  if (loss === 0) return 100
  const rs = gain / loss
  return 100 - 100 / (1 + rs)
}
function atr(bars, period = 14) {
  if (bars.length < period + 1) return null
  const trs = []
  for (let i = 1; i < bars.length; i++) {
    const h = bars[i][2], l = bars[i][3], pc = bars[i - 1][4]
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)))
  }
  // Wilder smoothing
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period
  for (let i = period; i < trs.length; i++) atr = (atr * (period - 1) + trs[i]) / period
  return atr
}
function findSwings(bars, lookback = 5) {
  const sh = [], sl = []
  for (let i = lookback; i < bars.length - lookback; i++) {
    let isH = true, isL = true
    for (let j = 1; j <= lookback; j++) {
      if (bars[i][2] < bars[i - j][2] || bars[i][2] < bars[i + j][2]) isH = false
      if (bars[i][3] > bars[i - j][3] || bars[i][3] > bars[i + j][3]) isL = false
    }
    if (isH) sh.push({ i, price: bars[i][2], t: bars[i][0] })
    if (isL) sl.push({ i, price: bars[i][3], t: bars[i][0] })
  }
  return { sh, sl }
}
function findFVG(bars) {
  // walk forward collecting recent FVGs (last 50 bars)
  const fvgs = []
  for (let i = bars.length - 1; i >= 2; i--) {
    const h2 = bars[i - 2][2], lo = bars[i][3], hi = bars[i][2]
    if (h2 < lo) { fvgs.push({ i, dir: 'bull', lo: h2, hi: lo, t: bars[i][0] }); if (fvgs.length >= 3) break; }
    else if (bars[i - 2][3] > hi) { fvgs.push({ i, dir: 'bear', lo: hi, hi: bars[i - 2][3], t: bars[i][0] }); if (fvgs.length >= 3) break; }
  }
  return fvgs
}
function findOB(bars, fvgs) {
  // OB = candle that originated the FVG (bars[i-2]), body range
  return fvgs.map((f) => {
    const c = bars[f.i - 2]
    return { ...f, obLo: Math.min(c[1], c[4]), obHi: Math.max(c[1], c[4]), t: c[0] }
  })
}
function detectBOS(bars, swings, lookback = 40) {
  // Break of Structure: most recent close decisively beyond a prior swing
  const closes = bars.map((b) => b[4])
  const last = closes[closes.length - 1]
  const recent = swings.sh.slice(-8).filter((s) => s.i < bars.length - lookback)
  const recentL = swings.sl.slice(-8).filter((s) => s.i < bars.length - lookback)
  const lastH = recent.length ? recent[recent.length - 1].price : null
  const lastL = recentL.length ? recentL[recentL.length - 1].price : null
  const bos = []
  if (lastH != null && last > lastH) bos.push({ kind: 'bullish', level: lastH, at: bars[bars.length - 1][0] })
  if (lastL != null && last < lastL) bos.push({ kind: 'bearish', level: lastL, at: bars[bars.length - 1][0] })
  return { bos, lastH, lastL }
}
function volumeProfile(bars, priceStep, topN = 5) {
  // bucket volume by price level for last 100 bars
  const recent = bars.slice(-100)
  let lo = Infinity, hi = -Infinity
  recent.forEach((b) => { if (b[3] < lo) lo = b[3]; if (b[2] > hi) hi = b[2] })
  const buckets = new Map()
  recent.forEach((b) => {
    const loK = Math.floor(b[3] / priceStep) * priceStep
    const hiK = Math.floor(b[2] / priceStep) * priceStep
    const v = b[5] || 0
    for (let p = loK; p <= hiK; p += priceStep) buckets.set(p, (buckets.get(p) || 0) + v / (((hiK - loK) / priceStep) + 1))
  })
  const arr = [...buckets.entries()].sort((a, b) => b[1] - a[1])
  return { highVolNodes: arr.slice(0, topN).map(([p]) => p), lowVolNodes: arr.slice(-topN).map(([p]) => p) }
}
function srZones(bars, lookback = 200) {
  // S/R clusters via swing pivots
  const swings = findSwings(bars, 7)
  const prices = [...swings.sh.map((s) => s.price), ...swings.sl.map((s) => s.price)].slice(-lookback)
  prices.sort((a, b) => a - b)
  const clusters = []
  let cur = [prices[0]]
  for (let i = 1; i < prices.length; i++) {
    if (Math.abs(prices[i] - cur[cur.length - 1]) / cur[0] < 0.003) cur.push(prices[i])
    else { if (cur.length >= 2) clusters.push(cur.reduce((a, b) => a + b, 0) / cur.length); cur = [prices[i]] }
  }
  if (cur.length >= 2) clusters.push(cur.reduce((a, b) => a + b, 0) / cur.length)
  return clusters.slice(-10)
}

async function setTF(client, tf) {
  await client.Runtime.evaluate({
    expression: `${CHART_API}.setResolution('${tf}', function () {})`,
    returnByValue: true,
  })
  // wait for bars to repaint
  await new Promise((r) => setTimeout(r, 1500))
}

async function readOnce(client) {
  const r = await client.Runtime.evaluate({ expression: READ_BARS, returnByValue: true })
  return JSON.parse(r.result.value || '{}')
}

async function analyseTF(payload) {
  const bars = payload.bars
  if (!bars || bars.length < 60) return { error: 'insufficient bars', got: bars?.length }
  const closes = bars.map((b) => b[4])
  const highs = bars.map((b) => b[2])
  const lows = bars.map((b) => b[3])
  const last = closes[closes.length - 1]
  const e20 = ema(closes, 20), e50 = ema(closes, 50), e200 = ema(closes, Math.min(200, closes.length - 5))
  const r14 = rsi(closes, 14)
  const a = atr(bars, 14)
  // trend: EMA stack + higher-high/higher-low
  let trend = 'NEUTRAL'
  if (e20 != null && e50 != null && e200 != null) {
    if (last > e20 && e20 > e50 && e50 > e200) trend = 'BULLISH'
    else if (last < e20 && e20 < e50 && e50 < e200) trend = 'BEARISH'
    else if (last > e20 && e20 > e50) trend = 'BULLISH (weak)'
    else if (last < e20 && e20 < e50) trend = 'BEARISH (weak)'
  }
  const swings = findSwings(bars, 5)
  const recentSw = swings.sh.slice(-6)
  const recentSl = swings.sl.slice(-6)
  const hh = recentSw.length >= 2 && recentSw[recentSw.length - 1].price > recentSw[recentSw.length - 2].price
  const hl = recentSl.length >= 2 && recentSl[recentSl.length - 1].price > recentSl[recentSl.length - 2].price
  const lh = recentSw.length >= 2 && recentSw[recentSw.length - 1].price < recentSw[recentSw.length - 2].price
  const ll = recentSl.length >= 2 && recentSl[recentSl.length - 1].price < recentSl[recentSl.length - 2].price
  const last5High = highs.slice(-20).reduce((m, v) => Math.max(m, v), -Infinity)
  const last5Low = lows.slice(-20).reduce((m, v) => Math.min(m, v), Infinity)
  const fvgs = findFVG(bars)
  const obs = findOB(bars, fvgs)
  const { bos, lastH, lastL } = detectBOS(bars, swings)
  const sr = srZones(bars)
  const step = Math.max(0.5, a ? a / 4 : (Math.max(...highs) - Math.min(...lows)) / 50)
  const vp = volumeProfile(bars, step)
  const dp = (n) => (n == null ? null : Number(n.toFixed(2)))
  return {
    bars: bars.length,
    lastPrice: dp(last),
    trend, e20: dp(e20), e50: dp(e50), e200: dp(e200), rsi: r14 == null ? null : Number(r14.toFixed(1)),
    atr: dp(a),
    structure: { hh, hl, lh, ll, lastHigherHigh: dp(lastH), lastLowerLow: dp(lastL) },
    recentSwingsHigh: recentSw.map((s) => dp(s.price)),
    recentSwingsLow: recentSl.map((s) => dp(s.price)),
    range20: { high: dp(last5High), low: dp(last5Low) },
    fvgs: fvgs.map((f) => ({ dir: f.dir, lo: dp(f.lo), hi: dp(f.hi) })),
    orderBlocks: obs.map((o) => ({ dir: o.dir, lo: dp(o.obLo), hi: dp(o.obHi) })),
    bos,
    srZones: sr.map(dp),
    volumeNodes: { highVol: vp.highVolNodes.map(dp), lowVol: vp.lowVolNodes.map(dp) },
    lastBar: { t: bars[bars.length - 1][0], o: dp(bars[bars.length - 1][1]), h: dp(bars[bars.length - 1][2]), l: dp(bars[bars.length - 1][3]), c: dp(bars[bars.length - 1][4]) },
  }
}

async function main() {
  const targets = await CDP.List({ host: HOST, port: PORT })
  const tgt = targets.find((t) => t.type === 'page' && /tradingview\.com\/chart/i.test(t.url))
  if (!tgt) throw new Error('no chart target')
  console.log('target:', tgt.url)
  const client = await CDP({ host: HOST, port: PORT, target: tgt.id })
  const { Runtime } = client
  await Runtime.enable()
  const out = { tf: {}, current: null, studies: [], startedAt: new Date().toISOString() }
  const first = await readOnce(client)
  out.current = { symbol: first.symbol, tf: first.tf }
  out.studies = (first.studies || []).slice(0, 30)
  // total bars differs per TF — we use a big cap
  for (const tf of TFS) {
    process.stdout.write(`tf=${TF_NAME[tf]} (${tf}) ... `)
    await setTF(client, tf)
    const payload = await readOnce(client)
    out.tf[tf] = { name: TF_NAME[tf], barsRead: payload.bars?.length || 0, analysis: await analyseTF(payload) }
    console.log(`bars=${out.tf[tf].barsRead} trend=${out.tf[tf].analysis.trend} last=${out.tf[tf].analysis.lastPrice}`)
  }
  out.finishedAt = new Date().toISOString()
  fs.writeFileSync('C:/Users/NAAHE/Desktop/JARVIS/data/mtf_xauusd.json', JSON.stringify(out, null, 2))
  console.log('written data/mtf_xauusd.json')
  try { await client.close() } catch {}
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })