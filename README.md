# Sketch → UI, fully local

Draw a rough UI sketch, get a working HTML page. Everything runs on your own machine:
Inkling 2 mini through [Ollama](https://ollama.com), a small zero-dependency Node server, and a single-page UI. No cloud, no API keys, nothing leaves `localhost`.

![login sketch to dark UI](docs/login-dark.png)
![pricing sketch to dark UI](docs/pricing-dark.png)
![dashboard sketch to dark UI](docs/dashboard-dark.png)

Images show the dark-theme run of each sketch (one run each, not the best of several).

## How it works

1. You draw on the canvas (or drop an image, or pick a bundled sample).
2. The server sends the image to the local model with a short system prompt (`lib/ollama.js`).
3. The model (vision input, text output) streams back one self-contained HTML document.
4. The UI renders it live while it is still being written, and shows time, tokens and tokens/s.

There is a Light / Dark switch; it adds a theme rule to the prompt. The optional note field is appended to the prompt as-is.

## Run it

Requirements: [Ollama](https://ollama.com) with the model pulled (`ollama list` should show `inkling-2-mini`), and Node 20+.

```bash
npm start            # http://localhost:3000
```

Environment variables: `PORT` (default `3000`), `MODEL` (default `inkling-2-mini:latest`), `OLLAMA_URL` (default `http://localhost:11434`).

## Benchmark

`npm run eval` generates a page for each bundled sketch and scores the result. Run on a MacBook with Apple M3 and 36 GB RAM, light theme, 2 runs per sketch, `think` off.

| Sketch | Run | Time (s) | Tokens | tok/s | Valid HTML | Offline | Label fidelity | Missing |
|---|---|---|---|---|---|---|---|---|
| login | 1 | 105.4 | 2152 | 21.1 | yes | yes | 100% | – |
| login | 2 | 101.7 | 2038 | 20.1 | yes | yes | 100% | – |
| pricing | 1 | 101.9 | 2171 | 22.1 | yes | yes | 100% | – |
| pricing | 2 | 116.5 | 2390 | 20.5 | yes | yes | 100% | – |
| dashboard | 1 | 195.3 | 3999 | 20.9 | yes | yes | 92% | `$12.4k` |
| dashboard | 2 | 239.8 | 4930 | 20.6 | yes | yes | 92% | `$12.4k` |

Average: 143 s per page, ~2,950 tokens, ~21 tok/s. All outputs are complete HTML documents with no external resources. Generated files are in [`results/`](results/).

Dark theme (`THEME=dark RUNS=1 npm run eval`, 1 run per sketch, outputs in [`results/dark/`](results/dark/)):

| Sketch | Time (s) | Tokens | tok/s | Valid HTML | Offline | Label fidelity | Missing |
|---|---|---|---|---|---|---|---|
| login | 110.8 | 2205 | 20.7 | yes | yes | 83% | `LOGO` |
| pricing | 123.4 | 2494 | 20.9 | yes | yes | 100% | – |
| dashboard | 176.5 | 3787 | 21.9 | yes | yes | 92% | `$12.4k` |

The missing `LOGO` is by design: the prompt tells the model to replace sketch logos with an SVG shape, and it drew an icon instead of the word.

What the metrics mean:

- **Valid HTML**: has a doctype and a closing `</html>`.
- **Offline**: no external `http(s)` resources.
- **Label fidelity**: share of the sketch's visible text found in the rendered text of the output. It does **not** measure how good the page looks. Judge that from the screenshots and the files in `results/`.

## Honest limitations

- **It misreads the handwritten `$`.** In all three dashboard runs the model got the currency symbol wrong (`৳12.4k`, `৳12.4k`, `¢12.4k` instead of `$12.4k`). The sketch font makes `$` look unusual, but it is a real error and it was consistent. Always proofread numbers and symbols.
- **It can add things you did not draw.** In an early, discarded run (on a wrongly cropped sketch) it invented a "Most popular" badge, a subtitle and a free-trial footnote on the pricing page. The final runs stayed close to the sketch, but treat the output as a first draft, not a faithful copy.
- **It is not fast.** Roughly 1.5 to 4 minutes per page on this machine at ~21 tok/s. Streaming the preview makes the wait tolerable.
- **Small sample.** 3 sketches, 2 runs each, one machine, one prompt. These numbers describe this demo, not the model in general.
- Sketches are digital (SVG with a handwriting font), not photos of paper. Real photos will behave differently.

## Project layout

```
server.js            static files + /api/generate proxy to Ollama (NDJSON streaming)
lib/ollama.js        system prompt, request builder, HTML extraction
public/index.html    canvas, live preview, stats
samples/             bundled sketches (SVG source + PNG)
eval/run.js          benchmark, writes results/RESULTS.md and results.json
scripts/screenshots.js   builds the side-by-side images in docs/
```

Re-score saved outputs without calling the model: `RESCORE=1 npm run eval`.
