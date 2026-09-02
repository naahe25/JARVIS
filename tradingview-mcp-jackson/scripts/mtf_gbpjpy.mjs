#!/usr/bin/env node
/**
 * MTF GBPJPY capture — multi-timeframe market structure.
 * TF order: MN, W, D, H4, H1, M15, M5
 * Output: mtf_dumps_gbpjpy/{tf}.json + _index.json
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const TFS = ["1M", "1W", "1D", "240", "60", "15", "5"];
const root = "C:/Users/NAAHE/Desktop/JARVIS/tradingview-mcp-jackson";
const outDir = `${root}/mtf_dumps_gbpjpy`;
mkdirSync(outDir, { recursive: true });

const tv = (args) => {
  try {
    const out = execSync(`node src/cli/index.js ${args}`, {
      cwd: root, encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out;
  } catch (e) {
    return JSON.stringify({ success: false, error: e.message, stderr: e.stderr?.toString() });
  }
};

const parseJson = (s) => {
  const idx = s.indexOf("{");
  if (idx < 0) return { _raw: s.slice(0, 500) };
  try { return JSON.parse(s.slice(idx)); } catch { return { _raw: s.slice(idx, idx+500) }; }
};

const wait = (ms) => { const end = Date.now() + ms; while (Date.now() < end) {} };

// Switch symbol
console.log("→ Set symbol OANDA:GBPJPY");
parseJson(tv(`symbol --set "OANDA:GBPJPY"`));
wait(2000);

const summary = {};

for (const tf of TFS) {
  console.log(`\n=== ${tf} ===`);
  parseJson(tv(`timeframe --set ${tf}`));
  wait(900);
  const state  = parseJson(tv(`state`));
  const quote  = parseJson(tv(`quote`));
  const ohlcvS = parseJson(tv(`ohlcv --summary --count 100`));
  const ohlcv  = parseJson(tv(`ohlcv --count 500`));
  const values = parseJson(tv(`values`));
  const lines  = parseJson(tv(`data lines`));
  const labels = parseJson(tv(`data labels --max 100`));
  const boxes  = parseJson(tv(`data boxes`));
  const tables = parseJson(tv(`data tables`));

  const dump = { tf, state, quote, ohlcvS, ohlcv, values, lines, labels, boxes, tables };
  writeFileSync(`${outDir}/${tf}.json`, JSON.stringify(dump, null, 2));

  const s = ohlcvS?.summary || {};
  const q = quote || {};
  summary[tf] = {
    symbol: state?.symbol,
    close: q.last ?? q.close,
    open: q.open,
    high: q.high ?? s.high,
    low: q.low ?? s.low,
    changePct: s.change_pct,
    rangePct: s.range_pct,
    avgVol: s.avg_volume,
    nLines:  Array.isArray(lines?.lines) ? lines.lines.length : 0,
    nLabels: Array.isArray(labels?.labels) ? labels.labels.length : 0,
    nBoxes:  Array.isArray(boxes?.boxes) ? boxes.boxes.length : 0,
    nTables: Array.isArray(tables?.tables) ? tables.tables.length : 0,
  };
  console.log(`  close=${summary[tf].close} bars-summary=${s.bars} L=${summary[tf].nLines} Lb=${summary[tf].nLabels} Bx=${summary[tf].nBoxes}`);
}

writeFileSync(`${outDir}/_index.json`, JSON.stringify(summary, null, 2));
console.log("\n✓ saved →", outDir);
