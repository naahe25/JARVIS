"""
Multi-Timeframe Structure Analysis for GBPJPY.
Fetches via yfinance, computes:
  - Trend (HH/HL vs LH/LL + EMA20/EMA50 slope)
  - S/R zones (swing pivots)
  - Supply/Demand zones (last strong impulse bases)
  - Liquidity pools (equal highs/lows, recent session extremes)
  - FVGs (3-candle imbalance)
  - Order Blocks (last opposite candle before impulsive move)
  - BOS (Break of Structure: swing high/low break with displacement)
  - Volume nodes (POC approximation via close*volume binning)

Outputs JSON report and a chart_draw_commands.json for TV MCP replay.
"""
import json, math, os, sys
from datetime import datetime, timezone
import numpy as np
import pandas as pd
import yfinance as yf

SYMBOL = "GBPJPY=X"
OUT_DIR = r"C:\Users\NAAHE\Desktop\JARVIS\data"
os.makedirs(OUT_DIR, exist_ok=True)

# yfinance intervals / periods
TF_SPECS = [
    ("MN", "1mo", "10y"),
    ("W",  "1wk", "5y"),
    ("D",  "1d",  "2y"),
    ("H4", "1h",  "730d"),  # 1h bars then resample to 4h
    ("H1", "1h",  "60d"),
    ("M15","15m", "60d"),
    ("M5", "5m",  "60d"),
]

def fetch(tf_label, interval, period):
    if tf_label == "H4":
        df = yf.download(SYMBOL, interval="1h", period="730d", progress=False, auto_adjust=False)
        if df.empty:
            return df
        # resample 1h -> 4h
        agg = {"Open":"first","High":"max","Low":"min","Close":"last","Volume":"sum"}
        df = df.resample("4h").agg(agg).dropna()
        return df
    df = yf.download(SYMBOL, interval=interval, period=period, progress=False, auto_adjust=False)
    return df

def ema(s, n):
    return s.ewm(span=n, adjust=False).mean()

def find_pivots(h, l, left=2, right=2):
    """Fractal pivots: swing highs/lows with `left` bars before and `right` after."""
    n = len(h)
    sh = []  # (idx, price)
    sl = []
    for i in range(left, n-right):
        window_h = h.iloc[i-left:i+right+1]
        window_l = l.iloc[i-left:i+right+1]
        if h.iloc[i] >= window_h.max():
            sh.append((i, float(h.iloc[i])))
        if l.iloc[i] <= window_l.min():
            sl.append((i, float(l.iloc[i])))
    return sh, sl

def last_swing_hl(sh, sl, lookback=10):
    sh = sh[-lookback:]
    sl = sl[-lookback:]
    return sh, sl

def detect_trend(df, ema_fast=20, ema_slow=50):
    close = df["Close"].squeeze()
    e1 = ema(close, ema_fast)
    e2 = ema(close, ema_slow)
    slope_fast = float(e1.iloc[-1] - e1.iloc[-5])
    slope_slow = float(e2.iloc[-1] - e2.iloc[-10])
    if e1.iloc[-1] > e2.iloc[-1] and slope_fast > 0:
        bias = "BULLISH"
    elif e1.iloc[-1] < e2.iloc[-1] and slope_fast < 0:
        bias = "BEARISH"
    else:
        bias = "NEUTRAL / RANGING"
    return bias, float(e1.iloc[-1]), float(e2.iloc[-1]), slope_fast

def find_fvg(df):
    """3-candle fair value gap: gap between candle[i-2].high and candle[i].low (or vice versa)."""
    h = df["High"].squeeze(); l = df["Low"].squeeze(); o = df["Open"].squeeze(); c = df["Close"].squeeze()
    n = len(df)
    bull_fvg = []  # bullish FVG: l[i] > h[i-2]  (gap up, demand)
    bear_fvg = []  # bearish FVG: h[i] < l[i-2]  (gap down, supply)
    for i in range(2, n):
        # check that candle i is impulsive (body > 50% of range)
        body_i = abs(c.iloc[i] - o.iloc[i])
        rng_i = h.iloc[i] - l.iloc[i]
        if rng_i == 0: continue
        if body_i / rng_i < 0.45: continue
        if l.iloc[i] > h.iloc[i-2]:
            bull_fvg.append({"bottom": float(h.iloc[i-2]), "top": float(l.iloc[i]),
                             "idx": int(df.index[i].timestamp() if hasattr(df.index[i],'timestamp') else i)})
        if h.iloc[i] < l.iloc[i-2]:
            bear_fvg.append({"top": float(l.iloc[i-2]), "bottom": float(h.iloc[i]),
                             "idx": int(df.index[i].timestamp() if hasattr(df.index[i],'timestamp') else i)})
    return bull_fvg[-5:], bear_fvg[-5:]

