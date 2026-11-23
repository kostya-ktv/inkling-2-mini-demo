// Reproducible benchmark: sketch -> HTML on a local model.
// Usage: npm run eval            (RUNS=2 by default; override with RUNS=3 npm run eval)
// Measures what can be checked automatically and honestly:
//   - valid:  output is a complete HTML document
//   - offline: no external http(s) resources
//   - text fidelity: share of the sketch's visible labels found in the generated HTML
// It does NOT judge visual quality; open results/*.html to look at that yourself.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MODEL, buildMessages, chatStream, extractHtml } from "../lib/ollama.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RUNS = Number(process.env.RUNS ?? 2);
const THEME = process.env.THEME === "dark" ? "dark" : "light";
const OUT = `${ROOT}results${THEME === "dark" ? "/dark" : ""}`;

const CASES = {
  login: ["LOGO", "Welcome back", "Email", "Password", "Remember me", "Sign in"],
  pricing: [
    "Simple pricing", "Free", "$0", "1 project", "Community help", "Start",
    "Pro", "$19", "Unlimited projects", "Priority support", "Analytics", "Go Pro",
    "Team", "$49", "10 seats", "SSO", "Contact",
  ],
  dashboard: [
    "Acme", "Overview", "Orders", "Customers", "Settings", "Search",
    "Revenue", "$12.4k", "340", "Users", "1,208", "Sales this month",
  ],
};

async function generate(imageB64) {
  const t0 = performance.now();
  const res = await chatStream({ messages: buildMessages(imageB64, "", THEME), think: false, numPredict: 8000 });
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
  let text = "", buf = "", final = {};
  const dec = new TextDecoder();
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      text += msg.message?.content ?? "";
      if (msg.done) final = msg;
    }
  }
  const seconds = (performance.now() - t0) / 1000;
  const tokens = final.eval_count ?? 0;
  return { text, seconds, tokens, tps: tokens / ((final.eval_duration ?? 1) / 1e9) };
}

// Visible text only: drop <style>/<script>/tags so "<span>$</span>19" still matches "$19".
function visibleText(html) {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
}

function score(html, labels) {
  const lower = visibleText(html).toLowerCase();
  const found = labels.filter((l) => lower.includes(l.toLowerCase()));
  return {
    valid: /<!doctype html/i.test(html) && /<\/html>\s*$/i.test(html),
    offline: !/(?:src|href)\s*=\s*["']https?:\/\//i.test(html) && !/url\(\s*["']?https?:/i.test(html),
    fidelity: found.length / labels.length,
    missing: labels.filter((l) => !found.includes(l)),
  };
}

await mkdir(OUT, { recursive: true });
// RESCORE=1 re-scores saved results/*.html (and keeps their timings) without calling the model.
const RESCORE = process.env.RESCORE === "1";
const saved = RESCORE ? JSON.parse(await readFile(`${OUT}/results.json`, "utf8")) : [];
const rows = [];
for (const [name, labels] of Object.entries(CASES)) {
  const img = RESCORE ? "" : (await readFile(`${ROOT}samples/${name}.png`)).toString("base64");
  for (let run = 1; run <= RUNS; run++) {
    process.stdout.write(`${name} run ${run}/${RUNS} ... `);
    let r, html;
    if (RESCORE) {
      const old = saved.find((x) => x.name === name && x.run === run);
      r = { seconds: old.seconds, tokens: old.tokens, tps: old.tps };
      html = await readFile(`${OUT}/${name}-${run}.html`, "utf8");
    } else {
      r = await generate(img);
      html = extractHtml(r.text);
      await writeFile(`${OUT}/${name}-${run}.html`, html);
    }
    const s = score(html, labels);
    rows.push({ name, run, seconds: +r.seconds.toFixed(1), tokens: r.tokens, tps: +r.tps.toFixed(1), ...s });
    console.log(`${r.seconds.toFixed(0)}s, ${r.tokens} tok, valid=${s.valid}, fidelity=${(s.fidelity * 100).toFixed(0)}%`);
  }
}

const avg = (k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
const pct = (n) => `${(n * 100).toFixed(0)}%`;
const md = [
  `# Benchmark results`,
  ``,
  `Model: \`${MODEL}\` · ${THEME} theme · ${RUNS} run(s) per sketch · ${new Date().toISOString().slice(0, 10)}`,
  ``,
  `| Sketch | Run | Time (s) | Tokens | tok/s | Valid HTML | Offline | Label fidelity | Missing labels |`,
  `|---|---|---|---|---|---|---|---|---|`,
  ...rows.map((r) =>
    `| ${r.name} | ${r.run} | ${r.seconds} | ${r.tokens} | ${r.tps} | ${r.valid ? "yes" : "no"} | ${r.offline ? "yes" : "no"} | ${pct(r.fidelity)} | ${r.missing.join(", ") || "-"} |`),
  ``,
  `**Average:** ${avg("seconds").toFixed(1)} s, ${avg("tokens").toFixed(0)} tokens, ${avg("tps").toFixed(1)} tok/s, ` +
    `valid ${pct(rows.filter((r) => r.valid).length / rows.length)}, ` +
    `offline ${pct(rows.filter((r) => r.offline).length / rows.length)}, ` +
    `label fidelity ${pct(avg("fidelity"))}.`,
  ``,
  `Label fidelity = share of the sketch's visible text found in the generated HTML. It does not measure visual quality.`,
  ``,
].join("\n");
await writeFile(`${OUT}/RESULTS.md`, md);
await writeFile(`${OUT}/results.json`, JSON.stringify(rows, null, 2));
console.log("\n" + md);
