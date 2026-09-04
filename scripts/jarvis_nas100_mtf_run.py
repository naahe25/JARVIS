#!/usr/bin/env python3
"""
JARVIS NAS100 Multi-Timeframe Analysis Runner
=============================================
Consumes the live MTF JSON from data/market_mtf_report.json (after jarvis_market_nas100.py
has populated it) and produces:
  1. data/nas100_draw_commands.json   (TradingView MCP draw_shape commands)
  2. <Vault>/JARVIS/MarketAnalysis.md (Obsidian note)
  3. data/jarvis_strategy_inbox.json  (hand-off to JARVIS-STRATEGY)
  4. data/nas100_oneline.txt          (one-line MTF summary)

Trend symbols:
  ▲ bull-bos (price above last BOS↑)   ▼ bear-bos (price below last BOS↓)
  ▬ range                                ◆ mixed / structure break

Run:
  python scripts/jarvis_nas100_mtf_run.py
"""
from __future__ import annotations
import json, os, sys, datetime as dt
from pathlib import Path
from statistics import mean, median

ROOT = Path(r"C:/Users/NAAHE/Desktop/JARVIS")
REPORT = ROOT / "data" / "market_mtf_report.json"
DRAW_OUT = ROOT / "data" / "nas100_draw_commands.json"
INBOX_OUT = ROOT / "data" / "jarvis_strategy_inbox.json"
ONELINE_OUT = ROOT / "data" / "nas100_oneline.txt"

# Obsidian vault path (matches setup_obsidian.mjs logic)
VAULT = Path(os.environ.get("OBSIDIAN_VAULT_PATH")
             or os.environ.get("JARVIS_VAULT")
             or (Path.home() / "OneDrive" / "JARVIS-Vault")
             or (Path.home() / "Documents" / "JARVIS-Vault"))
OBS_NOTE = VAULT / "JARVIS" / "MarketAnalysis.md"

# Symbol mapping per TF (TradingView resolution strings used by chart_set_timeframe)
TF_TO_RES = {"MN": "1M", "W": "1W", "D": "1D", "H4": "240", "H1": "60",
             "M15": "15", "M5": "5"}
TF_ORDER = ["MN", "W", "D", "H4", "H1", "M15", "M5"]

# ──────────────────────────────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────────────────────────────
def classify_state(tf: dict) -> str:
    """Classify a timeframe into one of:
        bull-bos  (last > last BOS↑),  bear-bos (last < last BOS↓),
        range     (between BOS↑ and BOS↓),  mixed (conflict)."""
    last = tf.get("last") or 0
    bos_up = tf.get("bos_up") or []
    bos_dn = tf.get("bos_dn") or []
    last_up = max((b["level"] for b in bos_up), default=None)
    last_dn = max((b["level"] for b in bos_dn), default=None)  # most recent dn
    # Latest by bar index, not level
    if bos_up:
        last_up = max(bos_up, key=lambda b: b["at"])["level"]
    if bos_dn:
        last_dn = max(bos_dn, key=lambda b: b["at"])["level"]

    if last_up is not None and (last_dn is None or last > last_up):
        return "bull-bos"
    if last_dn is not None and (last_up is None or last < last_dn):
        return "bear-bos"
    if last_up is not None and last_dn is not None and last_dn < last < last_up:
        return "range"
    return "mixed"


STATE_GLYPH = {
    "bull-bos": "▲", "bear-bos": "▼", "range": "▬", "mixed": "◆",
}
BOS_GLYPH = {
    "bull-bos": "↑BOS", "bear-bos": "↓BOS", "range": "↑BOS", "mixed": "·BOS",
}


def near_levels(tf: dict, last: float, n: int = 2) -> dict:
    """Pick the n closest S/R levels (both directions) to current price."""
    all_levels = []
    for r in tf.get("resistance") or []:
        all_levels.append(("R", float(r)))
    for s in tf.get("support") or []:
        all_levels.append(("S", float(s)))
    if not all_levels:
        return {"above": [], "below": []}
    all_levels.sort(key=lambda x: abs(x[1] - last))
    above = sorted([lvl for lvl in all_levels if lvl[1] >= last],
                   key=lambda x: x[1])[:n]
    below = sorted([lvl for lvl in all_levels if lvl[1] < last],
                   key=lambda x: x[1], reverse=True)[:n]
    return {"above": above, "below": below}