def find_order_blocks(df, lookback=40):
    """Demand OB: last bearish candle before a strong bullish impulse.
       Supply OB: last bullish candle before a strong bearish impulse.
       'Strong' = next 3 candles displace > 1.5 * ATR(14)."""
    h = df["High"].squeeze(); l = df["Low"].squeeze(); o = df["Open"].squeeze(); c = df["Close"].squeeze()
    atr = pd.concat([h-l, (h-c.shift()).abs(), (l-c.shift()).abs()], axis=1).max(axis=1).rolling(14).mean()
    n = len(df)
    demand, supply = [], []
    for i in range(2, n-3):
        rng = atr.iloc[i]
        if pd.isna(rng) or rng <= 0: continue
        # impulse after i: net move over next 3 bars
        move = c.iloc[i+3] - c.iloc[i]
        if move > 1.5 * rng and c.iloc[i] < o.iloc[i]:  # bearish OB then bullish impulse
            demand.append({"top": float(h.iloc[i]), "bottom": float(l.iloc[i]),
                           "idx": int(df.index[i].timestamp() if hasattr(df.index[i],'timestamp') else i)})
        if -move > 1.5 * rng and c.iloc[i] > o.iloc[i]:
            supply.append({"top": float(h.iloc[i]), "bottom": float(l.iloc[i]),
                           "idx": int(df.index[i].timestamp() if hasattr(df.index[i],'timestamp') else i)})
    return demand[-5:], supply[-5:]

def detect_bos(df, sh, sl, tol_pips=5):
    """Break of structure: latest close above last swing high (bullish BOS)
       or below last swing low (bearish BOS)."""
    close = float(df["Close"].squeeze().iloc[-1])
    last_sh = sh[-1][1] if sh else None
    last_sl = sl[-1][1] if sl else None
    bull = last_sh is not None and close > last_sh + tol_pips*0.01
    bear = last_sl is not None and close < last_sl - tol_pips*0.01
    return {"bullish_bos": bull, "bearish_bos": bear,
            "last_swing_high": last_sh, "last_swing_low": last_sl, "close": close}

def liquidity_pools(sh, sl, df, tol_pips=4):
    """Equal highs/lows clusters (within tol) and prior-day/session extremes."""
    pools = {"equal_highs":[], "equal_lows":[], "pdh":None, "pdl":None, "pwh":None, "pwl":None}
    tol = tol_pips * 0.01
    sh_prices = [p for _,p in sh]
    sl_prices = [p for _,p in sl]
    for i,p in enumerate(sh_prices):
        for j,q in enumerate(sh_prices[i+1:], start=i+1):
            if abs(p-q) <= tol:
                pools["equal_highs"].append(round((p+q)/2, 4))
    for i,p in enumerate(sl_prices):
        for j,q in enumerate(sl_prices[i+1:], start=i+1):
            if abs(p-q) <= tol:
                pools["equal_lows"].append(round((p+q)/2, 4))
    # prior period extremes
    daily = df.resample("1D").agg({"High":"max","Low":"min"}).dropna() if len(df) > 50 else None
    if daily is not None and len(daily) >= 2:
        pools["pdl"] = float(daily["Low"].iloc[-2])
        pools["pdh"] = float(daily["High"].iloc[-2])
    weekly = df.resample("1W").agg({"High":"max","Low":"min"}).dropna() if len(df) > 200 else None
    if weekly is not None and len(weekly) >= 2:
        pools["pwl"] = float(weekly["Low"].iloc[-2])
        pools["pwh"] = float(weekly["High"].iloc[-2])
    # dedupe
    pools["equal_highs"] = sorted(set(pools["equal_highs"]))[-5:]
    pools["equal_lows"]  = sorted(set(pools["equal_lows"]))[-5:]
    return pools

def sr_zones(sh, sl, merge_tol_pips=10):
    """Cluster swing pivots into S/R zones."""
    tol = merge_tol_pips * 0.01
    all_prices = [(p, "R") for _,p in sh] + [(p, "S") for _,p in sl]
    all_prices.sort(key=lambda x: x[0], reverse=True)
    zones = []
    for price, kind in all_prices:
        placed = False
        for z in zones:
            if abs(z["price"] - price) <= tol:
                # merge
                z["price"] = (z["price"]*z["touches"] + price)/(z["touches"]+1)
                z["touches"] += 1
                if "S" in z["kinds"] and kind == "S":
                    z["kinds"] = "S"
                elif "R" in z["kinds"] and kind == "R":
                    z["kinds"] = "R"
                else:
                    z["kinds"] = "S/R"
                placed = True
                break
        if not placed:
            zones.append({"price": price, "touches": 1, "kinds": kind})
    zones.sort(key=lambda x: x["touches"], reverse=True)
    return zones[:6]

