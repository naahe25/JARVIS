
import sys, json
sys.path.insert(0, r"C:\Users\NAAHE\Desktop\JARVIS\scripts")
from tv_mcp_client import TVMCP
tv = TVMCP()

# Try setting chart to US30 / YM1! and read back state
for sym in ["YM1!", "TVC:US30", "DJI", "CAPITALCOM:US30"]:
    r = tv.call("chart_set_symbol", {"symbol": sym})
    print(f"set {sym}:", str(r)[:200])
    q = tv.call("quote_get", {})
    print(f"  quote:", str(q)[:300])
    print()
tv.close()
