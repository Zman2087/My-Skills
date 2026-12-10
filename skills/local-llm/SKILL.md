---
name: local-llm
description: Use when asked to install, run, choose, benchmark or wire up a locally hosted / self-hosted / offline LLM or embedding model ("install a local model", "what model can my PC run", "set up Ollama", "local coding model", "local RAG embeddings"). Reads the machine's specs, picks the runtime, model and quantisation that fit, installs it, verifies it and exposes the same OpenAI-compatible endpoint every time.
---

# Local LLM: specs → fit → install → verify → wire up

Same procedure on every machine, so every agent lands on the same result for the same hardware.

## 1. Read the machine
```bash
node <my-skills>/skills/local-llm/scripts/llm-fit.mjs specs
```
OS, CPU, cores, RAM, GPUs (NVIDIA via `nvidia-smi`, AMD via `rocm-smi`, Apple Silicon unified memory), free disk, and installed runtimes. The **model memory budget** is what weights + KV cache may use: Apple Silicon ≈ 70% of RAM − 2 GB; NVIDIA/AMD ≈ 90% of VRAM; CPU-only ≈ 50% of RAM.

## 2. Pick (decide, don't ask)
```bash
node .../llm-fit.mjs recommend --use chat|code|reasoning|embed|vision [--context 8192] [--all]
```
- The user's stated purpose sets `--use`; a coding agent wants `code`, RAG wants `embed` **plus** a `chat` model.
- Take the top pick unless the user has constraints (licence, language, speed). For daily interactive use prefer a pick with **≥ 3 GB headroom** under the budget; if the top pick is tight, take the next alternative and say why.
- The catalogue (`models.json`) has a date. **Before pulling, check the Ollama library for a newer release of the picked family** (`ollama show <name>` / https://ollama.com/library/<family>) and prefer it if it fits; update `models.json` in the repo when you do.
- Quantisation: Ollama's default tags are Q4_K_M. If the recommendation says a higher quant fits, pull the explicit tag when it exists (e.g. `qwen3:14b-q8_0`); otherwise the default tag is fine.

## 3. Install the runtime
| Machine | Runtime |
|---|---|
| macOS Apple Silicon | Ollama (`brew install ollama`, or the app from ollama.com); start with `ollama serve` or the app |
| Linux + NVIDIA | Ollama for one user (installer from ollama.com: download it, read it, then run it, never pipe it blindly). Several users or high throughput: vLLM in Docker (`vllm/vllm-openai`, `--gpus all`) |
| Linux + AMD | Ollama (ROCm build) |
| Windows | Ollama for Windows (installer), NVIDIA drivers current |
| CPU only | Ollama; keep to ≤ 8B models |
Check the driver/toolkit first (NVIDIA driver supports the CUDA version the runtime needs). Installing software on the user's machine is what they asked for; **confirm before downloads over 10 GB** or anything that needs admin rights.

## 4. Pull and verify
```bash
ollama pull <tag>
ollama run <tag> "Reply with the single word: ready"          # must answer
curl -s http://127.0.0.1:11434/v1/chat/completions -H 'content-type: application/json' \
  -d '{"model":"<tag>","messages":[{"role":"user","content":"Say hi in five words."}]}'
ollama ps                                                      # loaded size and GPU/CPU split: 100% GPU is what you want
```
Measure tokens/s with `ollama run <tag> --verbose "<a 200-word prompt>"` (eval rate). If the split shows CPU offload or < 10 tokens/s for chat, step down one model size or quant and re-verify.

## 5. Wire it up (the same way every time)
- Endpoint: `http://127.0.0.1:11434/v1` (OpenAI-compatible); API key: any non-empty string (`ollama`). Bind to localhost only. Expose it on the network only if the user asks, behind auth.
- Write `~/.config/my-skills/local-llm.json`: `{"endpoint","model","use","quant","context","tokens_per_s","checked":"YYYY-MM-DD"}` so other tools and agents read one place.
- Apps: `OPENAI_BASE_URL=http://127.0.0.1:11434/v1`, `OPENAI_API_KEY=ollama`, `LLM_MODEL=<tag>` in `.env.example`, never hard-coded.
- Context: set `OLLAMA_CONTEXT_LENGTH` (or `num_ctx` per request) to the context you sized for; the default is small.
- Keep-alive / concurrency: `OLLAMA_KEEP_ALIVE=30m`, `OLLAMA_NUM_PARALLEL` only if memory allows (each slot adds KV cache).

## 6. Report
Specs summary, budget, the model and quant chosen and why (and what newer release you checked for), install steps run, verification output (answer + tokens/s + GPU split), the endpoint and config file written.

## Maintenance
Monthly or when asked: `ollama list`, check the library for newer versions of installed families, `ollama pull` to update, re-verify, prune unused models (`ollama rm`). Update the runtime (`brew upgrade ollama` etc.).
