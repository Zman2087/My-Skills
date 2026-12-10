#!/usr/bin/env node
// llm-fit: read this machine's specs and recommend local LLMs + a runtime that fit.
//
//   node llm-fit.mjs specs [--json]
//   node llm-fit.mjs recommend [--use chat|code|reasoning|embed|vision] [--context 8192] [--json] [--all]
//
// Zero dependencies (Node 18+). macOS, Linux and Windows. Catalogue: ../models.json (check it is current before pulling).
import os from "node:os";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const args = process.argv.slice(2), cmd = args[0] || "recommend";
const opt = (k, d) => { const i = args.indexOf("--" + k); return i > -1 ? args[i + 1] : d; };
const json = args.includes("--json");
const sh = (c, a, t = 8000) => { try { return execFileSync(c, a, { encoding: "utf8", timeout: t, stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };
const GB = 1024 ** 3;

function specs() {
  const plat = process.platform, arch = process.arch, cpus = os.cpus();
  const s = { os: plat, arch, cpu: cpus[0]?.model?.trim() || "unknown", cores: cpus.length, ramGB: +(os.totalmem() / GB).toFixed(1), freeRamGB: +(os.freemem() / GB).toFixed(1), gpus: [], unifiedMemory: false, diskFreeGB: null, runtimes: {} };
  if (plat === "darwin") {
    const hw = sh("system_profiler", ["SPDisplaysDataType", "-json"], 15000);
    try { for (const g of JSON.parse(hw).SPDisplaysDataType || []) s.gpus.push({ name: g.sppci_model || g._name, vendor: (g.spdisplays_vendor || "").replace("sppci_vendor_", ""), vramGB: null, cores: +(g.sppci_cores || 0) || null, api: "metal" }); } catch {}
    s.unifiedMemory = arch === "arm64";
    const chip = sh("sysctl", ["-n", "machdep.cpu.brand_string"]).trim(); if (chip) s.cpu = chip;
  } else if (plat === "linux") {
    const nv = sh("nvidia-smi", ["--query-gpu=name,memory.total,driver_version", "--format=csv,noheader,nounits"]);
    for (const l of nv.split("\n").filter(Boolean)) { const [name, mem, drv] = l.split(",").map((x) => x.trim()); s.gpus.push({ name, vendor: "nvidia", vramGB: +(mem / 1024).toFixed(1), driver: drv, api: "cuda" }); }
    if (!s.gpus.length) {
      const rocm = sh("rocm-smi", ["--showproductname", "--showmeminfo", "vram", "--json"]);
      try { for (const [, g] of Object.entries(JSON.parse(rocm))) s.gpus.push({ name: g["Card series"] || g["Card SKU"] || "AMD GPU", vendor: "amd", vramGB: g["VRAM Total Memory (B)"] ? +(g["VRAM Total Memory (B)"] / GB).toFixed(1) : null, api: "rocm" }); } catch {}
    }
    if (!s.gpus.length) for (const l of sh("lspci", []).split("\n").filter((l) => /VGA|3D|Display/.test(l))) s.gpus.push({ name: l.split(": ").pop(), vendor: /nvidia/i.test(l) ? "nvidia" : /amd|ati/i.test(l) ? "amd" : /intel/i.test(l) ? "intel" : "other", vramGB: null, api: "unknown (no driver tool found)" });
  } else if (plat === "win32") {
    const nv = sh("nvidia-smi", ["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"]);
    for (const l of nv.split("\n").filter(Boolean)) { const [name, mem] = l.split(",").map((x) => x.trim()); s.gpus.push({ name, vendor: "nvidia", vramGB: +(mem / 1024).toFixed(1), api: "cuda" }); }
    if (!s.gpus.length) { const ps = sh("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json"]); try { for (const g of [].concat(JSON.parse(ps))) s.gpus.push({ name: g.Name, vendor: /nvidia/i.test(g.Name) ? "nvidia" : /amd|radeon/i.test(g.Name) ? "amd" : "intel", vramGB: g.AdapterRAM ? +(g.AdapterRAM / GB).toFixed(1) : null, api: "directml/vulkan" }); } catch {} } // gitleaks:allow (GPU API label, not a key)
  }
  try { const st = fs.statfsSync(os.homedir()); s.diskFreeGB = +((st.bavail * st.bsize) / GB).toFixed(1); } catch {}
  for (const [n, a] of [["ollama", ["--version"]], ["llama-server", ["--version"]], ["lms", ["version"]], ["vllm", ["--version"]], ["docker", ["--version"]]]) { const v = sh(n, a).trim().split("\n")[0]; if (v) s.runtimes[n] = v; }
  return s;
}

// Memory the model may use: weights + KV cache must fit here with headroom for the OS and apps.
function budget(s) {
  const nv = s.gpus.filter((g) => g.vendor === "nvidia" && g.vramGB).reduce((a, g) => a + g.vramGB, 0);
  const amd = s.gpus.filter((g) => g.vendor === "amd" && g.vramGB && /rocm/.test(g.api)).reduce((a, g) => a + g.vramGB, 0);
  if (s.unifiedMemory) return { kind: "unified (Apple Silicon, Metal)", gb: +Math.max(0, s.ramGB * 0.7 - 2).toFixed(1), accel: "metal" };
  if (nv) return { kind: "NVIDIA VRAM (CUDA)", gb: +(nv * 0.9 - 0.5).toFixed(1), accel: "cuda", spillGB: +(s.ramGB * 0.4).toFixed(1) };
  if (amd) return { kind: "AMD VRAM (ROCm)", gb: +(amd * 0.9 - 0.5).toFixed(1), accel: "rocm", spillGB: +(s.ramGB * 0.4).toFixed(1) };
  return { kind: "CPU only (system RAM)", gb: +Math.max(0, s.ramGB * 0.5 - 1).toFixed(1), accel: "cpu" };
}

// Weights GB ≈ params(B) × bits/8 × 1.1 overhead; KV cache ≈ kvPerK × context/1024 (from the catalogue, per model).
const QUANTS = [{ q: "Q8_0", bits: 8.5 }, { q: "Q6_K", bits: 6.6 }, { q: "Q5_K_M", bits: 5.7 }, { q: "Q4_K_M", bits: 4.85 }, { q: "Q3_K_M", bits: 3.9 }];
function fit(m, gb, ctx) {
  const kv = (m.kvGBper8k ?? 0.15 * Math.sqrt(m.paramsB)) * (ctx / 8192);
  for (const { q, bits } of m.native ? [{ q: m.native, bits: m.nativeBits }] : QUANTS) {
    const need = +(m.paramsB * bits / 8 * 1.1 + kv + 0.5).toFixed(1);
    if (need <= gb) return { quant: q, needGB: need };
  }
  return null;
}

function recommend(s) {
  const use = opt("use", "chat"), ctx = +opt("context", use === "embed" ? 2048 : 8192), all = args.includes("--all");
  const cat = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "models.json"), "utf8"));
  const b = budget(s);
  const fits = cat.models.filter((m) => m.uses.includes(use)).map((m) => ({ ...m, fit: fit(m, b.gb, ctx) })).filter((m) => m.fit)
    .sort((x, y) => y.quality - x.quality || x.fit.needGB - y.fit.needGB);
  const runtime = b.accel === "metal" ? "Ollama (Metal). Optional: MLX via LM Studio for ~20-40% more tokens/s on the same model."
    : b.accel === "cuda" ? "Ollama for one user; vLLM (Docker, OpenAI-compatible) for several users or high throughput."
    : b.accel === "rocm" ? "Ollama (ROCm build)." : "Ollama (CPU). Expect a few tokens/s; keep models <= 8B.";
  const pick = fits[0];
  const out = { use, context: ctx, budget: b, runtime, endpoint: "http://127.0.0.1:11434/v1 (OpenAI-compatible)", catalogue: cat.updated, pick: pick && { name: pick.name, ollama: pick.ollama, quant: pick.fit.quant, needGB: pick.fit.needGB, why: pick.notes }, alternatives: fits.slice(1, all ? 99 : 4).map((m) => ({ name: m.name, ollama: m.ollama, quant: m.fit.quant, needGB: m.fit.needGB })) };
  if (s.diskFreeGB != null && pick && s.diskFreeGB < pick.fit.needGB * 1.5) out.warning = `Only ${s.diskFreeGB} GB free on disk; the download needs ~${pick.fit.needGB} GB.`;
  if (!pick) out.warning = `Nothing in the catalogue for "${use}" fits ${b.gb} GB. Lower --context, or use a hosted model.`;
  return out;
}

