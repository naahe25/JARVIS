#!/usr/bin/env node
/**
 * Apply the XAUUSD multi-TF draw commands produced by data/mtf_xauusd.py
 * to the live TradingView Desktop chart via the tv MCP CLI.
 *
 * Reads:  ../data/xauusd_draw_commands.json
 * Uses:   node src/cli/index.js draw shape --type X --price P ...
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = "C:/Users/NAAHE/Desktop/JARVIS/tradingview-mcp-jackson";
const tv  = (args) => execSync(`node src/cli/index.js ${args}`, {
  cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
  stdio: ["ignore", "pipe", "pipe"],
});

const cmds = JSON.parse(readFileSync(`${root}/../data/xauusd_draw_commands.json`, "utf8"));

// Pick a reference time near the latest bar in case the rect/text anchor needs a real ts
// Use a Unix epoch roughly matching "now" so all drawings land on the visible area.
const now = Math.floor(Date.now() / 1000);

let ok = 0, fail = 0;
const results = [];

for (const c of cmds) {
  const { id, tool, args } = c;
  if (tool !== "draw_shape") continue;
  const { shape, options = {}, point, point2 } = args;
  const overrides = JSON.stringify({
    text: options.text,
    color: options.color,
    borderColor: options.borderColor,
    fill: options.fill,
    linestyle: options.linestyle,
    linewidth: options.linewidth,
  });

  let cli = "";
  if (shape === "horizontal_line") {
    cli = `draw shape --type horizontal_line --price ${args.price} --overrides '${overrides}'`;
  } else if (shape === "rectangle") {
    const t  = point?.time ? Math.floor(new Date(point.time).getTime() / 1000) : now - 86400;
    const p1 = point?.price ?? args.price;
    const p2 = point2?.price ?? args.price2;
    cli = `draw shape --type rectangle --time ${t} --price ${p1} --price2 ${p2} --overrides '${overrides}'`;
  } else if (shape === "text") {
    const t  = point?.time ? Math.floor(new Date(point.time).getTime() / 1000) : now;
    const p1 = point?.price ?? args.price;
    cli = `draw shape --type text --time ${t} --price ${p1} --text "${options.text || ""}" --overrides '${overrides}'`;
  } else if (shape === "trend_line") {
    const t  = point?.time ? Math.floor(new Date(point.time).getTime() / 1000) : now - 86400;
    const t2 = point2?.time ? Math.floor(new Date(point2.time).getTime() / 1000) : now;
    const p1 = point?.price ?? args.price;
    const p2 = point2?.price ?? args.price2;
    cli = `draw shape --type trend_line --time ${t} --price ${p1} --time2 ${t2} --price2 ${p2} --overrides '${overrides}'`;
  } else {
    results.push({ id, ok: false, err: `unknown shape ${shape}` });
    fail++;
    continue;
  }

  try {
    const out = tv(cli);
    results.push({ id, shape, ok: true });
    ok++;
  } catch (e) {
    const stderr = e.stderr?.toString() || e.message;
    results.push({ id, shape, ok: false, err: stderr.slice(0, 200) });
    fail++;
  }
}

console.log(`Drew ${ok}/${cmds.length} (failed=${fail})`);
const failed = results.filter(r => !r.ok);
if (failed.length) console.log("Failures:", JSON.stringify(failed.slice(0, 5), null, 2));