# ──────────────────────────────────────────────────────────────────────────────
# 1. Load + per-TF classify
# ──────────────────────────────────────────────────────────────────────────────
data = json.loads(REPORT.read_text(encoding="utf-8"))
symbol = data["symbol_full"]
tfs = data["timeframes"]
last_px = data["live_quote"]["last"]

per_tf = {}
states = {}
for tf_name in TF_ORDER:
    tf = tfs[tf_name]
    state = classify_state(tf)
    states[tf_name] = state
    nearest = near_levels(tf, last_px)
    last_bos_up = max(tf.get("bos_up") or [], key=lambda b: b["at"], default=None)
    last_bos_dn = max(tf.get("bos_dn") or [], key=lambda b: b["at"], default=None)
    last_fvg_bull = (tf.get("fvg_bull") or [])[-1] if tf.get("fvg_bull") else None
    last_fvg_bear = (tf.get("fvg_bear") or [])[-1] if tf.get("fvg_bear") else None
    last_ob_bull = (tf.get("ob_bull") or [])[-1] if tf.get("ob_bull") else None
    last_ob_bear = (tf.get("ob_bear") or [])[-1] if tf.get("ob_bear") else None
    bsl = next((l["price"] for l in reversed(tf.get("liquidity") or [])
                if l["type"] == "BSL"), None)
    ssl = next((l["price"] for l in reversed(tf.get("liquidity") or [])
                if l["type"] == "SSL"), None)

    per_tf[tf_name] = {
        "trend": tf["trend"],
        "state": state,
        "last": tf["last"],
        "range": tf.get("range_60", []),
        "hvn": tf.get("hvn"),
        "lvn": tf.get("lvn"),
        "nearest": nearest,
        "last_bos_up": last_bos_up,
        "last_bos_dn": last_bos_dn,
        "last_fvg_bull": last_fvg_bull,
        "last_fvg_bear": last_fvg_bear,
        "last_ob_bull": last_ob_bull,
        "last_ob_bear": last_ob_bear,
        "bsl": bsl,
        "ssl": ssl,
        "sr_count": (len(tf.get("resistance") or []),
                     len(tf.get("support") or [])),
        "fvg_count": (len(tf.get("fvg_bull") or []),
                      len(tf.get("fvg_bear") or [])),
        "ob_count": (len(tf.get("ob_bull") or []),
                     len(tf.get("ob_bear") or [])),
        "bos_count": (len(tf.get("bos_up") or []),
                      len(tf.get("bos_dn") or [])),
        "liquidity_count": (
            sum(1 for l in (tf.get("liquidity") or []) if l["type"] == "EQH"),
            sum(1 for l in (tf.get("liquidity") or []) if l["type"] == "EQL"),
            sum(1 for l in (tf.get("liquidity") or []) if l["type"] == "BSL"),
            sum(1 for l in (tf.get("liquidity") or []) if l["type"] == "SSL"),
        ),
    }

# ──────────────────────────────────────────────────────────────────────────────
# 2. HTF / LTF bias aggregation
# ──────────────────────────────────────────────────────────────────────────────
HTF = ["MN", "W", "D"]   # higher timeframe trio
LTF = ["M15", "M5"]      # execution timeframes

def bias_from(states_subset):
    bull = sum(1 for s in states_subset if s in ("bull-bos",))
    bear = sum(1 for s in states_subset if s in ("bear-bos",))
    if bull > bear:
        return "BULL"
    if bear > bull:
        return "BEAR"
    return "NEUTRAL"

htf_bias = bias_from([states[t] for t in HTF])
ltf_bias = bias_from([states[t] for t in LTF])
# overall confluence
aligned = (htf_bias == ltf_bias) and htf_bias != "NEUTRAL"
confluence = "ALIGNED" if aligned else "DIVERGENT"
bias_for_strategy = htf_bias if htf_bias != "NEUTRAL" else ltf_bias

# ──────────────────────────────────────────────────────────────────────────────
# 3. Build draw commands (TradingView MCP shape)
# ──────────────────────────────────────────────────────────────────────────────
def line(price: float, label: str, color: str, lw: int = 2, style: int = 0) -> dict:
    """Solid (0) / dashed (2) horizontal line for MCP draw_shape."""
    return {
        "tool": "draw_shape",
        "args": {
            "shape": "horizontal_line",
            "point": {"time": 0, "price": float(price)},
            "options": {
                "linecolor": color,
                "linewidth": lw,
                "linestyle": style,
                "showLabel": True,
                "textColor": color,
            },
            "text": label,
        },
    }


