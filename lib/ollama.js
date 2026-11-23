// Thin wrapper around the local Ollama HTTP API. Zero dependencies.

export const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
export const MODEL = process.env.MODEL ?? "inkling-2-mini:latest";

export const SYSTEM_PROMPT = `You are a senior front-end engineer. The user sends a hand-drawn UI sketch or wireframe.
Turn it into ONE complete, self-contained HTML document.

Rules:
- Reproduce the layout, hierarchy and every visible text label from the sketch exactly.
- Use semantic HTML and inline <style> only. No external CSS, JS, fonts, images or CDNs.
- Make it look polished and modern: soft shadows, rounded corners, a cohesive color palette, system font stack.
- Make it responsive and accessible (labels for inputs, sufficient contrast).
- Replace sketch scribbles (logos, charts) with simple inline SVG or CSS shapes.
- Output ONLY the HTML inside a single \`\`\`html code fence. No explanation.`;

const THEME_RULES = {
  light: "",
  dark:
    "Theme: DARK. Use a dark page background (deep navy or near-black), light text, " +
    "subtle lighter-than-background card surfaces with thin borders, and one vivid accent color. " +
    "Keep text contrast at WCAG AA or better. Do not use a white page background.",
};

export function buildMessages(imageBase64, hint = "", theme = "light") {
  const parts = ["Convert this sketch to HTML."];
  if (THEME_RULES[theme]) parts.push(THEME_RULES[theme]);
  if (hint) parts.push(`Extra notes from the user: ${hint}`);
  const text = parts.join(" ");
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: text, images: [imageBase64] },
  ];
}

/** Open a streaming chat request. Returns the fetch Response (NDJSON body). */
export function chatStream({ messages, think = false, numPredict = 6000, signal }) {
  return fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      think,
      messages,
      options: { temperature: 0.3, num_predict: numPredict },
    }),
    signal,
  });
}

/** Pull the HTML out of a model reply (fenced block, or a bare document). */
export function extractHtml(text) {
  const fenced = text.match(/```html\s*([\s\S]*?)(?:```|$)/i);
  if (fenced) return fenced[1].trim();
  const doc = text.match(/<!doctype html[\s\S]*/i) ?? text.match(/<html[\s\S]*/i);
  return doc ? doc[0].trim() : text.trim();
}
