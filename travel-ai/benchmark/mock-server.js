// A fake Gemini streaming endpoint used ONLY to self-test the harness (bench.js --mock).
// Its numbers say nothing about real models.
import http from "node:http";
import fs from "node:fs";

const tasks = JSON.parse(fs.readFileSync(new URL("./tasks.json", import.meta.url)));
const hash = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function answer(task, wrong) {
  if (task.kind === "decoy") return { found: false, name: task.query, category: "other", address: null, city: null, country: null, latitude: null, longitude: null, summary: "Not a place I can identify.", confidence: "low" };
  const e = task.expect;
  return { found: true, name: task.query, category: e.category[0], address: "1 Example Street", city: "Somewhere", country: wrong ? "Atlantis" : title(e.country[0]),
    latitude: e.lat + 0.01, longitude: e.lon + 0.01, summary: "A well known place.", confidence: "high" };
}

export function startMock(port = 0) {
  const server = http.createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const model = (req.url.match(/models\/([^:]+):/) || [])[1] || "mock-good";
    const payload = JSON.parse(body);
    const userText = payload.contents[0].parts[0].text;
    const q = (userText.match(/Text selected by the user: "(.*)"/) || [])[1];
    const sn = (userText.match(/Text around the selection: "(.*)"/) || [])[1];
    const task = tasks.find((t) => t.query === q && t.snippet === sn);
    if (!task) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: { message: "unknown task" } })); }
    const isRetry = payload.contents.length > 1;
    const h = hash(q);
    let text;
    if (model === "mock-flaky") {
      if (h % 11 === 10) text = '{"found": tru';                                           // never valid
      else if (h % 4 === 1 && !isRetry) text = JSON.stringify({ ...answer(task), latitude: 95 }); // invalid once, fixed on retry
      else text = JSON.stringify(answer(task, h % 7 === 3));                                // sometimes wrong
    } else text = JSON.stringify(answer(task));
    const delay = model === "mock-flaky" ? 40 : 15;
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const parts = text.match(/.{1,40}/g);
    for (let i = 0; i < parts.length; i++) {
      await sleep(delay);
      const last = i === parts.length - 1;
      res.write(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: parts[i] }] }, ...(last ? { finishReason: "STOP" } : {}) }], ...(last ? { usageMetadata: { promptTokenCount: 420, candidatesTokenCount: 120, thoughtsTokenCount: model === "mock-flaky" ? 30 : 0 } } : {}) })}\r\n\r\n`);
    }
    res.end();
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/v1beta` })));
}
