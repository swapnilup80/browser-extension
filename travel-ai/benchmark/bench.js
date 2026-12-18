#!/usr/bin/env node
// Benchmarks the extension's place-extraction step (streaming + schema validation + one retry)
// on a fixed task set, for one or more Gemini models.
//
//   GEMINI_API_KEY=... node bench.js
//   GEMINI_API_KEY=... node bench.js --models gemini-3.5-flash-lite,gemini-3.6-flash --runs 3
//   node bench.js --mock        # self-test against a fake server (numbers are meaningless)
import fs from "node:fs";
import { extractPlace, buildContext, BASE_URL } from "../lib.js";

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf("--" + n); return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true); };
const MOCK = !!flag("mock", false);
const models = String(flag("models", MOCK ? "mock-good,mock-flaky" : "gemini-3.5-flash-lite,gemini-3.6-flash")).split(",");
const runs = Number(flag("runs", 1));
const delayMs = Number(flag("delay", MOCK ? 0 : 400));
const tasksFlag = flag("tasks", null);
const tasks = JSON.parse(fs.readFileSync(tasksFlag ? String(tasksFlag) : new URL("./tasks.json", import.meta.url)));
const prices = JSON.parse(fs.readFileSync(new URL("./prices.json", import.meta.url)));
const outBase = String(flag("out", MOCK ? "results-MOCK" : "results"));

function loadEnvKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try {
    const envFile = new URL("../env/.env", import.meta.url);
    for (const raw of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      if (line.slice(0, idx).trim() === "GEMINI_API_KEY") {
        return line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  } catch { }
  return undefined;
}

let baseUrl = String(flag("base-url", BASE_URL)), apiKey = loadEnvKey(), mockServer;
if (MOCK) { const { startMock } = await import("./mock-server.js"); const m = await startMock(); mockServer = m.server; baseUrl = m.url; apiKey = "test"; }
if (!apiKey) { console.error("Set GEMINI_API_KEY (free key: https://aistudio.google.com/apikey), or use --mock."); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rad = (d) => (d * Math.PI) / 180;
const km = (a, b, c, d) => { const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const pct = (x, n) => (n ? `${x}/${n} (${Math.round((100 * x) / n)}%)` : "n/a");
const quantile = (arr, q) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const sec = (ms) => (ms == null ? "n/a" : (ms / 1000).toFixed(2) + "s");

function grade(task, v) {
  if (task.kind === "decoy") return { success: v.found === false || v.confidence === "low", coordsGiven: false, coordsOk: null, why: [] };
  const e = task.expect, why = [];
  if (v.found !== true) why.push("found=false");
  if (!e.category.includes(v.category)) why.push(`category=${v.category}`);
  const country = (v.country || "").toLowerCase();
  if (!e.country.some((c) => country.includes(c))) why.push(`country=${v.country}`);
  const coordsGiven = v.latitude !== null && v.longitude !== null;
  let coordsOk = null;
  if (coordsGiven) { const d = km(e.lat, e.lon, v.latitude, v.longitude); coordsOk = d <= e.radiusKm; if (!coordsOk) why.push(`coords ${Math.round(d)}km off`); }
  return { success: why.length === 0, coordsGiven, coordsOk, why };
}

function cost(model, u) {
  const p = prices[model]; if (!p || !u) return null;
  return (u.prompt * p.input + (u.output + u.thinking) * p.output) / 1e6;
}

async function runOne(model, task) {
  const context = buildContext(task);
  for (let attempt = 0; ; attempt++) {
    const t0 = performance.now();
    try {
      const r = await extractPlace({ model, apiKey, context, baseUrl });
      return { valid: true, validFirstTry: !r.retried, retried: r.retried, latencyMs: performance.now() - t0, ttftMs: r.firstTokenMs, usage: r.usage, value: r.value, graded: grade(task, r.value) };
    } catch (e) {
      if (e.kind === "quota" && attempt < 3) { rateLimited++; await sleep(20000); continue; } // waiting is not counted as latency
      return { valid: false, validFirstTry: false, retried: !!(e.metrics && e.metrics.retried), error: e.kind || "error", errors: e.errors || [e.message], latencyMs: performance.now() - t0, ttftMs: e.metrics ? e.metrics.firstTokenMs : null, usage: e.metrics ? e.metrics.usage : null, graded: { success: false, coordsGiven: false, coordsOk: null, why: [e.kind || "error"] } };
    }
  }
}
let rateLimited = 0;

const records = [];
for (const model of models) {
  process.stderr.write(`\n${model}: `);
  for (let run = 0; run < runs; run++) for (const task of tasks) {
    const rec = { model, run, task: task.id, kind: task.kind, ...(await runOne(model, task)) };
    rec.cost = cost(model, rec.usage);
    records.push(rec);
    process.stderr.write(rec.graded.success ? "." : rec.valid ? "x" : "!");
    if (delayMs) await sleep(delayMs);
  }
}
process.stderr.write("\n\n");

// ---------- summarise ----------
const rows = models.map((model) => {
  const r = records.filter((x) => x.model === model), n = r.length;
  const real = r.filter((x) => x.kind === "place"), decoys = r.filter((x) => x.kind === "decoy");
  const given = real.filter((x) => x.graded.coordsGiven);
  const costs = r.map((x) => x.cost).filter((c) => c != null);
  const avg = (f) => r.reduce((a, x) => a + (f(x) || 0), 0) / n;
  return {
    model, n,
    success: r.filter((x) => x.graded.success).length,
    validFirst: r.filter((x) => x.validFirstTry).length,
    validFinal: r.filter((x) => x.valid).length,
    retried: r.filter((x) => x.retried).length,
    realOk: real.filter((x) => x.graded.success).length, real: real.length,
    decoyOk: decoys.filter((x) => x.graded.success).length, decoys: decoys.length,
    coordsGiven: given.length, coordsOk: given.filter((x) => x.graded.coordsOk).length,
    p50: quantile(r.map((x) => x.latencyMs), 0.5), p95: quantile(r.map((x) => x.latencyMs), 0.95),
    ttft: quantile(r.map((x) => x.ttftMs).filter((v) => v != null), 0.5),
    tokIn: avg((x) => x.usage && x.usage.prompt), tokOut: avg((x) => x.usage && (x.usage.output + x.usage.thinking)),
    costPerReq: costs.length === n ? costs.reduce((a, b) => a + b, 0) / n : null
  };
});

const usd = (v) => (v == null ? "n/a (add to prices.json)" : "$" + v.toFixed(v < 1 ? 3 : 2));
let md = MOCK ? "> **MOCK RUN: a fake local server, not real models. These numbers only prove the harness works.**\n\n" : "";
md += `${tasks.length} tasks × ${runs} run(s) per model. Success = valid JSON **and** correct category + country (+ coordinates within the radius if given; decoys must return found=false or low confidence).\n\n`;
md += "| Model | Success | Valid JSON (1st try → final) | Latency p50 / p95 | Cost per 1,000 lookups |\n|---|---|---|---|---|\n";
for (const x of rows)
  md += `| ${x.model} | ${pct(x.success, x.n)} | ${pct(x.validFirst, x.n)} → ${pct(x.validFinal, x.n)} | ${sec(x.p50)} / ${sec(x.p95)} | ${usd(x.costPerReq == null ? null : x.costPerReq * 1000)} |\n`;
md += "\nDetails\n\n| Model | Real places OK | Decoys OK | Needed retry | Coords given → within radius | Time to first token (p50) | Avg tokens in / out |\n|---|---|---|---|---|---|---|\n";
for (const x of rows)
  md += `| ${x.model} | ${pct(x.realOk, x.real)} | ${pct(x.decoyOk, x.decoys)} | ${pct(x.retried, x.n)} | ${pct(x.coordsOk, x.coordsGiven)} | ${sec(x.ttft)} | ${Math.round(x.tokIn)} / ${Math.round(x.tokOut)} |\n`;
if (rateLimited) md += `\nRate-limited (429) ${rateLimited} time(s); waits excluded from latency.\n`;
const bad = records.filter((x) => !x.graded.success);
if (bad.length) md += "\nFailures\n\n" + bad.map((x) => `- ${x.model} / ${x.task}: ${x.valid ? x.graded.why.join(", ") : "invalid reply (" + x.error + ": " + String((x.errors || [])[0]).slice(0, 90) + ")"}`).join("\n") + "\n";

fs.writeFileSync(`${outBase}.md`, md);
fs.writeFileSync(`${outBase}.json`, JSON.stringify({ mock: MOCK, when: new Date().toISOString(), baseUrl: MOCK ? "mock" : baseUrl, runs, prices: Object.fromEntries(models.map((m) => [m, prices[m] || null])), summary: rows, records }, null, 1));
console.log(md);
console.log(`Saved ${outBase}.md and ${outBase}.json`);
if (mockServer) mockServer.close();
