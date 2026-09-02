"""
JARVIS-MARKET MTF structure analyzer — NAS100 (NASDAQ:NDX by default).

Pulls OHLCV across MN/W/D/H4/H1/M15/M5 via the live TradingView MCP server,
computes trend / S/R / FVGs / OBs / BOS / liquidity / volume profile, draws
key levels on the M5 chart, writes the Markdown report to Obsidian
JARVIS/MarketAnalysis.md, and hands a structured report off to JARVIS-STRATEGY
via data/jarvis_strategy_inbox.json.

SYMBOL env var: JARVIS_SYMBOL (default "NASDAQ:NDX").
"""
import sys, json, math, statistics, os, time
from collections import Counter
sys.path.insert(0, r"C:\Users\NAAHE\Desktop\JARVIS\scripts")
from tv_mcp_client import TVMCP

TIMEFRAMES = [
    ("MN",  "1M"),
    ("W",   "1W"),
    ("D",   "1D"),
    ("H4",  "240"),
    ("H1",  "60"),
    ("M15", "15"),
    ("M5",  "5"),
]

SYMBOL_FULL = os.environ.get("JARVIS_SYMBOL", "NASDAQ:NDX")
EXCHANGE, _, SYMBOL = SYMBOL_FULL.partition(":")
if not SYMBOL:
    SYMBOL = SYMBOL_FULL
    EXCHANGE = ""

OBS_VAULT = r"C:/Users/NAAHE/OneDrive/JARVIS-Vault"
MARKET_MD = os.path.join(OBS_VAULT, "JARVIS", "MarketAnalysis.md")
STRATEGY_MD = os.path.join(OBS_VAULT, "JARVIS", "Strategies.md")
DATA_JSON = r"C:\Users\NAAHE\Desktop\JARVIS\data\market_mtf_report.json"
INBOX_JSON = r"C:\Users\NAAHE\Desktop\JARVIS\data\jarvis_strategy_inbox.json"


# ── Indicator kernels (identical math to jarvis_market_mtf.py) ────────────────

def trend_from_emas_and_swings(bars):
    closes = [b["close"] for b in bars]
    if len(closes) < 30:
        return "RANGE"
    def ema(arr, n):
        k = 2 / (n + 1)
        out = [arr[0]]
        for v in arr[1:]:
            out.append(v * k + out[-1] * (1 - k))
        return out
    e20 = ema(closes, 20); e50 = ema(closes, 50)
    highs = [b["high"] for b in bars]; lows = [b["low"] for b in bars]
    win = 3
    pivots_h, pivots_l = [], []
    for i in range(win, len(bars) - win):
        if highs[i] == max(highs[i-win:i+win+1]):
            pivots_h.append((i, highs[i]))
        if lows[i] == min(lows[i-win:i+win+1]):
            pivots_l.append((i, lows[i]))
    pivots_h = pivots_h[-5:]; pivots_l = pivots_l[-5:]
    hh = sum(1 for i in range(1, len(pivots_h)) if pivots_h[i][1] > pivots_h[i-1][1])
    lh = sum(1 for i in range(1, len(pivots_h)) if pivots_h[i][1] < pivots_h[i-1][1])
    hl = sum(1 for i in range(1, len(pivots_l)) if pivots_l[i][1] > pivots_l[i-1][1])
    ll = sum(1 for i in range(1, len(pivots_l)) if pivots_l[i][1] < pivots_l[i-1][1])
    ema_bias = "BULL" if (e20[-1] > e50[-1] and e20[-1] > e20[-5]) \
        else ("BEAR" if (e20[-1] < e50[-1] and e20[-1] < e20[-5]) else "NEUTRAL")
    sw_h = "BULL" if hh > lh else ("BEAR" if lh > hh else "FLAT")
    sw_l = "BULL" if hl > ll else ("BEAR" if ll > hl else "FLAT")
    if ema_bias == "BULL" and (sw_h == "BULL" or sw_l == "BULL"): return "BULL"
    if ema_bias == "BEAR" and (sw_h == "BEAR" or sw_l == "BEAR"): return "BEAR"
    return "RANGE"


