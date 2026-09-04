#!/usr/bin/env python3
"""
JARVIS XAUUSD MTF analysis from cached raw OHLCV (_xau_mtf_raw.json).

The raw cache shape: { "timeframes": { "MN": {"bars":[...ohlcv...], "high":..., "low":..., "interval":...}, ... } }
Expected runner input shape: { "symbol_full", "timeframes": { "MN": { "last", "trend", "resistance", "support", "bos_up", ... }, ... }, "live_quote": { "last": ... }, "source": "..." }

Re-uses the proven indicator kernels from scripts/mtf_xauusd.py
(swing_pivots, fvg, order_blocks, bos, liquidity_pools, volume_nodes)
to compute the same structure dict the live MCP path produces, but
operating on bars we already have on disk.

Run:
    python scripts/jarvis_xau_mtf_from_cache.py
"""
from __future__ import annotations
import json, os, sys, time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(r"C:/Users/NAAHE/Desktop/JARVIS")
RAW  = ROOT / "_xau_mtf_raw.json"
REPORT = ROOT / "data" / "market_mtf_report.json"

sys.path.insert(0, str(ROOT / "scripts"))
import mtf_xauusd as kernels  # the live analyzer with all the kernels

TF_ORDER = ["MN", "W", "D", "H4", "H1", "M15", "M5"]
TF_TO_RES = {"MN": "1M", "W": "1W", "D": "1D", "H4": "240", "H1": "60",
             "M15": "15", "M5": "5"}


def trend_from_emas_and_swings(bars: list) -> str:
    """Lightweight trend tag used by the runner's per-TF table."""
    if len(bars) < 30:
        return "RANGE"
    closes = [b["close"] for b in bars]
    def ema(arr, n):
        k = 2 / (n + 1)
        out = [arr[0]]
        for v in arr[1:]:
            out.append(v * k + out[-1] * (1 - k))
        return out
    e20 = ema(closes, 20); e50 = ema(closes, 50)
    if e20[-1] > e50[-1] and e20[-1] > e20[-5]:
        bias = "BULL"
    elif e20[-1] < e50[-1] and e20[-1] < e20[-5]:
        bias = "BEAR"
    else:
        bias = "RANGE"
    # Check last BOS direction for the glyph match the runner expects
    bos_up, bos_dn = kernels.bos(bars)
    if bias == "BULL" and bos_up and (not bos_dn or bos_up[-1]["at"] > bos_dn[-1]["at"]):
        return "BULL"
    if bias == "BEAR" and bos_dn and (not bos_up or bos_dn[-1]["at"] > bos_up[-1]["at"]):
        return "BEAR"
    return bias


def sr_from_bars(bars: list, ref: float) -> dict:
    """Round-number-ish S/R levels using the same hashing the kernels use."""
    from collections import Counter
    if not bars:
        return {"resistance": [], "support": []}
    bucket = round(ref * 0.001, 2) or 0.1
    hits = Counter()
    window = bars[-120:] if len(bars) >= 120 else bars
    lo = min(b["low"] for b in window)
    hi = max(b["high"] for b in window)
    if bucket <= 0:
        return {"resistance": [], "support": []}
    p = round(lo - (lo % bucket), 2)
    while p <= hi + bucket:
        hits[round(p, 2)] = 0
        p = round(p + bucket, 2)
    for b in window:
        # accumulate touches per price bucket
        start = round(b["low"] - (b["low"] % bucket), 2)
        end   = round(b["high"] - (b["high"] % bucket), 2)
        p = start
        while p <= end:
            hits[round(p, 2)] += 1
            p = round(p + bucket, 2)
    above = sorted([(pr, c) for pr, c in hits.items() if pr > ref and c > 0], key=lambda x: x[0])[:4]
    below = sorted([(pr, c) for pr, c in hits.items() if pr < ref and c > 0], key=lambda x: -x[0])[:4]
    return {"resistance": [round(p, 2) for p, _ in above],
            "support":    [round(p, 2) for p, _ in below]}


