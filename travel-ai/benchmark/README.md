# Trip Bucket AI benchmark

Runs the extension's real extraction code (`../trip-bucket-ai/lib.js`: streaming, JSON-schema output,
validation, one retry with the error message) over `tasks.json` for each model.

    export GEMINI_API_KEY=...            # free key: https://aistudio.google.com/apikey
    node bench.js                        # gemini-3.5-flash-lite vs gemini-3.6-flash
    node bench.js --models a,b --runs 3  # any two (or more) model IDs; more runs = steadier latency
    node bench.js --mock                 # self-test with a fake server; numbers are meaningless

Needs Node 18+. Writes `results.md` and `results.json` (per-request records: latency, tokens, errors, replies).

Before trusting the numbers:
- `tasks.json` ground truth (category, country, coordinates) was written from memory. Spot-check it, and
  swap in your own places for a baseline that matches the sites you actually browse.
- Add a price for any model you test to `prices.json` (USD per 1M tokens). Thinking tokens are billed as output.
- Latency depends on your network and the time of day; use `--runs 3` or more and compare p50, not single runs.
- Free-tier keys hit rate limits; the harness waits 20s and retries on 429 (the wait is not counted as latency).
- This measures the structured-extraction step only (no web-search grounding, no OpenStreetMap step).