def fvgs(bars):
    bull, bear = [], []
    for i in range(2, len(bars)):
        prev2 = bars[i-2]; cur = bars[i]
        if cur["low"] > prev2["high"]:
            bull.append({"i": i, "low": round(prev2["high"], 3), "high": round(cur["low"], 3)})
        if cur["high"] < prev2["low"]:
            bear.append({"i": i, "high": round(prev2["low"], 3), "low": round(cur["high"], 3)})
    return bull[-3:], bear[-3:]


def order_blocks(bars):
    if len(bars) < 30: return [], []
    body_sizes = [abs(b["close"] - b["open"]) for b in bars]
    median = statistics.median(body_sizes)
    bull, bear = [], []
    for i in range(3, len(bars) - 1):
        b = bars[i]; nxt = bars[i+1]
        if abs(nxt["close"] - nxt["open"]) > 2 * median:
            if nxt["close"] > nxt["open"] and b["close"] < b["open"]:
                bull.append({"i": i, "high": round(b["high"], 3), "low": round(b["low"], 3)})
            elif nxt["close"] < nxt["open"] and b["close"] > b["open"]:
                bear.append({"i": i, "high": round(b["high"], 3), "low": round(b["low"], 3)})
    return bull[-2:], bear[-2:]


def bos(bars, lookback=60):
    ups, downs = [], []
    highs = [b["high"] for b in bars]; lows = [b["low"] for b in bars]; closes = [b["close"] for b in bars]
    for i in range(lookback, len(bars)):
        hh = max(highs[i-lookback:i]); ll = min(lows[i-lookback:i])
        if closes[i] > hh and closes[i-1] <= hh:
            ups.append({"at": i, "level": round(hh, 3)})
        if closes[i] < ll and closes[i-1] >= ll:
            downs.append({"at": i, "level": round(ll, 3)})
    return ups[-3:], downs[-3:]


def sr_levels(bars):
    if not bars: return {"resistance": [], "support": []}
    closes = [b["close"] for b in bars]
    ref = closes[-1]
    bucket = round(ref * 0.001, 2) or 0.1
    hits = Counter()
    for b in bars[-120:]:
        lo = math.floor(b["low"] / bucket) * bucket
        hi = math.ceil(b["high"] / bucket) * bucket
        p = lo
        while p <= hi:
            hits[round(p, 2)] += 1
            p = round(p + bucket, 2)
    top = hits.most_common(8)
    above = [(p, c) for p, c in top if p > ref][:4]
    below = [(p, c) for p, c in top if p < ref][-4:]
    above.sort(reverse=True); below.sort(reverse=True)
    return {"resistance": [p for p, _ in above], "support": [p for p, _ in below]}


def liquidity_pools(bars, tolerance=0.003):
    if len(bars) < 60: return []
    highs = sorted([b["high"] for b in bars[-120:]])
    lows = sorted([b["low"] for b in bars[-120:]])
    pools = []
    for i, h in enumerate(highs):
        cluster = [h]
        for j in range(i+1, len(highs)):
            if abs(highs[j] - h) / h < tolerance:
                cluster.append(highs[j])
        if len(cluster) >= 2 and h > bars[-1]["close"]:
            pools.append({"type": "EQH", "price": round(h, 3)})
    for i, lo in enumerate(lows):
        cluster = [lo]
        for j in range(i+1, len(lows)):
            if abs(lows[j] - lo) / lo < tolerance:
                cluster.append(lows[j])
        if len(cluster) >= 2 and lo < bars[-1]["close"]:
            pools.append({"type": "EQL", "price": round(lo, 3)})
    recent_high = max(highs[-30:]); recent_low = min(lows[-30:])
    pools.append({"type": "BSL", "price": round(recent_high, 3)})
    pools.append({"type": "SSL", "price": round(recent_low, 3)})
    seen = set(); unique = []
    for p in pools:
        key = (p["type"], p["price"])
        if key in seen: continue
        seen.add(key); unique.append(p)
    return unique[-12:]


def volume_profile(bars, buckets=40):
    if not bars: return None, None
    typical = [(b["high"] + b["low"] + b["close"]) / 3 for b in bars]
    v = [b.get("vol", b.get("volume", 1)) for b in bars]
    lo, hi = min(typical), max(typical)
    if hi - lo == 0: return None, None
    bin_size = (hi - lo) / buckets
    vols = [0.0] * buckets
    for t, vv in zip(typical, v):
        idx = min(int((t - lo) / bin_size), buckets - 1)
        vols[idx] += vv
    hvn_idx = vols.index(max(vols))
    lvn_idx = vols.index(min([v for v in vols if v > 0]))
    return round(lo + hvn_idx * bin_size + bin_size / 2, 3), round(lo + lvn_idx * bin_size + bin_size / 2, 3)


