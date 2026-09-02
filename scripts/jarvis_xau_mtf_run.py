"""
Driver: run JARVIS-MARKET MTF analysis on cached _xau_mtf_raw.json
which uses schema {"timeframes": {TF: {..., "bars": [ohlcv, ...]}}}.
Imports math kernels from jarvis_market_mtf_offline, then writes:
  - data/market_mtf_report.json
  - data/jarvis_strategy_inbox.json
  - data/xauusd_draw_commands.json   (MCP commands to apply next live run)
  - OneDrive/JARVIS-Vault/JARVIS/MarketAnalysis.md
  - OneDrive/JARVIS-Vault/JARVIS/Strategies.md  (handoff section appended)
  - data/xauusd_oneline.txt
"""
import sys, os, json, time
sys.path.insert(0, r"C:\Users\NAAHE\Desktop\JARVIS\scripts")

# Reuse all kernels from the offline analyzer
from jarvis_market_mtf_offline import (
    trend_from_emas_and_swings, fvgs, order_blocks, bos, sr_levels,
    liquidity_pools, volume_profile, fmt_sr, fmt_liq, render_markdown,
    render_strategy_handoff, TIMEFRAMES, SYMBOL_FULL,
)

ROOT = r"C:\Users\NAAHE\Desktop\JARVIS"
RAW_JSON    = os.path.join(ROOT, "_xau_mtf_raw.json")
DATA_JSON   = os.path.join(ROOT, "data", "market_mtf_report.json")
DRAW_JSON   = os.path.join(ROOT, "data", "xauusd_draw_commands.json")
INBOX_JSON  = os.path.join(ROOT, "data", "jarvis_strategy_inbox.json")
ONELINE_TXT = os.path.join(ROOT, "data", "xauusd_oneline.txt")
OBS_VAULT   = r"C:/Users/NAAHE/OneDrive/JARVIS-Vault"
MARKET_MD   = os.path.join(OBS_VAULT, "JARVIS", "MarketAnalysis.md")
STRATEGY_MD = os.path.join(OBS_VAULT, "JARVIS", "Strategies.md")


def normalize_bars(raw_bars):
    out = []
    for b in raw_bars:
        try:
            out.append({
                "open":  float(b["open"]),
                "high":  float(b["high"]),
                "low":   float(b["low"]),
                "close": float(b["close"]),
                "vol":   float(b.get("volume", 1) or 1),
            })
        except Exception:
            continue
    return out


