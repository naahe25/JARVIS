"""
JARVIS-MARKET MTF structure analyzer — parameterized by SYMBOL env var.
Pulls OHLCV across MN/W/D/H4/H1/M15/M5, computes trend, S/R, FVGs, OBs,
BOS, liquidity pools (EQH/EQL/BSL/SSL), volume profile (HVN/LVN).
Writes JSON to data/market_mtf_report.json and Markdown to Obsidian JARVIS/MarketAnalysis.md.
"""
import sys, json, math, statistics, os, time
from collections import Counter, defaultdict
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

# SYMBOL env override; default preserved for backward compat
SYMBOL_FULL = os.environ.get("JARVIS_SYMBOL", "OANDA:XAUUSD")
EXCHANGE, _, SYMBOL = SYMBOL_FULL.partition(":")
if not SYMBOL:
    SYMBOL = SYMBOL_FULL
    EXCHANGE = "OANDA"

OBS_VAULT = r"C:/Users/NAAHE/OneDrive/JARVIS-Vault"

# Per-symbol output paths (preserves default XAUUSD paths for backward compat).
_SLUG = SYMBOL.replace(":", "_").replace("/", "_")
if SYMBOL_FULL == "OANDA:XAUUSD":
    # Legacy/default paths — unchanged for backward compat
    MARKET_MD = os.path.join(OBS_VAULT, "JARVIS", "MarketAnalysis.md")
    STRATEGY_MD = os.path.join(OBS_VAULT, "JARVIS", "Strategies.md")
    DATA_JSON = r"C:\Users\NAAHE\Desktop\JARVIS\data\market_mtf_report.json"
else:
    # New per-symbol paths so different symbols don't clobber each other
    MARKET_MD = os.path.join(OBS_VAULT, "JARVIS", f"MarketAnalysis_{_SLUG}.md")
    STRATEGY_MD = os.path.join(OBS_VAULT, "JARVIS", f"Strategies_{_SLUG}.md")
    DATA_JSON = rf"C:\Users\NAAHE\Desktop\JARVIS\data\market_mtf_report_{_SLUG}.json"

STRATEGY_INBOX = r"C:\Users\NAAHE\Desktop\JARVIS\data\jarvis_strategy_inbox.json"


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
    e20 = ema(closes, 20)
    e50 = ema(closes, 50)
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    win = 3
    pivots_h, pivots_l = [], []
    for i in range(win, len(bars) - win):
        if highs[i] == max(highs[i-win:i+win+1]):
            pivots_h.append((i, highs[i]))
        if lows[i] == min(lows[i-win:i+win+1]):
            pivots_l.append((i, lows[i]))
    pivots_h = pivots_h[-5:]
    pivots_l = pivots_l[-5:]
    hh = sum(1 for i in range(1, len(pivots_h)) if pivots_h[i][1] > pivots_h[i-1][1])
    lh = sum(1 for i in range(1, len(pivots_h)) if pivots_h[i][1] < pivots_h[i-1][1])
    hl = sum(1 for i in range(1, len(pivots_l)) if pivots_l[i][1] > pivots_l[i-1][1])
    ll = sum(1 for i in range(1, len(pivots_l)) if pivots_l[i][1] < pivots_l[i-1][1])
    if e20[-1] > e50[-1] and e20[-1] > e20[-5]:
        ema_bias = "BULL"
    elif e20[-1] < e50[-1] and e20[-1] < e20[-5]:
        ema_bias = "BEAR"
    else:
        ema_bias = "NEUTRAL"
    sw_h = "BULL" if hh > lh else ("BEAR" if lh > hh else "FLAT")
    sw_l = "BULL" if hl > ll else ("BEAR" if ll > hl else "FLAT")
    if ema_bias == "BULL" and (sw_h == "BULL" or sw_l == "BULL"):
        return "BULL"
    if ema_bias == "BEAR" and (sw_h == "BEAR" or sw_l == "BEAR"):
        return "BEAR"
    return "RANGE"


def fvgs(bars):
    bull, bear = [], []
    for i in range(2, len(bars)):
        prev2 = bars[i-2]
        cur = bars[i]
        if cur["low"] > prev2["high"]:
            bull.append({"i": i, "low": round(prev2["high"], 3), "high": round(cur["low"], 3)})
        if cur["high"] < prev2["low"]:
            bear.append({"i": i, "high": round(prev2["low"], 3), "low": round(cur["high"], 3)})
    return bull[-3:], bear[-3:]