def normalize_bars(raw):
    bars = raw.get("bars") or raw.get("data") or []
    if isinstance(raw, dict) and "ohlcv" in raw:
        bars = raw["ohlcv"]
    norm = []
    for b in bars:
        norm.append({
            "open":  b.get("open")  or b.get("o"),
            "high":  b.get("high")  or b.get("h"),
            "low":   b.get("low")   or b.get("l"),
            "close": b.get("close") or b.get("c"),
            "vol":   b.get("vol")   or b.get("volume") or b.get("v") or 1,
            "time":  b.get("time")  or b.get("t"),
        })
    return [b for b in norm if b["high"] is not None]


# ── MCP chart drawing ─────────────────────────────────────────────────────────
# draw_shape schema: shape, point{time,price}, point2, overrides (JSON str), text
# We draw horizontal_line shapes with style overrides per category.

def draw_levels_on_chart(tv, tf_data):
    """Draw S/R (green/red), liquidity (purple), BOS (blue/orange) on the chart."""
    drawn = []
    try:
        tv.call("draw_clear", {})
    except Exception as e:
        print(f"  draw_clear failed: {e}")

    # Use the most recent bar time as the anchor so lines actually show on screen.
    bars = tf_data.get("_bars") or []
    last_time = int(bars[-1]["time"]) if bars and bars[-1].get("time") else 0
    if not last_time:
        # fall back to now
        last_time = int(time.time())

    # Resistance (red)
    for r in tf_data.get("resistance", [])[:3]:
        overrides = json.dumps({"linecolor": "#ef4444", "linewidth": 1, "linestyle": 2})
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": last_time, "price": r},
            "overrides": overrides,
            "text": f"R {r}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("R", r))

    # Support (green)
    for s in tf_data.get("support", [])[:3]:
        overrides = json.dumps({"linecolor": "#22c55e", "linewidth": 1, "linestyle": 2})
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": last_time, "price": s},
            "overrides": overrides,
            "text": f"S {s}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("S", s))

    # Liquidity pools (purple)
    for p in tf_data.get("liquidity", [])[:8]:
        overrides = json.dumps({"linecolor": "#a855f7", "linewidth": 1, "linestyle": 1})
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": last_time, "price": p["price"]},
            "overrides": overrides,
            "text": f"{p['type']} {p['price']}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append((p["type"], p["price"]))

    # BOS up (blue solid) / down (orange solid)
    for b in tf_data.get("bos_up", []):
        overrides = json.dumps({"linecolor": "#3b82f6", "linewidth": 2, "linestyle": 0})
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": last_time, "price": b["level"]},
            "overrides": overrides,
            "text": f"BOS↑ {b['level']}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("BOS↑", b["level"]))
    for b in tf_data.get("bos_dn", []):
        overrides = json.dumps({"linecolor": "#f97316", "linewidth": 2, "linestyle": 0})
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": last_time, "price": b["level"]},
            "overrides": overrides,
            "text": f"BOS↓ {b['level']}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("BOS↓", b["level"]))

    return drawn


# ── Markdown rendering ────────────────────────────────────────────────────────

def fmt_sr(rs, ss):
    parts = [f"R {r}" for r in rs[:4]] + [f"S {s}" for s in ss[:4]]
    return ", ".join(parts) if parts else "—"


def fmt_liq(liq):
    c = Counter(p["type"] for p in liq)
    return f"{c.get('EQH',0)}EQH/{c.get('EQL',0)}EQL/{c.get('BSL',0)}BSL/{c.get('SSL',0)}SSL"


