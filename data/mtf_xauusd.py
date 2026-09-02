"""
Multi-Timeframe Structure Analysis for XAUUSD (Gold).
Same engine as mtf_gbpjpy.py, tuned for gold (pips=0.10, larger lookback).
Outputs:
  - data/mtf_xauusd.json         (full structured report)
  - data/xauusd_draw_commands.json (TV MCP draw_shape commands for chart overlay)
"""
import json, os
from datetime import datetime, timezone
import numpy as np
import pandas as pd
import yfinance as yf

SYMBOL = "GC=F"            # Gold futures front-month (yfinance), tracks XAUUSD
ALT    = "XAUUSD=X"        # fallback
OUT_DIR = r"C:\Users\NAAHE\Desktop\JARVIS\data"
os.makedirs(OUT_DIR, exist_ok=True)

# XAUUSD-friendly pip = $0.10
PIP = 0.10
TF_SPECS = [
    ("MN", "1mo", "10y"),
    ("W",  "1wk", "5y"),
    ("D",  "1d",  "2y"),
    ("H4", "1h",  "730d"),
    ("H1", "1h",  "60d"),
    ("M15","15m", "60d"),
    ("M5", "5m",  "60d"),
]

def fetch(label, interval, period):
    for sym in (SYMBOL, ALT):
        try:
            df = yf.download(sym, interval=interval, period=period, progress=False, auto_adjust=False)
        except Exception:
            df = None
        if df is not None and not df.empty:
            if isinstance(df.columns, pd.MultiIndex):
                df.columns = [c[0] for c in df.columns]
            if label == "H4":
                agg = {"Open":"first","High":"max","Low":"min","Close":"last","Volume":"sum"}
                df = df.resample("4h").agg(agg).dropna()
            return df
    return df

def ema(s, n): return s.ewm(span=n, adjust=False).mean()

def find_pivots(h, l, left=2, right=2):
    n = len(h); sh=[]; sl=[]
    for i in range(left, n-right):
        wh = h.iloc[i-left:i+right+1]; wl = l.iloc[i-left:i+right+1]
        if h.iloc[i] >= wh.max(): sh.append((i, float(h.iloc[i])))
        if l.iloc[i] <= wl.min(): sl.append((i, float(l.iloc[i])))
    return sh, sl

def detect_trend(df, fast=20, slow=50):
    c = df["Close"].squeeze()
    e1 = ema(c, fast); e2 = ema(c, slow)
    slope_fast = float(e1.iloc[-1] - e1.iloc[-5])
    slope_slow = float(e2.iloc[-1] - e2.iloc[-10])
    if e1.iloc[-1] > e2.iloc[-1] and slope_fast > 0: bias = "BULLISH"
    elif e1.iloc[-1] < e2.iloc[-1] and slope_fast < 0: bias = "BEARISH"
    else: bias = "RANGING"
    return bias, float(e1.iloc[-1]), float(e2.iloc[-1]), slope_fast, slope_slow

def find_fvg(df):
    h = df["High"].squeeze(); l = df["Low"].squeeze()
    o = df["Open"].squeeze(); c = df["Close"].squeeze()
    n = len(df); bull=[]; bear=[]
    for i in range(2, n):
        body = abs(c.iloc[i]-o.iloc[i]); rng = h.iloc[i]-l.iloc[i]
        if rng == 0 or body/rng < 0.45: continue
        if l.iloc[i] > h.iloc[i-2]:
            bull.append({"bottom": float(h.iloc[i-2]), "top": float(l.iloc[i]),
                         "time": str(df.index[i])})
        if h.iloc[i] < l.iloc[i-2]:
            bear.append({"top": float(l.iloc[i-2]), "bottom": float(h.iloc[i]),
                         "time": str(df.index[i])})
    return bull[-5:], bear[-5:]

def find_order_blocks(df):
    h = df["High"].squeeze(); l = df["Low"].squeeze()
    o = df["Open"].squeeze(); c = df["Close"].squeeze()
    atr = pd.concat([h-l, (h-c.shift()).abs(), (l-c.shift()).abs()], axis=1).max(axis=1).rolling(14).mean()
    n = len(df); demand=[]; supply=[]
    for i in range(2, n-3):
        rng = atr.iloc[i]
        if pd.isna(rng) or rng <= 0: continue
        move = c.iloc[i+3] - c.iloc[i]
        if move > 1.5*rng and c.iloc[i] < o.iloc[i]:
            demand.append({"top": float(h.iloc[i]), "bottom": float(l.iloc[i]),
                           "time": str(df.index[i]), "kind":"demand"})
        if -move > 1.5*rng and c.iloc[i] > o.iloc[i]:
            supply.append({"top": float(h.iloc[i]), "bottom": float(l.iloc[i]),
                           "time": str(df.index[i]), "kind":"supply"})
    return demand[-5:], supply[-5:]