def order_blocks(bars):
    if len(bars) < 30:
        return [], []
    body_sizes = [abs(b["close"] - b["open"]) for b in bars]
    median = statistics.median(body_sizes)
    bull, bear = [], []
    for i in range(3, len(bars) - 1):
        b = bars[i]
        nxt = bars[i+1]
        if abs(nxt["close"] - nxt["open"]) > 2 * median:
            if nxt["close"] > nxt["open"] and b["close"] < b["open"]:
                bull.append({"i": i, "high": round(b["high"], 3), "low": round(b["low"], 3)})
            elif nxt["close"] < nxt["open"] and b["close"] > b["open"]:
                bear.append({"i": i, "high": round(b["high"], 3), "low": round(b["low"], 3)})
    return bull[-2:], bear[-2:]


def bos(bars, lookback=60):
    ups, downs = [], []
    highs = [b["high"] for b in bars]
    lows = [b["low"] for b in bars]
    closes = [b["close"] for b in bars]
    for i in range(lookback, len(bars)):
        hh = max(highs[i-lookback:i])
        ll = min(lows[i-lookback:i])
        if closes[i] > hh and closes[i-1] <= hh:
            ups.append({"at": i, "level": round(hh, 3)})
        if closes[i] < ll and closes[i-1] >= ll:
            downs.append({"at": i, "level": round(ll, 3)})
    return ups[-3:], downs[-3:]


def sr_levels(bars):
    if not bars:
        return {"resistance": [], "support": []}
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
    above.sort(reverse=True)
    below.sort(reverse=True)
    return {"resistance": [p for p, _ in above], "support": [p for p, _ in below]}


def liquidity_pools(bars, tolerance=0.003):
    if len(bars) < 60:
        return []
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
    recent_high = max(highs[-30:])
    recent_low = min(lows[-30:])
    pools.append({"type": "BSL", "price": round(recent_high, 3)})
    pools.append({"type": "SSL", "price": round(recent_low, 3)})
    seen = set()
    unique = []
    for p in pools:
        key = (p["type"], p["price"])
        if key in seen:
            continue
        seen.add(key); unique.append(p)
    return unique[-12:]


def volume_profile(bars, buckets=40):
    if not bars:
        return None, None
    typical = [(b["high"] + b["low"] + b["close"]) / 3 for b in bars]
    v = [b.get("vol", b.get("volume", 1)) for b in bars]
    lo, hi = min(typical), max(typical)
    if hi - lo == 0:
        return None, None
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
        })
    return [b for b in norm if b["high"] is not None]


def draw_levels_on_chart(tv, tf_data, current_price):
    """Draw key S/R, liquidity, BOS, OB, FVG levels on M5 chart via MCP."""
    drawn = []
    # Clear existing user drawings
    try:
        tv.call("draw_clear", {})
    except Exception as e:
        print(f"  draw_clear failed: {e}")

    def _hline(price, color, text):
        # draw_shape uses 'shape' (not 'type') and 'overrides' as a JSON string.
        return tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": 0, "price": price},
            "overrides": json.dumps({
                "linecolor": color,
                "linewidth": 1,
                "linestyle": 2,           # 0=solid, 1=dotted, 2=dashed, 3=large dashed
                "showLabel": True,
                "textColor": color,
            }),
            "text": text,
        })

    # Resistance (red) above price
    for r in tf_data.get("resistance", [])[:3]:
        res = _hline(r, "#ef4444", f"R {r}")
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("R", r))

    # Support (green) below price
    for s in tf_data.get("support", [])[:3]:
        res = _hline(s, "#22c55e", f"S {s}")
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("S", s))

    # Liquidity pools (purple)
    for p in tf_data.get("liquidity", [])[:8]:
        res = _hline(p["price"], "#a855f7", f"{p['type']} {p['price']}")
        if isinstance(res, dict) and res.get("success"):
            drawn.append((p["type"], p["price"]))

    # BOS levels (blue ↑, orange ↓) — thicker, solid
    for b in tf_data.get("bos_up", []):
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": 0, "price": b["level"]},
            "overrides": json.dumps({"linecolor": "#3b82f6", "linewidth": 2, "linestyle": 0, "showLabel": True, "textColor": "#3b82f6"}),
            "text": f"BOS↑ {b['level']}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("BOS↑", b["level"]))
    for b in tf_data.get("bos_dn", []):
        res = tv.call("draw_shape", {
            "shape": "horizontal_line",
            "point": {"time": 0, "price": b["level"]},
            "overrides": json.dumps({"linecolor": "#f97316", "linewidth": 2, "linestyle": 0, "showLabel": True, "textColor": "#f97316"}),
            "text": f"BOS↓ {b['level']}",
        })
        if isinstance(res, dict) and res.get("success"):
            drawn.append(("BOS↓", b["level"]))

    return drawn


