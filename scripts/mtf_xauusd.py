"""
JARVIS-MARKET multi-timeframe analyzer for XAUUSD.
Drives TradingView MCP, computes structure, draws levels, writes Obsidian note,
emits JARVIS-STRATEGY report.
"""
import json, os, sys, time
sys.path.insert(0, r"C:\Users\NAAHE\Desktop\JARVIS\scripts")
from tv_mcp_client import TVMCP

SYMBOL = "OANDA:XAUUSD"
TFS = ["1M", "1W", "1D", "240", "60", "15", "5"]   # MN, W, D, H4, H1, M15, M5
TF_LABEL = {"1M":"MN","1W":"W","1D":"D","240":"H4","60":"H1","15":"M15","5":"M5"}

OUT_MD   = r"C:\Users\NAAHE\OneDrive\JARVIS-Vault\JARVIS\MarketAnalysis.md"
OUT_JSON = r"C:\Users\NAAHE\Desktop\JARVIS\data\xauusd_mtf_latest.json"
STRAT_JSON = r"C:\Users\NAAHE\Desktop\JARVIS\data\jarvis_strategy_inbox.json"

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

# ---------- helpers ----------------------------------------------------------

def swing_pivots(closes, highs, lows, left=2, right=2):
    """Return (swing_highs_idx, swing_lows_idx) using fractal pivots."""
    sh, sl = [], []
    n = len(closes)
    for i in range(left, n - right):
        if highs[i] == max(highs[i-left:i+right+1]):
            sh.append(i)
        if lows[i] == min(lows[i-left:i+right+1]):
            sl.append(i)
    return sh, sl

def fvg(opens, highs, lows, closes):
    """Detect fair value gaps (3-candle imbalance)."""
    bull, bear = [], []
    for i in range(1, len(closes)-1):
        # bullish FVG: low[i+1] > high[i-1]
        if lows[i+1] > highs[i-1]:
            bull.append({"i": i+1, "low": highs[i-1], "high": lows[i+1]})
        # bearish FVG: high[i+1] < low[i-1]
        if highs[i+1] < lows[i-1]:
            bear.append({"i": i+1, "high": lows[i-1], "low": highs[i+1]})
    return bull, bear

def order_blocks(opens, highs, lows, closes, sh, sl):
    """Last bullish OB = last down-close before a swing-high; bearish OB inverse."""
    bulls, bears = [], []
    for hi in sh:
        for j in range(hi-1, max(0, hi-6), -1):
            if closes[j] < opens[j]:
                bulls.append({"i": j, "high": highs[j], "low": lows[j]})
                break
    for lo in sl:
        for j in range(lo-1, max(0, lo-6), -1):
            if closes[j] > opens[j]:
                bears.append({"i": j, "high": highs[j], "low": lows[j]})
                break
    return bulls, bears

def bos(closes, highs, lows, sh, sl):
    """Break-of-structure: close beyond prior swing."""
    bos_up, bos_dn = [], []
    if len(sh) >= 2:
        prev = sh[-2]; last = sh[-1]
        if highs[last] > highs[prev] and closes[last] > highs[prev]:
            bos_up.append({"at": last, "level": highs[prev]})
    if len(sl) >= 2:
        prev = sl[-2]; last = sl[-1]
        if lows[last] < lows[prev] and closes[last] < lows[prev]:
            bos_dn.append({"at": last, "level": lows[prev]})
    return bos_up, bos_dn

def liquidity_pools(highs, lows, sh, sl):
    """Equal highs/lows and stop-runs above/below recent pivots."""
    pools = []
    for i in range(len(sh)-1):
        if abs(highs[sh[i]] - highs[sh[i+1]]) / highs[sh[i]] < 0.0015:
            pools.append({"type":"EQH","price":round((highs[sh[i]]+highs[sh[i+1]])/2,2)})
    for i in range(len(sl)-1):
        if abs(lows[sl[i]] - lows[sl[i+1]]) / lows[sl[i]] < 0.0015:
            pools.append({"type":"EQL","price":round((lows[sl[i]]+lows[sl[i+1]])/2,2)})
    if sh:
        recent_hi_idx = sh[-3:] if len(sh) >= 3 else sh
        pools.append({"type":"BSL","price":round(max(highs[i] for i in recent_hi_idx),2)})
    if sl:
        recent_lo_idx = sl[-3:] if len(sl) >= 3 else sl
        pools.append({"type":"SSL","price":round(min(lows[i] for i in recent_lo_idx),2)})
    return pools