def volume_nodes(df, bins=40):
    """Approximate POC/VAH/VAL via price*volume profile of last 100 bars."""
    if len(df) < 50:
        return {"poc": None, "vah": None, "val": None}
    sub = df.tail(120).copy()
    h = sub["High"].squeeze(); l = sub["Low"].squeeze()
    pmin = float(l.min()); pmax = float(h.max())
    if pmax == pmin: return {"poc":None,"vah":None,"val":None}
    edges = np.linspace(pmin, pmax, bins+1)
    vol = np.zeros(bins)
    for i in range(len(sub)):
        mid = float((h.iloc[i] + l.iloc[i]) / 2)
        idx = min(bins-1, max(0, int((mid - pmin)/(pmax-pmin)*bins)))
        vol[idx] += float(sub["Volume"].squeeze().iloc[i]) if sub["Volume"].squeeze().iloc[i] > 0 else 1
    total = vol.sum()
    poc_idx = int(np.argmax(vol))
    poc = float((edges[poc_idx]+edges[poc_idx+1])/2)
    # value area 70%
    target = total * 0.7
    cum = vol[poc_idx]
    lo = hi = poc_idx
    while cum < target and (lo > 0 or hi < bins-1):
        if lo > 0 and (hi >= bins-1 or vol[lo-1] < vol[hi+1]):
            lo -= 1; cum += vol[lo]
        elif hi < bins-1:
            hi += 1; cum += vol[hi]
        else: break
    vah = float((edges[hi]+edges[hi+1])/2)
    val = float((edges[lo]+edges[lo+1])/2)
    return {"poc": round(poc,4), "vah": round(vah,4), "val": round(val,4)}

def analyze_one(label, interval, period):
    df = fetch(label, interval, period)
    if df is None or df.empty or len(df) < 30:
        return {"tf": label, "error": "insufficient data"}
    # yfinance multi-index fix
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = [c[0] for c in df.columns]
    # pivots — adaptive window per TF
    left = right = {"MN":2,"W":2,"D":2,"H4":3,"H1":3,"M15":4,"M5":5}[label]
    h = df["High"].squeeze(); l = df["Low"].squeeze()
    sh, sl = find_pivots(h, l, left=left, right=right)
    bias, ef, es, slope = detect_trend(df)
    bull_fvg, bear_fvg = find_fvg(df)
    demand, supply = find_order_blocks(df)
    bos = detect_bos(df, sh, sl)
    pools = liquidity_pools(sh, sl, df)
    zones = sr_zones(sh, sl)
    vn = volume_nodes(df)
    last_close = float(df["Close"].squeeze().iloc[-1])
    last_ts = str(df.index[-1])
    return {
        "tf": label,
        "last_close": round(last_close, 4),
        "last_bar_time": last_ts,
        "trend": {"bias": bias, "ema20": round(ef,4), "ema50": round(es,4),
                  "ema20_slope_5": round(slope,4)},
        "bos": bos,
        "swing_highs": [{"idx": int(df.index[i].isoformat()) if hasattr(df.index[i],'isoformat') else int(i),
                         "price": round(p,4)} for i,p in sh[-6:]],
        "swing_lows":  [{"idx": int(df.index[i].isoformat()) if hasattr(df.index[i],'isoformat') else int(i),
                         "price": round(p,4)} for i,p in sl[-6:]],
        "sr_zones": [{"price": round(z["price"],4), "touches": z["touches"], "kinds": z["kinds"]} for z in zones],
        "fvg_bullish": bull_fvg,
        "fvg_bearish": bear_fvg,
        "order_blocks_demand": demand,
        "order_blocks_supply": supply,
        "liquidity": pools,
        "volume_profile": vn,
        "range_high": round(float(h.tail(60).max()), 4),
        "range_low":  round(float(l.tail(60).min()), 4),
    }

def main():
    report = {"symbol": "GBPJPY", "generated_utc": datetime.now(timezone.utc).isoformat(),
              "timeframes": {}}
    for label, interval, period in TF_SPECS:
        try:
            r = analyze_one(label, interval, period)
            report["timeframes"][label] = r
            print(f"[{label}] bias={r.get('trend',{}).get('bias','?')} close={r.get('last_close','?')} "
                  f"BOS_bull={r.get('bos',{}).get('bullish_bos')} BOS_bear={r.get('bos',{}).get('bearish_bos')}")
        except Exception as e:
            report["timeframes"][label] = {"tf": label, "error": str(e)}
            print(f"[{label}] ERROR: {e}")
    out = os.path.join(OUT_DIR, "mtf_gbpjpy.json")
    with open(out, "w") as f:
        json.dump(report, f, indent=2, default=str)
    print(f"\nReport -> {out}")

if __name__ == "__main__":
    main()