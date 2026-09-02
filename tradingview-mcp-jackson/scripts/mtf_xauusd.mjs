#!/usr/bin/env node
/**
 * Multi-timeframe XAUUSD analysis via tv CLI.
 * Loops MN/W/D/H4/H1/M15/M5, captures:
 *  - state (symbol, TF, type)
 *  - quote
 *  - ohlcv summary (last 100 bars)
 *  - pine lines (key levels)
 *  - pine labels
 *  - pine boxes (zones)
 *  - study values (indicator readings)
 * Writes a JSON dump per TF to ./mtf_dumps/<tf>.json
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const SYMBOL = "BLACKBUL:XAUUSD";  // BlackBull (try, may need fallback)
const SYMBOL_FB = "BLACKBULL:XAUUSD";
const TFS = ["1M", "1W", "1D", "240", "60", "15", "5"];

const root = "C:/Users/NAAHE/Desktop/JARVIS/tradingview-mcp-jackson";
const outDir = `${root}/mtf_dumps`;
mkdirSync(outDir, { recursive: true });

const tv = (args) => {
  try {
    const out = execSync(`node src/cli/index.js ${args}`, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out;
  } catch (e) {
    return JSON.stringify({ success: false, error: e.message, stderr: e.stderr?.toString() });
  }
};

const parseJson = (s) => {
  // tv prints the JSON after the npm header — strip the npm-run noise
  const idx = s.indexOf("{");
  if (idx < 0) return { _raw: s };
  try { return JSON.parse(s.slice(idx)); } catch { return { _raw: s.slice(idx) }; }
};

// Set symbol (try canonical first, fallback)
console.log("→ Setting symbol…");
let symOut = parseJson(tv(`symbol --set "${SYMBOL_FB}"`));
if (!symOut.success) {
  console.log("  fallback attempt…");
  symOut = parseJson(tv(`symbol --set "${SYMBOL}"`));
}
console.log("  symbol:", symOut.symbol || symOut);

const results = {};

for (const tf of TFS) {
  console.log(`\n=== Timeframe ${tf} ===`);
  parseJson(tv(`timeframe --set ${tf}`));  // set
  const state = parseJson(tv(`state`));
  const quote = parseJson(tv(`quote`));
  const ohlcv = parseJson(tv(`ohlcv --summary --count 120`));
  const values = parseJson(tv(`values`));
  const lines = parseJson(tv(`data lines`));
  const labels = parseJson(tv(`data labels --max 60`));
  const boxes  = parseJson(tv(`data boxes`));

  const dump = { tf, state, quote, ohlcv, values, lines, labels, boxes };
  writeFileSync(`${outDir}/${tf}.json`, JSON.stringify(dump, null, 2));
  results[tf] = {
    close: quote?.last ?? quote?.close,
    high:  quote?.high,
    low:   quote?.low,
    open:  quote?.open,
    changePct: ohlcv?.summary?.change_pct ?? ohlcv?.change_pct,
    rangePct:  ohlcv?.summary?.range_pct  ?? ohlcv?.range_pct,
    avgVol:    ohlcv?.summary?.avg_volume ?? ohlcv?.avg_volume,
    bars:      ohlcv?.bars?.length ?? ohlcv?.summary?.bars,
    nLines:  Array.isArray(lines?.lines) ? lines.lines.length : 0,
    nLabels: Array.isArray(labels?.labels) ? labels.labels.length : 0,
    nBoxes:  Array.isArray(boxes?.boxes) ? boxes.boxes.length : 0,
  };
  console.log(`  close=${dump.close} high=${dump.high} low=${dump.low}`);
  console.log(`  bars=${dump.bars} lines=${dump.nLines} labels=${dump.nLabels} boxes=${dump.nBoxes}`);
}

writeFileSync(`${outDir}/_index.json`, JSON.stringify(results, null, 2));
console.log("\n✓ all TFs captured →", outDir);