def volume_nodes(opens, highs, lows, closes, vols, bins=24):
    """High-volume node (HVN) and low-volume node (LVN) approximation."""
    if not vols or sum(vols) == 0:
        return None, None
    pmin, pmax = min(lows), max(highs)
    rng = pmax - pmin
    if rng <= 0: return None, None
    hvn = [0.0]*bins; lvn = [0.0]*bins
    step = rng / bins
    for o,h,l,c,v in zip(opens,highs,lows,closes,vols):
        idx = int(((h+l)/2 - pmin)/step)
        idx = max(0, min(bins-1, idx))
        hvn[idx] += v
    # build LVN as inverse density (low volume bins)
    lo, hi = min(hvn), max(hvn)
    if hi == lo: return None, None
    lvn = [hi - x for x in hvn]
    hvn_idx = hvn.index(max(hvn))
    lvn_idx = lvn.index(max(lvn))
    return (
        round(pmin + hvn_idx*step + step/2, 2),
        round(pmin + lvn_idx*step + step/2, 2),
    )

def analyze_bars(ohlcv):
    """Given list of bars {t,o,h,l,c,v}, return structure dict."""
    opens  = [b["open"]  for b in ohlcv]
    highs  = [b["high"]  for b in ohlcv]
    lows   = [b["low"]   for b in ohlcv]
    closes = [b["close"] for b in ohlcv]
    vols   = [b.get("volume",0) or 0 for b in ohlcv]
    sh, sl = swing_pivots(closes, highs, lows)
    bull_fvg, bear_fvg = fvg(opens, highs, lows, closes)
    bull_ob,  bear_ob  = order_blocks(opens, highs, lows, closes, sh, sl)
    bos_up,   bos_dn   = bos(closes, highs, lows, sh, sl)
    pools              = liquidity_pools(highs, lows, sh, sl)
    hvn, lvn           = volume_nodes(opens, highs, lows, closes, vols)

    # Trend: simple higher-high/higher-low vs lower-high/lower-low on last 20 bars
    last = min(40, len(closes))
    rec_h = highs[-last:]; rec_l = lows[-last:]
    hh = sum(1 for i in range(5,len(rec_h)) if rec_h[i] > max(rec_h[:i]))
    ll = sum(1 for i in range(5,len(rec_l)) if rec_l[i] < min(rec_l[:i]))
    if hh >= ll + 2: trend = "BULL"
    elif ll >= hh + 2: trend = "BEAR"
    else: trend = "RANGE"

    # S/R zones from swing pivots
    sr = []
    for i in sh[-5:]:
        sr.append({"type":"R","price":round(highs[i],2),"bar":i})
    for i in sl[-5:]:
        sr.append({"type":"S","price":round(lows[i],2),"bar":i})

    return {
        "trend": trend,
        "last_price": round(closes[-1],2),
        "range": {"high": round(max(highs[-60:]),2), "low": round(min(lows[-60:]),2)},
        "sr_zones": sr,
        "fvg_bull":  bull_fvg[-3:],
        "fvg_bear":  bear_fvg[-3:],
        "ob_bull":   bull_ob[-2:],
        "ob_bear":   bear_ob[-2:],
        "bos_up":    bos_up,
        "bos_dn":    bos_dn,
        "liquidity": pools,
        "hvn": hvn, "lvn": lvn,
    }

# ---------- run --------------------------------------------------------------

tv = TVMCP()

# set symbol once
tv.call("chart_set_symbol", {"symbol": SYMBOL}, timeout=30)
time.sleep(1)

results = {}
ohlcv_store = {}

