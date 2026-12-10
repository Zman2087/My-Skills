#!/usr/bin/env node
// Nano Banana (Gemini image models) for demo assets: product plates and exploded layers.
//
//   node nanobanana.mjs models                         list image-capable models on your key
//   node nanobanana.mjs gen --out a.png --prompt "..." [--ref photo.jpg ...] [--aspect 16:9] [--size 1K|2K|4K] [--model <id>]
//   node nanobanana.mjs key <file.png> --colour 00ff00 [--similarity 0.25]   chroma-key a flat background to transparent (ffmpeg)
//
// Key: GEMINI_API_KEY env var, else ~/.config/my-skills/gemini-api-key (chmod 600). Never commit or paste it.
// Model: --model, else NANOBANANA_MODEL env, else gemini-nano-banana-3.
// Every generation is billed to the Google account behind the key. --max (default 4) caps images per run.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, extname } from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => { const i = args.indexOf("--" + k); return i > -1 ? args[i + 1] : d; };
const all = (k) => args.flatMap((a, i) => (a === "--" + k ? [args[i + 1]] : []));
const API = "https://generativelanguage.googleapis.com/v1beta";

function key() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  for (const f of [join(homedir(), ".config/my-skills/gemini-api-key")])
    if (existsSync(f)) return readFileSync(f, "utf8").trim();
  console.error("No key. Put your Google AI Studio API key in ~/.config/my-skills/gemini-api-key (chmod 600) or GEMINI_API_KEY.");
  process.exit(2);
}
const headers = () => ({ "x-goog-api-key": key(), "content-type": "application/json" });
const mime = (f) => ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" })[extname(f).toLowerCase()] || "image/png";

if (cmd === "models") {
  let url = `${API}/models?pageSize=200`, out = [];
  const r = await fetch(url, { headers: headers() });
  if (!r.ok) { console.error(r.status, await r.text()); process.exit(1); }
  const j = await r.json();
  for (const m of j.models || []) if (/image|banana/i.test(m.name + " " + (m.displayName || ""))) out.push(`${m.name.replace("models/", "")}  —  ${m.displayName || ""}`);
  console.log(out.join("\n") || "No image models visible to this key.");
} else if (cmd === "gen") {
  const model = opt("model", process.env.NANOBANANA_MODEL || "gemini-nano-banana-3");
  const out = opt("out"), prompt = opt("prompt"), n = Number(opt("n", 1)), max = Number(opt("max", 4));
  if (!model || !out || !prompt) { console.error("Need --model (or NANOBANANA_MODEL), --out and --prompt. Run `models` to see ids."); process.exit(2); }
  if (n > max) { console.error(`Refusing ${n} images (> --max ${max}). Raise --max on purpose.`); process.exit(2); }
  const parts = [{ text: prompt }, ...all("ref").map((f) => ({ inline_data: { mime_type: mime(f), data: readFileSync(f).toString("base64") } }))];
  const body = { contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], ...((opt("aspect") || opt("size")) ? { imageConfig: { ...(opt("aspect") ? { aspectRatio: opt("aspect") } : {}), ...(opt("size") ? { imageSize: opt("size") } : {}) } } : {}) } };
  for (let i = 0; i < n; i++) {
    const r = await fetch(`${API}/models/${model}:generateContent`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
    if (!r.ok) { console.error(r.status, (await r.text()).slice(0, 800)); process.exit(1); }
    const j = await r.json();
    const img = (j.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData || p.inline_data);
    if (!img) { console.error("No image returned:", JSON.stringify(j).slice(0, 800)); process.exit(1); }
    const d = img.inlineData || img.inline_data;
    const file = n > 1 ? out.replace(/(\.\w+)$/, `-${i + 1}$1`) : out;
    writeFileSync(file, Buffer.from(d.data, "base64"));
    console.log("wrote", file, d.mimeType || d.mime_type || "");
  }
} else if (cmd === "key") {
  const f = args[1], c = opt("colour", "00ff00"), s = opt("similarity", "0.25");
  if (!f) { console.error("key <file> --colour 00ff00"); process.exit(2); }
  const o = f.replace(/\.\w+$/, "-cut.png");
  const vf = `colorkey=0x${c}:${s}:0.08` + (c.toLowerCase() === "00ff00" ? ",despill=type=green" : "");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", f, "-vf", vf, o], { stdio: "inherit" });
  console.log("wrote", o);
} else {
  console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 10).join("\n"));
}
