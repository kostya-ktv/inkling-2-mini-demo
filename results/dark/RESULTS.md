# Benchmark results

Model: `inkling-2-mini:latest` · dark theme · 1 run(s) per sketch · 2026-11-23

| Sketch | Run | Time (s) | Tokens | tok/s | Valid HTML | Offline | Label fidelity | Missing labels |
|---|---|---|---|---|---|---|---|---|
| login | 1 | 110.8 | 2205 | 20.7 | yes | yes | 83% | LOGO |
| pricing | 1 | 123.4 | 2494 | 20.9 | yes | yes | 100% | - |
| dashboard | 1 | 176.5 | 3787 | 21.9 | yes | yes | 92% | $12.4k |

**Average:** 136.9 s, 2829 tokens, 21.2 tok/s, valid 100%, offline 100%, label fidelity 92%.

Label fidelity = share of the sketch's visible text found in the generated HTML. It does not measure visual quality.