def detect_bos(df, sh, sl):
    close = float(df["Close"].squeeze().iloc[-1])
    last_sh = sh[-1][1] if sh else None
    last_sl = sl[-1][1] if sl else None
    bull = last_sh is not None and close > last_sh
    bear = last_sl is not None and close < last_sl
    return {"bullish_bos": bull, "bearish_bos": bear,
            "last_swing_high": last_sh, "last_swing_low": last_sl, "close": close}

def liquidity_pools(sh, sl, df, tol_dollars=1.0):
    pools = {"equal_highs":[], "equal_lows":[], "pdh":None, "pdl":None, "pwh":None, "pwl":None,
             "swing_highs":[], "swing_lows":[]}
    shp = [p for _,p in sh]; slp = [p for _,p in sl]
    for i,p in enumerate(shp):
        for q in shp[i+1:]:
            if abs(p-q) <= tol_dollars:
                pools["equal_highs"].append(round((p+q)/2, 2))
    for i,p in enumerate(slp):
        for q in slp[i+1:]:
            if abs(p-q) <= tol_dollars:
                pools["equal_lows"].append(round((p+q)/2, 2))
    if len(df) > 50:
        d = df.resample("1D").agg({"High":"max","Low":"min"}).dropna()
        if len(d) >= 2:
            pools["pdl"] = float(d["Low"].iloc[-2])
            pools["pdh"] = float(d["High"].iloc[-2])
    if len(df) > 200:
        w = df.resample("1W").agg({"High":"max","Low":"min"}).dropna()
        if len(w) >= 2:
            pools["pwl"] = float(w["Low"].iloc[-2])
            pools["pwh"] = float(w["High"].iloc[-2])
    pools["swing_highs"] = [round(p,2) for _,p in sh[-6:]]
    pools["swing_lows"]  = [round(p,2) for _,p in sl[-6:]]
    pools["equal_highs"] = sorted(set(pools["equal_highs"]))[-5:]
    pools["equal_lows"]  = sorted(set(pools["equal_lows"]))[-5:]
    return pools

def sr_zones(sh, sl, merge_dollars=2.0):
    tol = merge_dollars
    all_p = [(p,"R") for _,p in sh] + [(p,"S") for _,p in sl]
    all_p.sort(key=lambda x:x[0], reverse=True)
    zones = []
    for price, kind in all_p:
        placed = False
        for z in zones:
            if abs(z["price"]-price) <= tol:
                z["price"] = (z["price"]*z["touches"]+price)/(z["touches"]+1)
                z["touches"] += 1
                if z["kinds"] != kind: z["kinds"] = "S/R"
                placed = True; break
        if not placed:
            zones.append({"price": price, "touches": 1, "kinds": kind})
    zones.sort(key=lambda x: x["touches"], reverse=True)
    return zones[:6]

def volume_nodes(df, bins=40):
    if len(df) < 50: return {"poc":None,"vah":None,"val":None}
    sub = df.tail(120).copy()
    h = sub["High"].squeeze(); l = sub["Low"].squeeze()
    pmin = float(l.min()); pmax = float(h.max())
    if pmax == pmin: return {"poc":None,"vah":None,"val":None}
    edges = np.linspace(pmin, pmax, bins+1)
    vol = np.zeros(bins)
    v = sub["Volume"].squeeze()
    for i in range(len(sub)):
        mid = float((h.iloc[i]+l.iloc[i])/2)
        idx = min(bins-1, max(0, int((mid-pmin)/(pmax-pmin)*bins)))
        vol[idx] += float(v.iloc[i]) if v.iloc[i] > 0 else 1
    total = vol.sum()
    poc_idx = int(np.argmax(vol))
    poc = float((edges[poc_idx]+edges[poc_idx+1])/2)
    target = total*0.7; cum = vol[poc_idx]; lo=hi=poc_idx
    while cum < target and (lo>0 or hi<bins-1):
        if lo>0 and (hi>=bins-1 or vol[lo-1]<vol[hi+1]): lo-=1; cum+=vol[lo]
        elif hi<bins-1: hi+=1; cum+=vol[hi]
        else: break
    return {"poc": round(poc,2),
            "vah": round(float((edges[hi]+edges[hi+1])/2),2),
            "val": round(float((edges[lo]+edges[lo+1])/2),2)}