def rectangle(p1_price: float, p2_price: float, label: str, color: str) -> dict:
    """Zone box from price level p1 to p2 (start point at price1, point2 at price2)."""
    return {
        "tool": "draw_shape",
        "args": {
            "shape": "rectangle",
            "point": {"time": 0, "price": float(p1_price)},
            "point2": {"time": 0, "price": float(p2_price)},
            "options": {
                "fillColor": color,
                "linecolor": color,
                "linewidth": 1,
                "fillTransparency": 80,
                "showLabel": True,
                "textColor": color,
            },
            "text": label,
        },
    }


# Aggregate key levels from HTF (MN, W, D) and LTF (M5) for the chart.
GREEN = "#22c55e"   # support / demand / bullish OB
RED   = "#ef4444"   # resistance / supply / bearish OB
AMBER = "#f59e0b"   # liquidity (BSL/SSL)
BLUE  = "#3b82f6"   # BOS marker
PURPLE = "#a855f7"  # FVG
GREY  = "#9ca3af"   # HVN / LVN

cmds = [{"tool": "draw_clear", "args": {}}]

# --- HTF supply / demand zones (drawn as thin rectangles)
for tf_name in HTF:
    tf = per_tf[tf_name]
    if tf["last_ob_bear"]:
        ob = tf["last_ob_bear"]
        cmds.append(rectangle(ob["high"], ob["low"],
                              f"{tf_name} Bear OB {ob['high']:.1f}-{ob['low']:.1f}",
                              RED))
    if tf["last_ob_bull"]:
        ob = tf["last_ob_bull"]
        cmds.append(rectangle(ob["high"], ob["low"],
                              f"{tf_name} Bull OB {ob['high']:.1f}-{ob['low']:.1f}",
                              GREEN))

# --- HTF S/R levels (horizontal lines)
for tf_name in HTF:
    tf = tfs[tf_name]
    for r in (tf.get("resistance") or [])[:3]:
        cmds.append(line(r, f"{tf_name} R {r}", RED, lw=2, style=2))
    for s in (tf.get("support") or [])[:3]:
        cmds.append(line(s, f"{tf_name} S {s}", GREEN, lw=2, style=2))

# --- HTF FVGs (last one per TF)
for tf_name in HTF:
    tf = per_tf[tf_name]
    if tf["last_fvg_bull"]:
        f = tf["last_fvg_bull"]
        cmds.append(rectangle(f["high"], f["low"],
                              f"{tf_name} Bull FVG {f['high']:.1f}-{f['low']:.1f}",
                              PURPLE))
    if tf["last_fvg_bear"]:
        f = tf["last_fvg_bear"]
        cmds.append(rectangle(f["high"], f["low"],
                              f"{tf_name} Bear FVG {f['high']:.1f}-{f['low']:.1f}",
                              PURPLE))

# --- HTF liquidity pools (BSL / SSL)
for tf_name in HTF:
    tf = per_tf[tf_name]
    if tf["bsl"]:
        cmds.append(line(tf["bsl"], f"{tf_name} BSL {tf['bsl']}", AMBER, lw=3))
    if tf["ssl"]:
        cmds.append(line(tf["ssl"], f"{tf_name} SSL {tf['ssl']}", AMBER, lw=3))

# --- HTF volume nodes (HVN / LVN)
for tf_name in HTF:
    tf = per_tf[tf_name]
    if tf["hvn"] is not None:
        cmds.append(line(tf["hvn"], f"{tf_name} HVN {tf['hvn']:.1f}", GREY, lw=1, style=3))
    if tf["lvn"] is not None:
        cmds.append(line(tf["lvn"], f"{tf_name} LVN {tf['lvn']:.1f}", GREY, lw=1, style=3))

# --- LTF execution levels (M15 + M5)
for tf_name in LTF:
    tf = tfs[tf_name]
    for r in (tf.get("resistance") or [])[:2]:
        cmds.append(line(r, f"{tf_name} R {r}", RED, lw=2))
    for s in (tf.get("support") or [])[:2]:
        cmds.append(line(s, f"{tf_name} S {s}", GREEN, lw=2))

