"""
One-shot: switch TV chart to OANDA:XAUUSD, cycle all 7 timeframes,
cache OHLCV (summary) per TF to _xau_mtf_raw.json, then re-print live quote.
"""
import sys, json, time
sys.path.insert(0, r"C:\Users\NAAHE\Desktop\JARVIS\scripts")
from tv_mcp_client import TVMCP

TFS = [("MN","1M"), ("W","1W"), ("D","1D"), ("H4","240"), ("H1","60"),
       ("M15","15"), ("M5","5")]

tv = TVMCP()

# 1. Force the chart to XAUUSD on M5 (execution TF); higher TFs are read via timeframe switch
r = tv.call("chart_set_symbol", {"symbol": "OANDA:XAUUSD"})
print("set_symbol:", str(r)[:200])
time.sleep(1.0)

# Pull each TF
out = {}
for label, res in TFS:
    s = tv.call("chart_set_timeframe", {"resolution": res})
    time.sleep(0.6)
    o = tv.call("data_get_ohlcv", {"summary": True})
    q = tv.call("quote_get", {})
    out[label] = {"tf_set": json.dumps(s), "ohlcv": json.dumps(o), "quote": json.dumps(q)}
    print(f"{label:5s} last={json.loads(q).get('last')}  range={json.loads(o).get('range')}")

with open(r"C:\Users\NAAHE\Desktop\JARVIS\_xau_mtf_raw.json", "w") as f:
    json.dump(out, f, indent=2)
print("\nCACHED:", r"C:\Users\NAAHE\Desktop\JARVIS\_xau_mtf_raw.json")