def render_markdown(report):
    tfs = report["timeframes"]
    parts = [f"{label}={tfs[label]['trend']}" for label, _ in TIMEFRAMES if label in tfs]
    last = report.get("live_quote", {}).get("last") or tfs.get("M5", {}).get("last")
    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull = htf_biases.count("BULL"); bear = htf_biases.count("BEAR")
    htf_bias = "BULL" if bull > bear else ("BEAR" if bear > bull else "RANGE")
    summary = f"{SYMBOL} MTF: " + " · ".join(parts) + f"; HTF bias = **{htf_bias}**, last = **{last}**."

    L = []
    L.append(f"# JARVIS/MarketAnalysis — {SYMBOL} MTF")
    L.append(f"> Generated {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} by JARVIS-MARKET · symbol **{SYMBOL_FULL}**")
    L.append("")
    L.append("## One-line summary")
    L.append(summary)
    L.append("")
    L.append("## Per-timeframe structure")
    L.append("| TF | Trend | Last | Range (60) | S/R levels | FVGs | OBs | BOS | Liquidity |")
    L.append("|----|-------|------|------------|------------|------|-----|-----|-----------|")
    for label, _ in TIMEFRAMES:
        if label not in tfs: continue
        d = tfs[label]
        rng = d.get("range_60", [None, None])
        L.append(
            f"| {label} | {d['trend']} | {d['last']} | {rng[0]}–{rng[1]} | "
            f"{fmt_sr(d.get('resistance', []), d.get('support', []))} | "
            f"{len(d.get('fvg_bull',[]))}↑/{len(d.get('fvg_bear',[]))}↓ | "
            f"{len(d.get('ob_bull',[]))}↑/{len(d.get('ob_bear',[]))}↓ | "
            f"{len(d.get('bos_up',[]))}↑/{len(d.get('bos_dn',[]))}↓ | "
            f"{fmt_liq(d.get('liquidity',[]))} |"
        )
    L.append("")
    for label, _ in TIMEFRAMES:
        if label not in tfs: continue
        d = tfs[label]
        rng = d.get("range_60", [None, None])
        L.append(f"### {label}")
        L.append(f"- Trend: **{d['trend']}** · Last: {d['last']} · Range(60): {rng[0]}–{rng[1]}")
        if d.get("hvn") is not None:
            L.append(f"- Volume: HVN {d['hvn']} · LVN {d['lvn']}")
        if d.get("bos_up"): L.append(f"- BOS ↑: {d['bos_up']}")
        if d.get("bos_dn"): L.append(f"- BOS ↓: {d['bos_dn']}")
        if d.get("fvg_bull"): L.append(f"- Bullish FVG: {d['fvg_bull']}")
        if d.get("fvg_bear"): L.append(f"- Bearish FVG: {d['fvg_bear']}")
        if d.get("ob_bull"):  L.append(f"- Bullish OB: {d['ob_bull']}")
        if d.get("ob_bear"):  L.append(f"- Bearish OB: {d['ob_bear']}")
        if d.get("liquidity"): L.append(f"- Liquidity: {d['liquidity']}")
        if d.get("resistance"): L.append(f"- Resistance: {d['resistance']}")
        if d.get("support"):    L.append(f"- Support: {d['support']}")
        L.append("")
    L.append(f"_Drawn on M5 chart: {len(report.get('drawn', []))} shapes (S/R green/red, liquidity purple, BOS blue/orange)._")
    return "\n".join(L), summary