def fmt_sr(rs, ss):
    parts = []
    for r in rs[:4]:
        parts.append(f"R {r}")
    for s in ss[:4]:
        parts.append(f"S {s}")
    return ", ".join(parts) if parts else "—"


def fmt_liq(liq):
    counts = Counter()
    for p in liq:
        counts[p["type"]] += 1
    return f"{counts.get('EQH',0)}EQH/{counts.get('EQL',0)}EQL/{counts.get('BSL',0)}BSL/{counts.get('SSL',0)}SSL"


def render_markdown(report):
    tfs = report["timeframes"]
    # One-line summary
    parts = []
    for label, _ in TIMEFRAMES:
        if label in tfs:
            parts.append(f"{label}={tfs[label]['trend']}")
    last = report.get("live_quote", {}).get("last") or (
        tfs.get("M5", {}).get("last") or tfs.get("H1", {}).get("last")
    )
    quote_sym = report.get("live_quote", {}).get("symbol") or SYMBOL_FULL
    quote_last = report.get("live_quote", {}).get("last") or last

    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull_count = htf_biases.count("BULL")
    bear_count = htf_biases.count("BEAR")
    htf_bias = "BULL" if bull_count > bear_count else ("BEAR" if bear_count > bull_count else "RANGE")

    summary = (
        f"{SYMBOL} MTF: " + " · ".join(parts) +
        f"; HTF bias = **{htf_bias}**, last = **{quote_last}**."
    )

    lines = []
    lines.append(f"# JARVIS/MarketAnalysis — {SYMBOL} MTF")
    lines.append(f"> Generated {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} by JARVIS-MARKET · symbol **{SYMBOL_FULL}**")
    lines.append("")
    lines.append("## One-line summary")
    lines.append(summary)
    lines.append("")
    lines.append("## Per-timeframe structure")
    lines.append("| TF | Trend | Last | Range (60) | S/R levels | FVGs | OBs | BOS | Liquidity |")
    lines.append("|----|-------|------|------------|------------|------|-----|-----|-----------|")
    for label, _ in TIMEFRAMES:
        if label not in tfs:
            continue
        d = tfs[label]
        rs = d.get("resistance", [])
        ss = d.get("support", [])
        rng = d.get("range_60", [None, None])
        lines.append(
            f"| {label} | {d['trend']} | {d['last']} | "
            f"{rng[0]}–{rng[1]} | {fmt_sr(rs, ss)} | "
            f"{len(d.get('fvg_bull',[]))}↑/{len(d.get('fvg_bear',[]))}↓ | "
            f"{len(d.get('ob_bull',[]))}↑/{len(d.get('ob_bear',[]))}↓ | "
            f"{len(d.get('bos_up',[]))}↑/{len(d.get('bos_dn',[]))}↓ | "
            f"{fmt_liq(d.get('liquidity',[]))} |"
        )
    lines.append("")
    for label, _ in TIMEFRAMES:
        if label not in tfs:
            continue
        d = tfs[label]
        rng = d.get("range_60", [None, None])
        lines.append(f"### {label} ({label})")
        lines.append(
            f"- Trend: **{d['trend']}** · Last: {d['last']} · Range(60): {rng[0]}–{rng[1]}"
        )
        if d.get("hvn") is not None:
            lines.append(f"- Volume: HVN {d['hvn']} · LVN {d['lvn']}")
        if d.get("bos_up"):
            lines.append(f"- BOS ↑: {d['bos_up']}")
        if d.get("bos_dn"):
            lines.append(f"- BOS ↓: {d['bos_dn']}")
        if d.get("fvg_bull"):
            lines.append(f"- Bullish FVG: {d['fvg_bull']}")
        if d.get("fvg_bear"):
            lines.append(f"- Bearish FVG: {d['fvg_bear']}")
        if d.get("ob_bull"):
            lines.append(f"- Bullish OB: {d['ob_bull']}")
        if d.get("ob_bear"):
            lines.append(f"- Bearish OB: {d['ob_bear']}")
        if d.get("liquidity"):
            lines.append(f"- Liquidity: {d['liquidity']}")
        if d.get("resistance"):
            lines.append(f"- Resistance: {d['resistance']}")
        if d.get("support"):
            lines.append(f"- Support: {d['support']}")
        lines.append("")
    lines.append(f"_Drawn on M5 chart: {len(report.get('drawn', []))} shapes (S/R green/red, liquidity purple, BOS blue/orange)._")
    return "\n".join(lines), summary


