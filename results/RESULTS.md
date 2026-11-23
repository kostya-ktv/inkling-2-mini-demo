# Benchmark results

Model: `inkling-2-mini:latest` · 2 run(s) per sketch · 2026-11-23

| Sketch | Run | Time (s) | Tokens | tok/s | Valid HTML | Offline | Label fidelity | Missing labels |
|---|---|---|---|---|---|---|---|---|
| login | 1 | 105.4 | 2152 | 21.1 | yes | yes | 100% | - |
| login | 2 | 101.7 | 2038 | 20.1 | yes | yes | 100% | - |
| pricing | 1 | 101.9 | 2171 | 22.1 | yes | yes | 100% | - |
| pricing | 2 | 116.5 | 2390 | 20.5 | yes | yes | 100% | - |
| dashboard | 1 | 195.3 | 3999 | 20.9 | yes | yes | 92% | $12.4k |
| dashboard | 2 | 239.8 | 4930 | 20.6 | yes | yes | 92% | $12.4k |

**Average:** 143.4 s, 2947 tokens, 20.9 tok/s, valid 100%, offline 100%, label fidelity 97%.

Label fidelity = share of the sketch's visible text found in the generated HTML. It does not measure visual quality.