def render_strategy_handoff(report, summary):
    tfs = report["timeframes"]
    last = report.get("live_quote", {}).get("last") or tfs.get("M5", {}).get("last")
    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull = htf_biases.count("BULL"); bear = htf_biases.count("BEAR")
    htf_bias = "BULL" if bull > bear else ("BEAR" if bear > bull else "RANGE")
    ltf_biases = [tfs[l]["trend"] for l in ("H4", "H1", "M15", "M5") if l in tfs]
    lb = ltf_biases.count("BULL"); lbe = ltf_biases.count("BEAR")
    ltf_bias = "BULL" if lb > lbe else ("BEAR" if lbe > lb else "RANGE")
    aligned = htf_bias == ltf_bias
    confluence = "ALIGNED" if aligned else "DIVERGENT"
    bias_for_strategy = htf_bias if aligned else ltf_bias

    m5 = tfs.get("M5", {})
    key_res = m5.get("resistance", [])[:2]
    key_sup = m5.get("support", [])[:2]
    bsl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "BSL"), None)
    ssl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "SSL"), None)

    L = []
    L.append(f"## JARVIS-STRATEGY handoff — {SYMBOL} ({time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})")
    L.append("")
    L.append("**Structured report for strategy engine**")
    L.append("")
    L.append(f"- **Symbol**: `{SYMBOL_FULL}`")
    L.append(f"- **Last**: `{last}`")
    L.append(f"- **HTF bias** (MN/W/D): **{htf_bias}** (BULL={bull} BEAR={bear})")
    L.append(f"- **LTF bias** (H4/H1/M15/M5): **{ltf_bias}** (BULL={lb} BEAR={lbe})")
    L.append(f"- **Confluence**: {confluence} → recommended bias: **{bias_for_strategy}**")
    L.append(f"- **One-line**: {summary}")
    L.append("")
    L.append("**Execution levels (M5)**")
    L.append(f"- Resistance: {key_res}")
    L.append(f"- Support: {key_sup}")
    if bsl is not None: L.append(f"- BSL: {bsl}")
    if ssl is not None: L.append(f"- SSL: {ssl}")
    L.append("")
    L.append("**Action items**")
    if aligned:
        L.append(f"- HTF/LTF aligned → trade **{bias_for_strategy}** setups on M5/H1")
        if bias_for_strategy == "BULL":
            L.append(f"- Look for: demand taps at `{key_sup[0] if key_sup else 'SSL'}`, FVG fills, bullish OB reactions")
        else:
            L.append(f"- Look for: supply rejections at `{key_res[0] if key_res else 'BSL'}`, bearish OB reactions")
    else:
        L.append(f"- HTF/LTF divergent → wait for alignment; bias caution toward **{htf_bias}** (HTF)")
        L.append(f"- No aggressive entries until M15/H1 confirms HTF direction")
    L.append("")
    L.append("---")
    L.append("")
    return "\n".join(L)


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    tv = TVMCP()
    print(f"=== JARVIS-MARKET MTF analyzer ===  symbol={SYMBOL_FULL}", flush=True)

    health = tv.call("tv_health_check", {})
    print(f"Health: {json.dumps(health)[:200]}", flush=True)

    # Switch symbol first
    sym_res = tv.call("chart_set_symbol", {"symbol": SYMBOL_FULL})
    print(f"Symbol switch: {json.dumps(sym_res)[:200]}", flush=True)
    time.sleep(1)

    quote = tv.call("quote_get", {})
    print(f"Quote: {json.dumps(quote)[:300]}", flush=True)

    report = {
        "symbol": SYMBOL,
        "exchange": EXCHANGE,
        "symbol_full": SYMBOL_FULL,
        "timeframes": {},
        "live_quote": quote if isinstance(quote, dict) else {},
    }

    for label, code in TIMEFRAMES:
        print(f"=== {label} ({code}) ===", flush=True)
        tf_res = tv.call("chart_set_timeframe", {"timeframe": code})
        print(f"  tf_set: {json.dumps(tf_res)[:150]}", flush=True)
        time.sleep(0.5)
        raw = tv.call("data_get_ohlcv", {"summary": False, "count": 200}, timeout=60)
        if not isinstance(raw, dict) or not raw.get("success"):
            print(f"  OHLCV FAILED: {json.dumps(raw)[:200]}", flush=True)
            continue
        bars = normalize_bars(raw)
        if len(bars) < 10:
            print(f"  too few bars: {len(bars)}", flush=True)
            continue

        trend = trend_from_emas_and_swings(bars)
        sr = sr_levels(bars)
        fb, fg = fvgs(bars)
        ob_bull, ob_bear = order_blocks(bars)
        bos_up, bos_dn = bos(bars)
        liq = liquidity_pools(bars)
        hvn, lvn = volume_profile(bars)
        last = bars[-1]["close"]
        rng_lo = min(b["low"] for b in bars[-60:])
        rng_hi = max(b["high"] for b in bars[-60:])

        report["timeframes"][label] = {
            "trend": trend,
            "last": round(last, 3),
            "range_60": [round(rng_lo, 3), round(rng_hi, 3)],
            "resistance": [round(x, 3) for x in sr["resistance"]],
            "support": [round(x, 3) for x in sr["support"]],
            "fvg_bull": fb, "fvg_bear": fg,
            "ob_bull": ob_bull, "ob_bear": ob_bear,
            "bos_up": bos_up, "bos_dn": bos_dn,
            "liquidity": liq,
            "hvn": hvn, "lvn": lvn,
            "bars_count": len(bars),
            "_bars": bars,  # kept for drawing anchors
        }
        print(
            f"  trend={trend} last={last:.2f} range=[{rng_lo:.2f},{rng_hi:.2f}] "
            f"FVGs {len(fb)}/{len(fg)} OBs {len(ob_bull)}/{len(ob_bear)} "
            f"BOS {len(bos_up)}/{len(bos_dn)} liq={len(liq)} bars={len(bars)}",
            flush=True,
        )

    # Restore M5 and draw levels
    tv.call("chart_set_timeframe", {"timeframe": "5"})
    time.sleep(0.5)
    m5_data = report["timeframes"].get("M5") or report["timeframes"].get("H1") or {}
    if m5_data:
        print("\n=== Drawing levels on M5 chart ===", flush=True)
        report["drawn"] = draw_levels_on_chart(tv, m5_data)
        print(f"Drew {len(report['drawn'])} shapes", flush=True)

    # Strip _bars from saved JSON (keep it clean for downstream consumers)
    saved_report = {**report}
    saved_report["timeframes"] = {k: {kk: vv for kk, vv in v.items() if kk != "_bars"}
                                  for k, v in report["timeframes"].items()}

    # Save JSON
    os.makedirs(os.path.dirname(DATA_JSON), exist_ok=True)
    with open(DATA_JSON, "w") as f:
        json.dump(saved_report, f, indent=2)
    print(f"\nSAVED: {DATA_JSON}")

    # Render Markdown report
    md, summary = render_markdown(report)
    os.makedirs(os.path.dirname(MARKET_MD), exist_ok=True)
    with open(MARKET_MD, "w", encoding="utf-8") as f:
        f.write(md)
    print(f"SAVED: {MARKET_MD}")

    # Append strategy handoff
    handoff = render_strategy_handoff(report, summary)
    with open(STRATEGY_MD, "a", encoding="utf-8") as f:
        f.write(handoff)
    print(f"APPENDED: {STRATEGY_MD}")

    # Hand off to JARVIS-STRATEGY via structured inbox JSON (overwrites, last writer wins)
    last = report.get("live_quote", {}).get("last") or report["timeframes"].get("M5", {}).get("last")
    tfs = report["timeframes"]
    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull = htf_biases.count("BULL"); bear = htf_biases.count("BEAR")
    ltf_biases = [tfs[l]["trend"] for l in ("H4", "H1", "M15", "M5") if l in tfs]
    lb = ltf_biases.count("BULL"); lbe = ltf_biases.count("BEAR")
    m5 = tfs.get("M5", {})
    bsl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "BSL"), None)
    ssl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "SSL"), None)

    inbox = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "from": "JARVIS-MARKET",
        "to": "JARVIS-STRATEGY",
        "subject": f"jarvis.market.report {SYMBOL_FULL}",
        "symbol": SYMBOL_FULL,
        "headline": summary,
        "htf_bias": "BULL" if bull > bear else ("BEAR" if bear > bull else "RANGE"),
        "ltf_bias": "BULL" if lb > lbe else ("BEAR" if lbe > lb else "RANGE"),
        "confluence": "ALIGNED" if (bull > bear) == (lb > lbe) else "DIVERGENT",
        "last": last,
        "per_tf": {k: {
            "trend": v["trend"],
            "last": v["last"],
            "range": {"high": v["range_60"][1], "low": v["range_60"][0]},
            "bos_up": v["bos_up"], "bos_dn": v["bos_dn"],
            "fvg_bull": v["fvg_bull"], "fvg_bear": v["fvg_bear"],
            "ob_bull": v["ob_bull"], "ob_bear": v["ob_bear"],
            "liquidity": v["liquidity"], "hvn": v["hvn"], "lvn": v["lvn"],
            "resistance": v["resistance"], "support": v["support"],
        } for k, v in tfs.items()},
        "execution_levels_m5": {
            "resistance": m5.get("resistance", [])[:2],
            "support": m5.get("support", [])[:2],
            "bsl": bsl,
            "ssl": ssl,
        },
        "drawn_on_chart": len(report.get("drawn", [])),
    }
    with open(INBOX_JSON, "w", encoding="utf-8") as f:
        json.dump(inbox, f, indent=2)
    print(f"WROTE: {INBOX_JSON}")

    tv.close()
    print("\n=== REPORT SUMMARY ===")
    print(json.dumps(
        {k: {kk: vv for kk, vv in v.items() if kk in ("trend", "last", "range_60")}
         for k, v in report["timeframes"].items()},
        indent=2,
    ))
    print(f"\nONE-LINE: {summary}")


if __name__ == "__main__":
    main()