for tf in TFS:
    print(f"--- {tf} ---", flush=True)
    tv.call("chart_set_timeframe", {"timeframe": tf}, timeout=20)
    time.sleep(1.2)
    # pull summary + last bars
    summ = tv.call("data_get_ohlcv", {"summary": True, "count": 200}, timeout=30)
    bars = tv.call("data_get_ohlcv", {"summary": False, "count": 200}, timeout=30)
    # bars payload is list of {time,open,high,low,close,volume}; normalize
    raw_bars = bars if isinstance(bars, list) else bars.get("bars", bars)
    norm = []
    for b in raw_bars:
        norm.append({
            "t": b.get("time") or b.get("t"),
            "open":  float(b["open"]  or b["o"]),
            "high":  float(b["high"]  or b["h"]),
            "low":   float(b["low"]   or b["l"]),
            "close": float(b["close"] or b["c"]),
            "volume": float(b.get("volume",0) or b.get("v",0) or 0),
        })
    ohlcv_store[tf] = norm
    results[tf] = analyze_bars(norm)
    results[tf]["summary"] = summ
    print(json.dumps(results[tf], indent=2)[:600])

# draw levels on current chart (last TF = M5)
draw_tf = "5"
tv.call("chart_set_timeframe", {"timeframe": draw_tf}, timeout=20)
tv.call("draw_clear", {}, timeout=20)

m5 = results[draw_tf]
drawings = []
# support lines
for s in m5["sr_zones"]:
    if s["type"]=="S":
        drawings.append({"shape":"horizontal_line","price":s["price"],"color":"#22c55e","text":f"S {s['price']}"})
    else:
        drawings.append({"shape":"horizontal_line","price":s["price"],"color":"#ef4444","text":f"R {s['price']}"})
# liquidity pools
for p in m5["liquidity"]:
    drawings.append({"shape":"horizontal_line","price":p["price"],"color":"#a855f7","text":f"{p['type']} {p['price']}"})
# BOS markers
for b in m5["bos_up"]:
    drawings.append({"shape":"horizontal_line","price":b["level"],"color":"#3b82f6","text":f"BOS↑ {b['level']}"})
for b in m5["bos_dn"]:
    drawings.append({"shape":"horizontal_line","price":b["level"],"color":"#f59e0b","text":f"BOS↓ {b['level']}"})

for d in drawings:
    try:
        tv.call("draw_shape", d, timeout=15)
    except Exception as e:
        print("draw err:", e)

# ---------- write outputs ----------------------------------------------------

with open(OUT_JSON, "w") as f:
    json.dump({"symbol":SYMBOL,"tf":results,"ohlcv_counts":{k:len(v) for k,v in ohlcv_store.items()}}, f, indent=2, default=str)

# build Obsidian markdown
now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
md = [f"# JARVIS/MarketAnalysis — XAUUSD MTF",
      f"> Generated {now} by JARVIS-MARKET · symbol **{SYMBOL}**",
      "",
      "## One-line summary"]

# build the headline line
trend_seq = " → ".join(f"{TF_LABEL[t]}={results[t]['trend']}" for t in TFS)
top_down  = results["1M"]["trend"]
md.append(f"XAUUSD MTF: {trend_seq}; HTF bias = **{top_down}**, last = **{results['5']['last_price']}**.")
md.append("")
md.append("## Per-timeframe structure")
md.append("| TF | Trend | Last | Range (60) | S/R levels | FVGs | OBs | BOS | Liquidity |")
md.append("|----|-------|------|------------|------------|------|-----|-----|-----------|")
for tf in TFS:
    r = results[tf]
    sr = ", ".join(f"{z['type']} {z['price']}" for z in r["sr_zones"][:4]) or "—"
    fv = f"{len(r['fvg_bull'])}↑/{len(r['fvg_bear'])}↓"
    ob = f"{len(r['ob_bull'])}↑/{len(r['ob_bear'])}↓"
    bs = f"{len(r['bos_up'])}↑/{len(r['bos_dn'])}↓"
    lp = f"{len(r['liquidity'])} pools"
    md.append(f"| {TF_LABEL[tf]} | {r['trend']} | {r['last_price']} | {r['range']['low']}–{r['range']['high']} | {sr} | {fv} | {ob} | {bs} | {lp} |")
md.append("")

# detail per TF
for tf in TFS:
    r = results[tf]
    md.append(f"### {TF_LABEL[tf]} ({tf})")
    md.append(f"- Trend: **{r['trend']}** · Last: {r['last_price']} · Range(60): {r['range']['low']}–{r['range']['high']}")
    if r["hvn"] is not None:
        md.append(f"- Volume: HVN {r['hvn']} · LVN {r['lvn']}")
    if r["bos_up"]: md.append(f"- BOS ↑: {r['bos_up']}")
    if r["bos_dn"]: md.append(f"- BOS ↓: {r['bos_dn']}")
    if r["fvg_bull"]: md.append(f"- Bullish FVG: {r['fvg_bull']}")
    if r["fvg_bear"]: md.append(f"- Bearish FVG: {r['fvg_bear']}")
    if r["ob_bull"]: md.append(f"- Bullish OB: {r['ob_bull']}")
    if r["ob_bear"]: md.append(f"- Bearish OB: {r['ob_bear']}")
    if r["liquidity"]: md.append(f"- Liquidity: {r['liquidity']}")
    md.append("")