def render_strategy_handoff(report, summary):
    tfs = report["timeframes"]
    last = report.get("live_quote", {}).get("last") or tfs.get("M5", {}).get("last")
    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull = htf_biases.count("BULL")
    bear = htf_biases.count("BEAR")
    htf_bias = "BULL" if bull > bear else ("BEAR" if bear > bull else "RANGE")

    ltf_biases = [tfs[l]["trend"] for l in ("H4", "H1", "M15", "M5") if l in tfs]
    lb = ltf_biases.count("BULL")
    lbe = ltf_biases.count("BEAR")
    ltf_bias = "BULL" if lb > lbe else ("BEAR" if lbe > lb else "RANGE")

    aligned = htf_bias == ltf_bias
    confluence = "ALIGNED" if aligned else "DIVERGENT"
    bias_for_strategy = htf_bias if aligned else ltf_bias  # prefer HTF when divergent

    # Key levels from M5 (LTF execution)
    m5 = tfs.get("M5", {})
    key_res = m5.get("resistance", [])[:2]
    key_sup = m5.get("support", [])[:2]
    bsl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "BSL"), None)
    ssl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "SSL"), None)

    lines = []
    lines.append(f"## JARVIS-STRATEGY handoff — {SYMBOL} ({time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})")
    lines.append("")
    lines.append("**Structured report for strategy engine**")
    lines.append("")
    lines.append(f"- **Symbol**: `{SYMBOL_FULL}`")
    lines.append(f"- **Last**: `{last}`")
    lines.append(f"- **HTF bias** (MN/W/D): **{htf_bias}** (BULL={bull} BEAR={bear})")
    lines.append(f"- **LTF bias** (H4/H1/M15/M5): **{ltf_bias}** (BULL={lb} BEAR={lbe})")
    lines.append(f"- **Confluence**: {confluence} → recommended bias: **{bias_for_strategy}**")
    lines.append(f"- **One-line**: {summary}")
    lines.append("")
    lines.append("**Execution levels (M5)**")
    lines.append(f"- Resistance: {key_res}")
    lines.append(f"- Support: {key_sup}")
    if bsl is not None:
        lines.append(f"- BSL: {bsl}")
    if ssl is not None:
        lines.append(f"- SSL: {ssl}")
    lines.append("")
    lines.append("**Action items**")
    if aligned:
        lines.append(f"- HTF/LTF aligned → trade **{bias_for_strategy}** setups on M5/H1")
        if bias_for_strategy == "BULL":
            lines.append(f"- Look for: demand taps at `{key_sup[0] if key_sup else 'SSL'}`, FVG fills, bullish OB reactions")
        else:
            lines.append(f"- Look for: supply rejections at `{key_res[0] if key_res else 'BSL'}`, bearish OB reactions")
    else:
        lines.append(f"- HTF/LTF divergent → wait for alignment; bias caution toward **{htf_bias}** (HTF)")
        lines.append(f"- No aggressive entries until M15/H1 confirms HTF direction")
    lines.append("")
    lines.append("---")
    lines.append("")
    return "\n".join(lines)


