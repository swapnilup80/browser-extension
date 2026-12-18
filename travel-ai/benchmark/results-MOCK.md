> **MOCK RUN: a fake local server, not real models. These numbers only prove the harness works.**

22 tasks × 1 run(s) per model. Success = valid JSON **and** correct category + country (+ coordinates within the radius if given; decoys must return found=false or low confidence).

| Model | Success | Valid JSON (1st try → final) | Latency p50 / p95 | Cost per 1,000 lookups |
|---|---|---|---|---|
| mock-good | 22/22 (100%) | 22/22 (100%) → 22/22 (100%) | 0.12s / 0.14s | $0.426 |
| mock-flaky | 16/22 (73%) | 13/22 (59%) → 19/22 (86%) | 0.31s / 0.56s | $0.706 |

Details

| Model | Real places OK | Decoys OK | Needed retry | Coords given → within radius | Time to first token (p50) | Avg tokens in / out |
|---|---|---|---|---|---|---|
| mock-good | 20/20 (100%) | 2/2 (100%) | 0/22 (0%) | 20/20 (100%) | 0.02s | 420 / 120 |
| mock-flaky | 14/20 (70%) | 2/2 (100%) | 9/22 (41%) | 17/17 (100%) | 0.05s | 592 / 211 |

Failures

- mock-flaky / hotel-raffles: country=Atlantis
- mock-flaky / rest-noma: invalid reply (invalid: reply is not valid JSON (Unexpected end of JSON input))
- mock-flaky / rest-jiro: country=Atlantis
- mock-flaky / view-glacier-pt: country=Atlantis
- mock-flaky / rest-da-michele: invalid reply (invalid: reply is not valid JSON (Unexpected end of JSON input))
- mock-flaky / hotel-san-pietro: invalid reply (invalid: reply is not valid JSON (Unexpected end of JSON input))