for tf_name in LTF:
    tf = per_tf[tf_name]
    if tf["bsl"]:
        cmds.append(line(tf["bsl"], f"{tf_name} BSL {tf['bsl']}", AMBER, lw=3))
    if tf["ssl"]:
        cmds.append(line(tf["ssl"], f"{tf_name} SSL {tf['ssl']}", AMBER, lw=3))
    if tf["last_bos_up"]:
        cmds.append(line(tf["last_bos_up"]["level"],
                         f"{tf_name} BOS↑ {tf['last_bos_up']['level']:.1f}",
                         BLUE, lw=2, style=2))
    if tf["last_bos_dn"]:
        cmds.append(line(tf["last_bos_dn"]["level"],
                         f"{tf_name} BOS↓ {tf['last_bos_dn']['level']:.1f}",
                         BLUE, lw=2, style=2))

# --- Current price marker
cmds.append(line(last_px, f"LAST {last_px}", "#ffffff", lw=2))

DRAW_OUT.write_text(json.dumps({
    "symbol": symbol,
    "tf": "M5",
    "generated_at": dt.datetime.utcnow().isoformat() + "Z",
    "source": str(REPORT.relative_to(ROOT)),
    "last_price": last_px,
    "bias": bias_for_strategy,
    "confluence": confluence,
    "command_count": len(cmds),
    "commands": cmds,
}, indent=2), encoding="utf-8")

# ──────────────────────────────────────────────────────────────────────────────
# 4. Obsidian Markdown note
# ──────────────────────────────────────────────────────────────────────────────
def fmt_num(x, prec=2):
    return f"{x:,.{prec}f}" if isinstance(x, (int, float)) else str(x)


def trend_cell(tf_name, info):
    g = STATE_GLYPH[info["state"]]
    b = BOS_GLYPH[info["state"]]
    return f"{g}/{b}"


lines_md = []
ts_now = dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
lines_md.append(f"# JARVIS/MarketAnalysis — {symbol} MTF")
lines_md.append("> Generated " + ts_now +
                " by JARVIS-MARKET · symbol **" + symbol + "** · last = **" +
                fmt_num(last_px) + "**")
lines_md.append("")

# One-line summary
oneliner = (f"{symbol} MTF: MN=" + STATE_GLYPH[states['MN']] + "/" +
            BOS_GLYPH[states['MN']] + " · W=" + STATE_GLYPH[states['W']] + "/" +
            BOS_GLYPH[states['W']] + " · D=" + STATE_GLYPH[states['D']] + "/" +
            BOS_GLYPH[states['D']] + " · H4=" + STATE_GLYPH[states['H4']] + "/" +
            BOS_GLYPH[states['H4']] + " · H1=" + STATE_GLYPH[states['H1']] + "/" +
            BOS_GLYPH[states['H1']] + " · M15=" + STATE_GLYPH[states['M15']] + "/" +
            BOS_GLYPH[states['M15']] + " · M5=" + STATE_GLYPH[states['M5']] + "/" +
            BOS_GLYPH[states['M5']] + f"; HTF bias = **{htf_bias}**, last = **{fmt_num(last_px)}**.")
lines_md.append("## One-line summary")
lines_md.append(oneliner)
lines_md.append("")

# Summary table
lines_md.append("## Per-timeframe structure")
lines_md.append("| TF | Trend | State | Last | Range (60) | "
                "S/R levels | FVGs | OBs | BOS | Liquidity (EQH/EQL/BSL/SSL) |")
lines_md.append("|----|-------|-------|------|------------|"
                "------------|------|-----|-----|---------------------------|")