def analyze_one(label, interval, period):
    df = fetch(label, interval, period)
    if df is None or df.empty or len(df) < 30:
        return {"tf": label, "error": "insufficient data"}
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = [c[0] for c in df.columns]
    left = right = {"MN":2,"W":2,"D":2,"H4":3,"H1":3,"M15":4,"M5":5}[label]
    h = df["High"].squeeze(); l = df["Low"].squeeze()
    sh, sl = find_pivots(h, l, left=left, right=right)
    bias, ef, es, slope_f, slope_s = detect_trend(df)
    bull_fvg, bear_fvg = find_fvg(df)
    demand, supply = find_order_blocks(df)
    bos = detect_bos(df, sh, sl)
    pools = liquidity_pools(sh, sl, df)
    zones = sr_zones(sh, sl)
    vn = volume_nodes(df)
    last_close = float(df["Close"].squeeze().iloc[-1])
    last_ts = str(df.index[-1])
    return {
        "tf": label, "last_close": round(last_close, 2), "last_bar_time": last_ts,
        "trend": {"bias": bias, "ema20": round(ef,2), "ema50": round(es,2),
                  "ema20_slope_5": round(slope_f,2), "ema50_slope_10": round(slope_s,2)},
        "bos": {**bos, "last_swing_high": round(bos["last_swing_high"],2) if bos["last_swing_high"] else None,
                 "last_swing_low":  round(bos["last_swing_low"],2)  if bos["last_swing_low"]  else None,
                 "close": round(bos["close"],2)},
        "swing_highs": [{"time": str(df.index[i]), "price": round(p,2)} for i,p in sh[-6:]],
        "swing_lows":  [{"time": str(df.index[i]), "price": round(p,2)} for i,p in sl[-6:]],
        "sr_zones": [{"price": round(z["price"],2), "touches": z["touches"], "kinds": z["kinds"]} for z in zones],
        "fvg_bullish": bull_fvg, "fvg_bearish": bear_fvg,
        "order_blocks_demand": demand, "order_blocks_supply": supply,
        "liquidity": pools, "volume_profile": vn,
        "range_high_60": round(float(h.tail(60).max()), 2),
        "range_low_60":  round(float(l.tail(60).min()), 2),
    }

def build_draw_commands(report):
    """Convert report into a flat list of TV MCP draw_shape commands (price-level horizontals + boxes)."""
    cmds = []
    seq = [0]
    def add(kind, payload):
        seq[0]+=1
        cmds.append({"id": f"xau_{seq[0]:03d}", "tool":"draw_shape", "args": {"shape": kind, **payload}})

    # S/R horizontal lines from D + H4
    for tf in ("D","H4","H1"):
        r = report["timeframes"].get(tf, {})
        for z in r.get("sr_zones", []):
            add("horizontal_line", {"price": z["price"],
                "options": {"text": f"{tf} {z['kinds']} ({z['touches']}x) ${z['price']}",
                            "color": "#FFD700" if z['kinds']=='R' else ("#9CA3AF" if z['kinds']=='S' else "#67e8f9"),
                            "linestyle":"dashed","linewidth":1}})
    # Liquidity equal highs/lows + session extremes
    for tf in ("D","H4"):
        r = report["timeframes"].get(tf, {})
        L = r.get("liquidity", {})
        for p in L.get("equal_highs", []):
            add("horizontal_line", {"price": p, "options":{"text":f"EQH {tf} ${p}","color":"#ef4444","linestyle":"dotted","linewidth":2}})
        for p in L.get("equal_lows", []):
            add("horizontal_line", {"price": p, "options":{"text":f"EQL {tf} ${p}","color":"#22c55e","linestyle":"dotted","linewidth":2}})
        for k,col in (("pdh","#f97316"),("pdl","#f97316"),("pwh","#a78bfa"),("pwl","#a78bfa")):
            if L.get(k) is not None:
                add("horizontal_line", {"price": L[k], "options":{"text":f"{k.upper()} ${L[k]}","color":col,"linestyle":"solid","linewidth":1}})
    # FVG boxes (recent, D + H4 + H1)
    for tf,col_b,col_br in (("D","#1d4ed855","#1d4ed8"),("H4","#0e749055","#0e7490"),("H1","#0369a155","#0369a1")):
        r = report["timeframes"].get(tf, {})
        for f in r.get("fvg_bullish", [])[-2:]:
            add("rectangle", {"point":{"time": f["time"],"price": f["bottom"]},
                              "point2":{"price": f["top"]},
                              "options":{"text":f"Bull FVG {tf}","color":col_b,"borderColor":col_br,"fill":True}})
        for f in r.get("fvg_bearish", [])[-2:]:
            add("rectangle", {"point":{"time": f["time"],"price": f["bottom"]},
                              "point2":{"price": f["top"]},
                              "options":{"text":f"Bear FVG {tf}","color":"#7f1d1d55","borderColor":"#dc2626","fill":True}})
    # Order blocks
    for tf in ("D","H4","H1"):
        r = report["timeframes"].get(tf, {})
        for o in r.get("order_blocks_demand", [])[-2:]:
            add("rectangle", {"point":{"time": o["time"],"price": o["bottom"]},
                              "point2":{"price": o["top"]},
                              "options":{"text":f"Demand OB {tf}","color":"#14532d66","borderColor":"#22c55e","fill":True}})
        for o in r.get("order_blocks_supply", [])[-2:]:
            add("rectangle", {"point":{"time": o["time"],"price": o["bottom"]},
                              "point2":{"price": o["top"]},
                              "options":{"text":f"Supply OB {tf}","color":"#7f1d1d66","borderColor":"#ef4444","fill":True}})
    # POC / VAH / VAL on D
    d = report["timeframes"].get("D", {})
    vn = d.get("volume_profile", {})
    for k,col,lab in (("poc","#eab308","POC"),("vah","#3b82f6","VAH"),("val","#3b82f6","VAL")):
        if vn.get(k) is not None:
            add("horizontal_line", {"price": vn[k], "options":{"text":f"D {lab} ${vn[k]}","color":col,"linestyle":"dashed","linewidth":2}})
    # Swing high/low dots
    for tf in ("D","H4"):
        r = report["timeframes"].get(tf, {})
        for s in r.get("swing_highs", []):
            add("text", {"point":{"time":s["time"],"price":s["price"]},
                         "options":{"text":f"SH {tf} ${s['price']}","color":"#ef4444"}})
        for s in r.get("swing_lows", []):
            add("text", {"point":{"time":s["time"],"price":s["price"]},
                         "options":{"text":f"SL {tf} ${s['price']}","color":"#22c55e"}})
    return cmds

