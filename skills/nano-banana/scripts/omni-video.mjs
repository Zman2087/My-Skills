#!/usr/bin/env node
// Image-to-video with Gemini Omni (gemini-omni-1.2-flash) through the Gemini API Interactions endpoint.
//
//   node omni-video.mjs <out.mp4> --prompt prompt.txt --first first.png [--last last.png]
//        [--seconds 8] [--res 1080p] [--aspect 16:9] [--model gemini-omni-1.2-flash] [--quote]
//
// One image: 3–15 s. Two images (first and last frame): 3–10 s. The clip comes back with audio; strip it for the web.
// Key: GEMINI_API_KEY env var, else ~/.config/my-skills/gemini-api-key (chmod 600). Never commit or paste it.
// PAID: every clip is billed to the Google account behind the key (late 2026: about US$0.07/s at 720p, about
// US$0.104/s at 1080p). --quote prints the estimate and exits. Never run without the user's OK on the total.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf("--" + k); return i > -1 ? a[i + 1] : d; };
const out = a[0];
const promptFile = opt("prompt"), first = opt("first"), last = opt("last");
const secs = Number(opt("seconds", "8")), res = opt("res", "1080p"), aspect = opt("aspect", "16:9"), model = opt("model", "gemini-omni-1.2-flash");
if (!out || out.startsWith("--") || !promptFile || !first) { console.error("usage: omni-video.mjs <out.mp4> --prompt prompt.txt --first first.png [--last last.png] [--seconds 8] [--res 1080p] [--quote]"); process.exit(2); }
if (secs < 3 || secs > (last ? 10 : 15)) { console.error(`--seconds must be 3–${last ? 10 : 15}`); process.exit(2); }
const rate = { "360p": 0.023, "720p": 0.07, "1080p": 0.104, "4k": 0.209 }[res];
console.log(`${secs}s at ${res}: about US$${(secs * (rate ?? 0.104)).toFixed(2)} (check current pricing)`);
if (a.includes("--quote")) process.exit(0);

function key() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const f = path.join(os.homedir(), ".config/my-skills/gemini-api-key");
  if (fs.existsSync(f)) return fs.readFileSync(f, "utf8").trim();
  console.error("No key. Put your Google AI Studio API key in ~/.config/my-skills/gemini-api-key (chmod 600) or GEMINI_API_KEY."); process.exit(2);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "omni-"));
const image = (p, i) => { // downscale to a 1920-wide JPEG so the request stays small
  const jpg = path.join(tmp, `${i}.jpg`);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", p, "-vf", "scale='min(1920,iw)':-2", "-q:v", "3", jpg]);
  return { type: "image", data: fs.readFileSync(jpg).toString("base64"), mime_type: "image/jpeg" };
};
const input = [first, last].filter(Boolean).map(image);
input.push({ type: "text", text: fs.readFileSync(promptFile, "utf8") });
const body = { model, input, response_format: { type: "video", resolution: res, duration: `${secs}s`, aspect_ratio: aspect } };

const t = Date.now();
const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
  method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key() }, body: JSON.stringify(body), signal: AbortSignal.timeout(900_000),
});
const j = await r.json().catch(() => ({}));
fs.rmSync(tmp, { recursive: true, force: true });
if (!r.ok) { console.error("HTTP", r.status, JSON.stringify(j).slice(0, 600)); process.exit(1); }
const v = (j.steps || []).flatMap((s) => s.content || []).find((c) => c.type === "video");
if (!v?.data) { console.error("No video in the response:", JSON.stringify(j).slice(0, 400)); process.exit(1); }
fs.writeFileSync(out, Buffer.from(v.data, "base64"));
const tokens = j.usage?.output_tokens_by_modality?.find((m) => m.modality === "video")?.tokens;
console.log(`saved ${out} in ${Math.round((Date.now() - t) / 1000)}s${tokens ? `, ${tokens} video tokens` : ""}`);
