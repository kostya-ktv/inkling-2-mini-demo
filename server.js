// Tiny local server: serves the UI and proxies sketches to Ollama.
// No dependencies; needs Node >= 20 (built-in fetch).
import http from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL, OLLAMA_URL, buildMessages, chatStream } from "./lib/ollama.js";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

async function readBody(req, limit = 20 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("Body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function serveStatic(res, dir, rel) {
  const base = join(ROOT, dir);
  const file = normalize(join(base, rel === "/" ? "index.html" : rel));
  if (!file.startsWith(base)) return send(res, 403, "Forbidden");
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    send(res, 404, "Not found");
  }
}

function send(res, status, text, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(text);
}

async function handleGenerate(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    return send(res, 400, "Invalid JSON");
  }
  const image = String(payload.image ?? "").replace(/^data:image\/\w+;base64,/, "");
  if (!image) return send(res, 400, "Missing image");

  const abort = new AbortController();
  res.on("close", () => abort.abort());

  try {
    const upstream = await chatStream({
      messages: buildMessages(
        image,
        String(payload.hint ?? "").slice(0, 500),
        payload.theme === "dark" ? "dark" : "light",
      ),
      think: Boolean(payload.think),
      signal: abort.signal,
    });
    if (!upstream.ok || !upstream.body) {
      return send(res, 502, `Ollama error ${upstream.status}: ${await upstream.text()}`);
    }
    res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" });
    for await (const chunk of upstream.body) res.write(chunk);
    res.end();
  } catch (err) {
    if (abort.signal.aborted) return;
    if (!res.headersSent) send(res, 502, `Cannot reach Ollama at ${OLLAMA_URL}: ${err.message}`);
    else res.end();
  }
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (req.method === "POST" && pathname === "/api/generate") return handleGenerate(req, res);
  if (req.method === "GET" && pathname === "/api/info") {
    const samples = (await readdir(join(ROOT, "samples"))).filter((f) => f.endsWith(".png"));
    return send(res, 200, JSON.stringify({ model: MODEL, samples }), "application/json");
  }
  if (req.method === "GET" && pathname.startsWith("/samples/")) {
    return serveStatic(res, "samples", pathname.slice("/samples".length));
  }
  if (req.method === "GET") return serveStatic(res, "public", pathname);
  send(res, 405, "Method not allowed");
});

server.listen(PORT, () => {
  console.log(`Sketch-to-UI running at http://localhost:${PORT}  (model: ${MODEL})`);
});