def main():
    tv = TVMCP()
    print(f"=== JARVIS-MARKET MTF analyzer ===  symbol={SYMBOL_FULL}", flush=True)

    # Switch symbol first
    tv.call("chart_set_symbol", {"symbol": SYMBOL_FULL})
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

    original_state = tv.call("chart_get_state", {})

    for label, code in TIMEFRAMES:
        print(f"=== {label} ({code}) ===", flush=True)
        tv.call("chart_set_timeframe", {"timeframe": code})
        time.sleep(0.5)
        raw = tv.call("data_get_ohlcv", {"summary": False, "count": 200}, timeout=60)
        if not isinstance(raw, dict) or not raw.get("success"):
            print(f"  OHLCV FAILED: {raw}", flush=True)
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

        tf_data = {
            "trend": trend,
            "last": round(last, 3),
            "range_60": [round(rng_lo, 3), round(rng_hi, 3)],
            "resistance": [round(x, 3) for x in sr["resistance"]],
            "support": [round(x, 3) for x in sr["support"]],
            "fvg_bull": fb,
            "fvg_bear": fg,
            "ob_bull": ob_bull,
            "ob_bear": ob_bear,
            "bos_up": bos_up,
            "bos_dn": bos_dn,
            "liquidity": liq,
            "hvn": hvn,
            "lvn": lvn,
            "bars_count": len(bars),
        }
        report["timeframes"][label] = tf_data
        print(
            f"  trend={trend} last={last:.2f} range=[{rng_lo:.2f},{rng_hi:.2f}] "
            f"FVGs {len(fb)}/{len(fg)} OBs {len(ob_bull)}/{len(ob_bear)} "
            f"BOS {len(bos_up)}/{len(bos_dn)} liq={len(liq)}",
            flush=True,
        )

    # Restore M5 and draw levels
    tv.call("chart_set_timeframe", {"timeframe": "5"})
    time.sleep(0.5)
    m5_data = report["timeframes"].get("M5") or report["timeframes"].get("H1") or {}
    if m5_data:
        print("\n=== Drawing levels on M5 chart ===", flush=True)
        report["drawn"] = draw_levels_on_chart(tv, m5_data, m5_data.get("last", 0))
        print(f"Drew {len(report['drawn'])} shapes", flush=True)

    # Save JSON
    os.makedirs(os.path.dirname(DATA_JSON), exist_ok=True)
    with open(DATA_JSON, "w") as f:
        json.dump(report, f, indent=2)
    print(f"\nSAVED: {DATA_JSON}")

    # Render Markdown report
    md, summary = render_markdown(report)
    os.makedirs(os.path.dirname(MARKET_MD), exist_ok=True)
    with open(MARKET_MD, "w", encoding="utf-8") as f:
        f.write(md)
    print(f"SAVED: {MARKET_MD}")

    # Append strategy handoff (markdown log)
    handoff = render_strategy_handoff(report, summary)
    with open(STRATEGY_MD, "a", encoding="utf-8") as f:
        f.write(handoff)
    print(f"APPENDED: {STRATEGY_MD}")

    # Write structured JSON handoff into the strategy inbox
    m5 = report["timeframes"].get("M5", {}) or report["timeframes"].get("H1", {}) or {}
    htf = [report["timeframes"][l]["trend"] for l in ("MN", "W", "D") if l in report["timeframes"]]
    ltf = [report["timeframes"][l]["trend"] for l in ("H4", "H1", "M15", "M5") if l in report["timeframes"]]
    htf_bias = "BULL" if htf.count("BULL") > htf.count("BEAR") else ("BEAR" if htf.count("BEAR") > htf.count("BULL") else "RANGE")
    ltf_bias = "BULL" if ltf.count("BULL") > ltf.count("BEAR") else ("BEAR" if ltf.count("BEAR") > ltf.count("BULL") else "RANGE")
    handoff_json = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "jarvis_market_mtf",
        "symbol": SYMBOL_FULL,
        "one_line": summary,
        "htf_bias": htf_bias,
        "ltf_bias": ltf_bias,
        "confluence": "ALIGNED" if htf_bias == ltf_bias else "DIVERGENT",
        "last": m5.get("last"),
        "key_levels_m5": {
            "resistance": m5.get("resistance", [])[:3],
            "support": m5.get("support", [])[:3],
            "bsl": next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "BSL"), None),
            "ssl": next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "SSL"), None),
        },
        "per_tf_trend": {l: report["timeframes"][l]["trend"] for l in report["timeframes"]},
        "report_files": {
            "json": DATA_JSON,
            "market_md": MARKET_MD,
            "strategies_md": STRATEGY_MD,
        },
    }
    inbox = []
    if os.path.exists(STRATEGY_INBOX):
        try:
            with open(STRATEGY_INBOX, "r", encoding="utf-8") as f:
                inbox = json.load(f)
            if not isinstance(inbox, list):
                inbox = [inbox]
        except Exception:
            inbox = []
    inbox.append(handoff_json)
    with open(STRATEGY_INBOX, "w", encoding="utf-8") as f:
        json.dump(inbox, f, indent=2)
    print(f"INBOX: {STRATEGY_INBOX} ({len(inbox)} messages)")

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