def main():
    if not os.path.exists(RAW_JSON):
        print(f"ERR: no cache at {RAW_JSON}", file=sys.stderr)
        sys.exit(1)

    raw = json.load(open(RAW_JSON, "r", encoding="utf-8"))
    tfs_in = raw.get("timeframes", {})
    last_bar_time = max(
        (tfs_in[lab]["bars"][-1]["time"] for lab, _ in TIMEFRAMES if lab in tfs_in and tfs_in[lab].get("bars")),
        default=None,
    )
    last_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(last_bar_time)) if last_bar_time else "n/a"

    report = {
        "symbol": "XAUUSD",
        "exchange": "OANDA",
        "symbol_full": SYMBOL_FULL,
        "timeframes": {},
        "live_quote": {},
        "source": f"cached _xau_mtf_raw.json (bar_time={last_iso})",
    }

    for label, _ in TIMEFRAMES:
        node = tfs_in.get(label)
        if not node:
            print(f"  {label}: missing in cache, skipping", flush=True)
            continue
        bars = normalize_bars(node.get("bars", []))
        if len(bars) < 10:
            print(f"  {label}: too few bars ({len(bars)})", flush=True)
            continue

        rng_lo = node.get("low")  or min(b["low"]  for b in bars[-60:])
        rng_hi = node.get("high") or max(b["high"] for b in bars[-60:])
        last_close = bars[-1]["close"]

        trend = trend_from_emas_and_swings(bars)
        sr    = sr_levels(bars)
        fb, fg = fvgs(bars)
        ob_bull, ob_bear = order_blocks(bars)
        bos_up, bos_dn = bos(bars)
        liq = liquidity_pools(bars)
        hvn, lvn = volume_profile(bars)

        report["timeframes"][label] = {
            "trend": trend,
            "last": round(last_close, 3),
            "range_60": [round(rng_lo, 3), round(rng_hi, 3)],
            "resistance": [round(x, 3) for x in sr["resistance"]],
            "support":    [round(x, 3) for x in sr["support"]],
            "fvg_bull": fb, "fvg_bear": fg,
            "ob_bull":  ob_bull, "ob_bear": ob_bear,
            "bos_up":   bos_up,   "bos_dn": bos_dn,
            "liquidity": liq,
            "hvn": hvn, "lvn": lvn,
            "bars_count": len(bars),
        }
        print(
            f"  {label}: trend={trend} last={last_close:.2f} "
            f"FVG {len(fb)}/{len(fg)} OB {len(ob_bull)}/{len(ob_bear)} "
            f"BOS {len(bos_up)}/{len(bos_dn)} liq={len(liq)}",
            flush=True,
        )

    # live_quote: synthesize from M5
    if "M5" in report["timeframes"]:
        m5 = report["timeframes"]["M5"]
        report["live_quote"] = {"symbol": SYMBOL_FULL, "last": m5["last"]}

    os.makedirs(os.path.dirname(DATA_JSON), exist_ok=True)
    with open(DATA_JSON, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, default=str)
    print(f"\nSAVED: {DATA_JSON}")

    # Markdown + one-liner
    md, summary = render_markdown(report)
    os.makedirs(os.path.dirname(MARKET_MD), exist_ok=True)
    with open(MARKET_MD, "w", encoding="utf-8") as f:
        f.write(md)
    print(f"SAVED: {MARKET_MD}")

    # Strategy handoff (markdown append)
    handoff = render_strategy_handoff(report, summary)
    with open(STRATEGY_MD, "a", encoding="utf-8") as f:
        f.write(handoff)
    print(f"APPENDED: {STRATEGY_MD}")

    # Strategy inbox JSON
    tfs = report["timeframes"]
    htf_biases = [tfs[l]["trend"] for l in ("MN", "W", "D") if l in tfs]
    bull = htf_biases.count("BULL"); bear = htf_biases.count("BEAR")
    htf_bias = "BULL" if bull > bear else ("BEAR" if bear > bull else "RANGE")
    ltf_biases = [tfs[l]["trend"] for l in ("H4", "H1", "M15", "M5") if l in tfs]
    lb = ltf_biases.count("BULL"); lbe = ltf_biases.count("BEAR")
    ltf_bias = "BULL" if lb > lbe else ("BEAR" if lbe > lb else "RANGE")
    aligned = htf_bias == ltf_bias
    bias_for_strategy = htf_bias if aligned else ltf_bias

    m5 = tfs.get("M5", {})
    key_res = m5.get("resistance", [])[:2]
    key_sup = m5.get("support", [])[:2]
    bsl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "BSL"), None)
    ssl = next((p["price"] for p in m5.get("liquidity", []) if p["type"] == "SSL"), None)

    inbox = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "symbol": SYMBOL_FULL,
        "headline": summary,
        "htf_bias": htf_bias,
        "ltf_bias": ltf_bias,
        "confluence": "ALIGNED" if aligned else "DIVERGENT",
        "bias_for_strategy": bias_for_strategy,
        "last_price": m5.get("last"),
        "execution_levels_m5": {
            "resistance": key_res,
            "support": key_sup,
            "BSL": bsl,
            "SSL": ssl,
        },
        "per_tf": {
            lab: {
                "trend": tfs[lab]["trend"],
                "last":  tfs[lab]["last"],
                "range": tfs[lab]["range_60"],
                "bos_up": tfs[lab]["bos_up"],
                "bos_dn": tfs[lab]["bos_dn"],
                "fvg_bull": tfs[lab]["fvg_bull"],
                "fvg_bear": tfs[lab]["fvg_bear"],
                "ob_bull":  tfs[lab]["ob_bull"],
                "ob_bear":  tfs[lab]["ob_bear"],
                "liquidity": tfs[lab]["liquidity"],
                "hvn": tfs[lab]["hvn"], "lvn": tfs[lab]["lvn"],
            } for lab, _ in TIMEFRAMES if lab in tfs
        },
        "constraints": {"risk_per_trade": "≤2%", "rr_min": 1.5, "max_open": 3, "daily_loss_cap": "5%"},
        "obsidian_note": MARKET_MD,
        "draw_commands_file": DRAW_JSON,
        "source": report["source"],
    }
    with open(INBOX_JSON, "w", encoding="utf-8") as f:
        json.dump(inbox, f, indent=2, default=str)
    print(f"SAVED: {INBOX_JSON}")

    # Draw commands for next live MCP run
    cmds = [{"tool": "draw_clear", "args": {}}]
    # S/R
    for s in key_sup:
        cmds.append({
            "tool": "draw_shape",
            "args": {
                "shape": "horizontal_line",
                "point": {"time": 0, "price": s},
                "overrides": json.dumps({"linecolor": "#22c55e", "linewidth": 1, "linestyle": 2, "showLabel": True, "textColor": "#22c55e"}),
                "text": f"S {s}",
            }
        })
    for r in key_res:
        cmds.append({
            "tool": "draw_shape",
            "args": {
                "shape": "horizontal_line",
                "point": {"time": 0, "price": r},
                "overrides": json.dumps({"linecolor": "#ef4444", "linewidth": 1, "linestyle": 2, "showLabel": True, "textColor": "#ef4444"}),
                "text": f"R {r}",
            }
        })
    # Liquidity (purple)
    for p in m5.get("liquidity", [])[:8]:
        cmds.append({
            "tool": "draw_shape",
            "args": {
                "shape": "horizontal_line",
                "point": {"time": 0, "price": p["price"]},
                "overrides": json.dumps({"linecolor": "#a855f7", "linewidth": 1, "linestyle": 2, "showLabel": True, "textColor": "#a855f7"}),
                "text": f"{p['type']} {p['price']}",
            }
        })
    # BOS
    for b in m5.get("bos_up", []):
        cmds.append({
            "tool": "draw_shape",
            "args": {
                "shape": "horizontal_line",
                "point": {"time": 0, "price": b["level"]},
                "overrides": json.dumps({"linecolor": "#3b82f6", "linewidth": 2, "linestyle": 0, "showLabel": True, "textColor": "#3b82f6"}),
                "text": f"BOS↑ {b['level']}",
            }
        })
    for b in m5.get("bos_dn", []):
        cmds.append({
            "tool": "draw_shape",
            "args": {
                "shape": "horizontal_line",
                "point": {"time": 0, "price": b["level"]},
                "overrides": json.dumps({"linecolor": "#f97316", "linewidth": 2, "linestyle": 0, "showLabel": True, "textColor": "#f97316"}),
                "text": f"BOS↓ {b['level']}",
            }
        })
    with open(DRAW_JSON, "w", encoding="utf-8") as f:
        json.dump({"symbol": SYMBOL_FULL, "tf": "5", "commands": cmds}, f, indent=2)
    print(f"SAVED: {DRAW_JSON}  ({len(cmds)} MCP commands queued)")

    # Compact one-line
    def arrow(t):
        return {"BULL": "▲", "BEAR": "▼", "RANGE": "▬"}.get(t, "·")
    def bos_arrow(td):
        if td.get("bos_up"): return "↑BOS"
        if td.get("bos_dn"): return "↓BOS"
        return "—"
    compact = (
        f"XAUUSD @ ${m5.get('last')} | "
        + " | ".join(
            f"{lab}:{arrow(tfs[lab]['trend'])}/{bos_arrow(tfs[lab])}"
            for lab, _ in TIMEFRAMES if lab in tfs
        )
    )
    with open(ONELINE_TXT, "w", encoding="utf-8") as f:
        f.write(compact)
    print(f"SAVED: {ONELINE_TXT}")

    print("\n=== ONE-LINE ===")
    print(summary)
    print("\n=== COMPACT ===")
    print(compact)
    print(f"\n[draw] {len(cmds)} MCP draw commands queued in {DRAW_JSON}")
    print("[draw] Live MCP draw requires TradingView Desktop with CDP — not available in this CLI session.")
    print("[draw] Re-run scripts/apply_xauusd_draws.mjs from a session with TV Desktop open to apply.")


if __name__ == "__main__":
    main()