md.append(f"_Drawn on M5 chart: {len(drawings)} shapes (S/R green/red, liquidity purple, BOS blue/orange)._")

with open(OUT_MD, "w", encoding="utf-8") as f:
    f.write("\n".join(md))

# ---------- JARVIS-STRATEGY handoff -----------------------------------------

# Multi-timeframe confluence score
def confluence(bias):
    score = sum(1 for tf in TFS if results[tf]["trend"] == bias)
    return score, round(score/len(TFS),2)

bull_c, bull_p = confluence("BULL")
bear_c, bear_p = confluence("BEAR")
range_c, range_p = confluence("RANGE")

if bull_c >= bear_c and bull_c > range_c:
    htf_bias = "LONG"
elif bear_c > bull_c and bear_c > range_c:
    htf_bias = "SHORT"
else:
    htf_bias = "NEUTRAL"

# entry context from M15+H1 (operational timeframe)
m15 = results["15"]; h1 = results["60"]
ltf_bias = "LONG" if m15["trend"]=="BULL" else ("SHORT" if m15["trend"]=="BEAR" else "NEUTRAL")

# pick S/R nearest current price
last = results["5"]["last_price"]
nearest_s = min((z["price"] for z in results["5"]["sr_zones"] if z["type"]=="S"), key=lambda p: abs(p-last), default=None)
nearest_r = min((z["price"] for z in results["5"]["sr_zones"] if z["type"]=="R"), key=lambda p: abs(p-last), default=None)

# structure-based SL/TP proposals
sl_above = nearest_r
sl_below = nearest_s
rr_target = None
if htf_bias == "LONG" and nearest_s and nearest_r:
    risk = last - nearest_s
    rr_target = round(last + 1.5*risk, 2)
elif htf_bias == "SHORT" and nearest_r:
    risk = nearest_r - last
    rr_target = round(last - 1.5*risk, 2)

report = {
    "ts": now,
    "symbol": SYMBOL,
    "headline": f"XAUUSD MTF: {trend_seq}; HTF bias = {htf_bias}, last = {results['5']['last_price']}.",
    "htf_bias": htf_bias,
    "ltf_bias": ltf_bias,
    "confluence": {"BULL":bull_c,"BEAR":bear_c,"RANGE":range_c,"bull_pct":bull_p,"bear_pct":bear_p,"range_pct":range_p},
    "per_tf": {TF_LABEL[t]: {"trend":results[t]["trend"], "last":results[t]["last_price"],
                              "range":results[t]["range"],
                              "bos_up":results[t]["bos_up"], "bos_dn":results[t]["bos_dn"],
                              "fvg_bull":results[t]["fvg_bull"], "fvg_bear":results[t]["fvg_bear"],
                              "ob_bull":results[t]["ob_bull"], "ob_bear":results[t]["ob_bear"],
                              "liquidity":results[t]["liquidity"],
                              "hvn":results[t]["hvn"], "lvn":results[t]["lvn"]} for t in TFS},
    "operational": {
        "nearest_support": nearest_s,
        "nearest_resistance": nearest_r,
        "structure_sl_above": sl_above,
        "structure_sl_below": sl_below,
        "rr1_5_target": rr_target,
        "ltf_trend": m15["trend"],
        "htf_trend": h1["trend"],
    },
    "constraints": {"risk_per_trade":"≤2%","rr_min":"1.5","max_open":"3","daily_loss_cap":"5%"},
    "obsidian": OUT_MD,
    "drawings_applied": len(drawings),
}

with open(STRAT_JSON, "w") as f:
    json.dump(report, f, indent=2, default=str)

tv.close()

print("\n=== HEADLINE ===")
print(report["headline"])
print(f"\nWrote: {OUT_MD}")
print(f"Wrote: {OUT_JSON}")
print(f"Wrote: {STRAT_JSON}")