const s = specs();
if (cmd === "specs") { if (json) console.log(JSON.stringify({ ...s, budget: budget(s) }, null, 2)); else { const b = budget(s); console.log(`OS ${s.os}/${s.arch} · ${s.cpu} · ${s.cores} cores · RAM ${s.ramGB} GB (free ${s.freeRamGB}) · disk free ${s.diskFreeGB} GB`); for (const g of s.gpus) console.log(`GPU ${g.name} · ${g.vendor} · ${g.vramGB ?? "shared"} GB · ${g.api}`); console.log(`Model memory budget: ${b.gb} GB (${b.kind})`); console.log(`Runtimes: ${Object.entries(s.runtimes).map(([k, v]) => `${k} (${v})`).join(", ") || "none found"}`); } }
else if (cmd === "recommend") { const r = recommend(s); if (json) console.log(JSON.stringify(r, null, 2)); else { console.log(`Use: ${r.use} · context ${r.context} · budget ${r.budget.gb} GB (${r.budget.kind})\nRuntime: ${r.runtime}`); if (r.pick) console.log(`Pick: ${r.pick.name}  ->  ollama pull ${r.pick.ollama}  (${r.pick.quant}, ~${r.pick.needGB} GB)\n  ${r.pick.why}`); for (const a of r.alternatives) console.log(`  alt: ${a.name} -> ${a.ollama} (${a.quant}, ~${a.needGB} GB)`); if (r.warning) console.log(`WARNING: ${r.warning}`); console.log(`Endpoint: ${r.endpoint} · catalogue updated ${r.catalogue}: check for newer models before pulling.`); } }
else { console.error("usage: llm-fit.mjs specs|recommend [--use chat|code|reasoning|embed|vision] [--context N] [--json]"); process.exit(2); }