def one_line_summary(report):
    """Produce a single-line multi-TF structure summary."""
    parts = []
    for tf in ("MN","W","D","H4","H1","M15","M5"):
        r = report["timeframes"].get(tf, {})
        if "error" in r: parts.append(f"{tf}=ERR"); continue
        b = r["trend"]["bias"]  # BULLISH / BEARISH / RANGING
        code = "▲" if b == "BULLISH" else ("▼" if b == "BEARISH" else "▬")
        bos = r["bos"]
        bos_t = ("↑BOS" if bos["bullish_bos"] else ("↓BOS" if bos["bearish_bos"] else "—"))
        parts.append(f"{tf}:{code}/{bos_t}")
    last = report["timeframes"]["D"]["last_close"] if "D" in report["timeframes"] else "?"
    return f"XAUUSD @ ${last} | " + " | ".join(parts)

def main():
    report = {"symbol":"XAUUSD","source":"yfinance GC=F",
              "generated_utc": datetime.now(timezone.utc).isoformat(),
              "timeframes":{}}
    for label, interval, period in TF_SPECS:
        try:
            r = analyze_one(label, interval, period)
            report["timeframes"][label] = r
            t = r.get("trend",{}); b = r.get("bos",{})
            print(f"[{label:>3}] bias={t.get('bias','?'):<8} close={r.get('last_close','?'):>7} "
                  f"EMA20={t.get('ema20','?'):>7} BOS↑={b.get('bullish_bos')} BOS↓={b.get('bearish_bos')} "
                  f"SH={b.get('last_swing_high')} SL={b.get('last_swing_low')}")
        except Exception as e:
            report["timeframes"][label] = {"tf":label, "error": str(e)}
            print(f"[{label}] ERROR: {e}")

    # Save JSON
    jpath = os.path.join(OUT_DIR, "mtf_xauusd.json")
    with open(jpath, "w") as f: json.dump(report, f, indent=2, default=str)
    print(f"\nReport -> {jpath}")

    # Draw commands
    cmds = build_draw_commands(report)
    cpath = os.path.join(OUT_DIR, "xauusd_draw_commands.json")
    with open(cpath, "w") as f: json.dump(cmds, f, indent=2, default=str)
    print(f"Draw commands ({len(cmds)}) -> {cpath}")

    # One-liner
    summary = one_line_summary(report)
    spath = os.path.join(OUT_DIR, "xauusd_oneline.txt")
    with open(spath, "w") as f: f.write(summary)
    print(f"\nOne-line summary:\n  {summary}\n  -> {spath}")

if __name__ == "__main__":
    main()