def main() -> int:
    if not RAW.exists():
        print(f"ERR: {RAW} not found", file=sys.stderr)
        return 1

    raw = json.loads(RAW.read_text(encoding="utf-8"))
    raw_tfs = raw.get("timeframes") or {}
    src_label = raw.get("source", "cached")
    fetched_at = raw.get("fetched_at")

    last_px = None
    for tf in ("M5", "M15", "H1", "H4", "D", "W", "MN"):
        bars = raw_tfs.get(tf, {}).get("bars") or []
        if bars:
            last_px = float(bars[-1]["close"])
            break

    report = {
        "symbol": "XAUUSD",
        "exchange": "OANDA",
        "symbol_full": "OANDA:XAUUSD",
        "timeframes": {},
        "live_quote": {
            "success": True,
            "last": last_px,
            "source": src_label,
            "fetched_at": fetched_at,
            "fetched_at_iso": datetime.fromtimestamp(fetched_at, tz=timezone.utc).isoformat() if fetched_at else None,
        },
        "source": f"cache:{RAW.name} (Yahoo Finance GC=F proxy for XAUUSD) · "
                  f"bar_time={datetime.fromtimestamp(fetched_at, tz=timezone.utc).isoformat() if fetched_at else 'unknown'}",
    }

    for tf_name in TF_ORDER:
        tfd = raw_tfs.get(tf_name) or {}
        bars = tfd.get("bars") or []
        if len(bars) < 30:
            print(f"  {tf_name}: skipped (only {len(bars)} bars)")
            continue

        opens  = [b["open"]  for b in bars]
        highs  = [b["high"]  for b in bars]
        lows   = [b["low"]   for b in bars]
        closes = [b["close"] for b in bars]
        vols   = [b.get("volume", 0) or 0 for b in bars]

        sh, sl = kernels.swing_pivots(closes, highs, lows, left=2, right=2)
        fvg_bull, fvg_bear = kernels.fvg(opens, highs, lows, closes)
        ob_bull, ob_bear = kernels.order_blocks(opens, highs, lows, closes, sh, sl)
        bos_up, bos_dn = kernels.bos(closes, highs, lows, sh, sl)
        liq = kernels.liquidity_pools(highs, lows, sh, sl)
        hvn, lvn = kernels.volume_nodes(opens, highs, lows, closes, vols, bins=24)
        sr = sr_from_bars(bars, ref=closes[-1])

        # Last-60 range (period high/low of most recent 60 bars)
        win = bars[-60:] if len(bars) >= 60 else bars
        rng = [round(min(b["low"] for b in win), 3),
               round(max(b["high"] for b in win), 3)]

        report["timeframes"][tf_name] = {
            "trend": trend_from_emas_and_swings(bars),
            "last": round(closes[-1], 3),
            "range_60": rng,
            "high_all": round(max(highs), 3),
            "low_all": round(min(lows), 3),
            "resistance": sr["resistance"],
            "support": sr["support"],
            "bos_up": bos_up,
            "bos_dn": bos_dn,
            "fvg_bull": fvg_bull,
            "fvg_bear": fvg_bear,
            "ob_bull": ob_bull,
            "ob_bear": ob_bear,
            "liquidity": liq,
            "hvn": hvn,
            "lvn": lvn,
            "bars_count": len(bars),
            "interval": tfd.get("interval"),
        }
        print(
            f"  {tf_name}: trend={report['timeframes'][tf_name]['trend']} "
            f"last={closes[-1]:.2f} bars={len(bars)} "
            f"SR={len(sr['resistance'])}/{len(sr['support'])} "
            f"FVG={len(fvg_bull)}/{len(fvg_bear)} OB={len(ob_bull)}/{len(ob_bear)} "
            f"BOS={len(bos_up)}/{len(bos_dn)} liq={len(liq)}"
        )

    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"\nSAVED: {REPORT}  (last={last_px})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