for tf_name in TF_ORDER:
    info = per_tf[tf_name]
    sr_levels = tfs[tf_name]
    sr_text = ""
    if sr_levels.get("resistance"):
        sr_text += "R " + ", ".join(fmt_num(r) for r in sr_levels["resistance"][:3])
    if sr_levels.get("support"):
        if sr_text:
            sr_text += " · "
        sr_text += "S " + ", ".join(fmt_num(s) for s in sr_levels["support"][:3])
    rng = info["range"]
    rng_text = f"{fmt_num(rng[0])}–{fmt_num(rng[1])}" if len(rng) == 2 else "—"
    liq = info["liquidity_count"]
    lines_md.append(
        f"| {tf_name} | {info['trend']} | {trend_cell(tf_name, info)} | "
        f"{fmt_num(info['last'])} | {rng_text} | "
        f"{sr_text or '—'} | "
        f"{info['fvg_count'][0]}↑/{info['fvg_count'][1]}↓ | "
        f"{info['ob_count'][0]}↑/{info['ob_count'][1]}↓ | "
        f"{info['bos_count'][0]}↑/{info['bos_count'][1]}↓ | "
        f"{liq[0]}/{liq[1]}/{liq[2]}/{liq[3]} |"
    )
lines_md.append("")

# HTF / LTF bias verdict
lines_md.append("## Bias verdict")
lines_md.append(f"- **HTF bias** (MN/W/D): **{htf_bias}** "
                f"({', '.join(states[t] for t in HTF)})")
lines_md.append(f"- **LTF bias** (M15/M5): **{ltf_bias}** "
                f"({', '.join(states[t] for t in LTF)})")
lines_md.append(f"- **Confluence**: **{confluence}**")
lines_md.append(f"- **Bias for strategy**: **{bias_for_strategy}**")
lines_md.append("")

# Per-TF deep dive
lines_md.append("## Per-timeframe deep dive")
for tf_name in TF_ORDER:
    info = per_tf[tf_name]
    lines_md.append("")
    lines_md.append(f"### {tf_name} ({info['trend']}, {info['state']})")
    lines_md.append(f"- Last: **{fmt_num(info['last'])}** · "
                    f"Range(60): "
                    + (f"{fmt_num(info['range'][0])}–{fmt_num(info['range'][1])}"
                       if len(info['range']) == 2 else "—"))
    if info["hvn"] is not None or info["lvn"] is not None:
        lines_md.append(f"- Volume: HVN {fmt_num(info['hvn']) if info['hvn'] is not None else '—'}"
                        f" · LVN {fmt_num(info['lvn']) if info['lvn'] is not None else '—'}")
    if info["last_bos_up"]:
        lines_md.append(f"- Last BOS ↑: {fmt_num(info['last_bos_up']['level'])} "
                        f"(bar {info['last_bos_up']['at']})")
    if info["last_bos_dn"]:
        lines_md.append(f"- Last BOS ↓: {fmt_num(info['last_bos_dn']['level'])} "
                        f"(bar {info['last_bos_dn']['at']})")
    if info["bsl"]:
        lines_md.append(f"- BSL: **{fmt_num(info['bsl'])}**")
    if info["ssl"]:
        lines_md.append(f"- SSL: **{fmt_num(info['ssl'])}**")
    if info["last_ob_bull"]:
        ob = info["last_ob_bull"]
        lines_md.append(f"- Bull OB: {fmt_num(ob['high'])}–{fmt_num(ob['low'])}")
    if info["last_ob_bear"]:
        ob = info["last_ob_bear"]
        lines_md.append(f"- Bear OB: {fmt_num(ob['high'])}–{fmt_num(ob['low'])}")
    if info["last_fvg_bull"]:
        f = info["last_fvg_bull"]
        lines_md.append(f"- Bull FVG: {fmt_num(f['low'])}–{fmt_num(f['high'])}")
    if info["last_fvg_bear"]:
        f = info["last_fvg_bear"]
        lines_md.append(f"- Bear FVG: {fmt_num(f['high'])}–{fmt_num(f['low'])}")
    # nearest S/R to current price
    nr = info["nearest"]
    if nr["above"] or nr["below"]:
        ab = ", ".join(f"{k} {fmt_num(v)}" for k, v in nr["above"])
        be = ", ".join(f"{k} {fmt_num(v)}" for k, v in nr["below"])
        lines_md.append(f"- Nearest S/R to {fmt_num(last_px)}: "
                        f"above [{ab}] / below [{be}]")

lines_md.append("")
lines_md.append("## Draw commands")
lines_md.append(f"`{len(cmds)}` MCP `draw_shape` commands written to "
                f"`data/nas100_draw_commands.json`. Apply with "
                f"`node data/apply_nas100_draws.mjs`.")
lines_md.append("")
src_str = (data.get("source") or f"market_mtf_report.json (bar_time={data['live_quote']['time']})")
lines_md.append(f"_Source: `{REPORT.name}` · bar_time={data['live_quote']['time']}_")

