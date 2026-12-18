22 tasks × 1 run(s) per model. Success = valid JSON **and** correct category + country (+ coordinates within the radius if given; decoys must return found=false or low confidence).

| Model | Success | Valid JSON (1st try → final) | Latency p50 / p95 | Cost per 1,000 lookups |
|---|---|---|---|---|
| gemini-3.5-flash-lite | 19/22 (86%) | 20/22 (91%) → 20/22 (91%) | 1.82s / 2.85s | $0.341 |
| gemini-3.6-flash | 0/22 (0%) | 0/22 (0%) → 0/22 (0%) | 0.37s / 0.57s | $0.000 |

Details

| Model | Real places OK | Decoys OK | Needed retry | Coords given → within radius | Time to first token (p50) | Avg tokens in / out |
|---|---|---|---|---|---|---|
| gemini-3.5-flash-lite | 18/20 (90%) | 1/2 (50%) | 0/22 (0%) | 19/19 (100%) | 1.33s | 211 / 111 |
| gemini-3.6-flash | 0/20 (0%) | 0/2 (0%) | 0/22 (0%) | n/a | n/a | 0 / 0 |

Rate-limited (429) 63 time(s); waits excluded from latency.

 
- gemini-3.6-flash / hotel-ritz-paris: invalid reply (quota: You exceeded your current quota, please check your plan and billing details. For more info)
- gemini-3.6-flash / hotel-ritz-london: invalid reply (quota: You exceeded your current quota, please check your plan and billing details. For more info)
- gemini-3.6-flash / decoy-narwhal: invalid reply (quota: You exceeded your current quota, please check your plan and billing details. For more info)
- gemini-3.6-flash / decoy-pancakes: invalid reply (quota: You exceeded your current quota, please check your plan and billing details. For more info)