OBS_NOTE.parent.mkdir(parents=True, exist_ok=True)
OBS_NOTE.write_text("\n".join(lines_md) + "\n", encoding="utf-8")

# ──────────────────────────────────────────────────────────────────────────────
# 5. Strategy inbox (hand-off to JARVIS-STRATEGY)
# ──────────────────────────────────────────────────────────────────────────────
m5 = tfs["M5"]
exec_levels = {
    "resistance": m5.get("resistance") or [],
    "support": m5.get("support") or [],
    "BSL": per_tf["M5"]["bsl"],
    "SSL": per_tf["M5"]["ssl"],
    "BOS_up_last": per_tf["M5"]["last_bos_up"],
    "BOS_dn_last": per_tf["M5"]["last_bos_dn"],
    "Bull_FVG_last": per_tf["M5"]["last_fvg_bull"],
    "Bear_FVG_last": per_tf["M5"]["last_fvg_bear"],
    "Bull_OB_last": per_tf["M5"]["last_ob_bull"],
    "Bear_OB_last": per_tf["M5"]["last_ob_bear"],
}

inbox = {
    "ts": ts_now,
    "symbol": symbol,
    "headline": oneliner,
    "htf_bias": htf_bias,
    "ltf_bias": ltf_bias,
    "confluence": confluence,
    "bias_for_strategy": bias_for_strategy,
    "last_price": last_px,
    "execution_levels_m5": exec_levels,
    "per_tf": {
        tf_name: {
            "trend": per_tf[tf_name]["trend"],
            "state": per_tf[tf_name]["state"],
            "last": per_tf[tf_name]["last"],
            "range": per_tf[tf_name]["range"],
            "bos_up": tfs[tf_name].get("bos_up") or [],
            "bos_dn": tfs[tf_name].get("bos_dn") or [],
            "fvg_bull": tfs[tf_name].get("fvg_bull") or [],
            "fvg_bear": tfs[tf_name].get("fvg_bear") or [],
            "ob_bull": tfs[tf_name].get("ob_bull") or [],
            "ob_bear": tfs[tf_name].get("ob_bear") or [],
            "resistance": tfs[tf_name].get("resistance") or [],
            "support": tfs[tf_name].get("support") or [],
            "liquidity": tfs[tf_name].get("liquidity") or [],
            "hvn": per_tf[tf_name]["hvn"],
            "lvn": per_tf[tf_name]["lvn"],
            "bars_count": tfs[tf_name].get("bars_count"),
        } for tf_name in TF_ORDER
    },
    "constraints": {
        "risk_per_trade": "≤2%",
        "rr_min": 1.5,
        "max_open": 3,
        "daily_loss_cap": "5%",
    },
    "obsidian_note": str(OBS_NOTE),
    "draw_commands_file": str(DRAW_OUT),
    "draw_command_count": len(cmds),
    "source": src_str,
}
INBOX_OUT.write_text(json.dumps(inbox, indent=2), encoding="utf-8")

# ──────────────────────────────────────────────────────────────────────────────
# 6. One-liner file
# ──────────────────────────────────────────────────────────────────────────────
ONELINE_OUT.write_text(
    f"{symbol} @ {fmt_num(last_px)} | "
    + " | ".join(f"{tf}:{STATE_GLYPH[states[tf]]}/{BOS_GLYPH[states[tf]]}"
                 for tf in TF_ORDER)
    + "\n", encoding="utf-8")

# ──────────────────────────────────────────────────────────────────────────────
# Print summary
# ──────────────────────────────────────────────────────────────────────────────
print("=" * 70)
print(f"Symbol: {symbol}  Last: {last_px}")
print(f"States: " + " | ".join(f"{tf}={states[tf]}" for tf in TF_ORDER))
print(f"HTF bias: {htf_bias}   LTF bias: {ltf_bias}   Confluence: {confluence}")
print(f"Bias for strategy: {bias_for_strategy}")
print(f"Draw commands: {len(cmds)} -> {DRAW_OUT}")
print(f"Obsidian note: {OBS_NOTE}")
print(f"Strategy inbox: {INBOX_OUT}")
print(f"One-liner: {ONELINE_OUT}")
print("=" * 70)
print("ONE-LINE:", oneliner)
