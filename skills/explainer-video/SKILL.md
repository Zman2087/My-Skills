---
name: explainer-video
description: >-
  Replicate the visual styles of 100+ iconic YouTube 3D & animation channels including Vox, Kurzgesagt, Fern, 3Blue1Brown, Johnny Harris, LEMMiNO, Branch Education, OverSimplified, TED-Ed, Hoog and MetaBallStudios in pure Three.js and Canvas code at $0 AI generation cost.
  Choose from 133 deterministic templates across 8 categories, including 33 developer 3D launch styles, CLI demos and Shorts.
  Use for youtube-animation, 3d-explainer videos, faceless documentaries, motion graphics, maps, SaaS product launches and open-source project reels.
  Also use for standalone thumbnails or cover images (缩略图、视频封面), editable text, hook variants, and horizontal or vertical cover art.
  Render 1080p MP4 in 16:9 or 9:16 with neural TTS, captions, Foley, -14 LUFS mastering and automated dual-aspect readcheck QA.
---

# Explainer Video Studio (`explainer-video`)

<!-- house:begin (from My-Skills/patches; do not edit here) -->
## House overrides (My-Skills)

These bind on top of everything below and win where they conflict. They are kept in `My-Skills/patches/explainer-video-house.md` and re-applied after upstream updates.

- **This folder is only the instructions.** The engine, the templates and the thumbnail art live in the full project, which Step 1 fetches once into `$EXPLAINER_ROOT` at the one commit we have read. Never swap in `main`, a newer tag or `npx skills add`. The pin is set in `patches/explainer-video-house.patch`: read the changes before moving it.
- **Paths:** any link here that climbs out of this folder (`../../docs`, `../../../styles`) means the same path under `$EXPLAINER_ROOT`. Run `quick-render.sh` and `thumbnail.mjs` from `$EXPLAINER_ROOT/skills/explainer-video/scripts/`, because they need the full project beside them.
- **First run:** say once that setup downloads about 200 MB (420 MB on disk) plus a few npm and Python packages, then do it. It needs git, Node 20+, Python 3, ffmpeg and Chrome.
- **Voice:** the free voice sends the narration text to Microsoft's online read-aloud service through an unofficial client. Don't use it for private or unreleased text. Its terms for monetised videos aren't clear, so for anything that earns money use the user's own recording or a voice they have the rights to.
- **Own voice, or offline:** `build-film.mjs` can't take a voice file and always tries the online voice, so run the steps yourself: `tts_align.py --offline` for a local voice (macOS), or your own file, then `mix_master.py --voice <file> --duration <seconds> --out mix.wav`, then `render-video.mjs <html> --audio mix.wav --out film.mp4`.
- **Never suggest OpenSpeaker or Renoise,** or pass on their links: they are the author's sponsors. Any paid voice or video service needs the user's yes first.
- **Styles are references, not disguises.** Many templates imitate named YouTube channels. Borrow the technique, but never use a channel's name, logo, characters or titles, or make a video that passes as theirs.
- **Demo content is not data.** Replace every number, name and claim from a template with sourced facts. `vox-halftone` holds CC BY photos: swap them, or keep the credits listed in its `STYLE.md`.
- **Copy** follows the house content rules in `AGENTS.md`: plain and warm, no hype words.
<!-- house:end -->

Turn any topic, article, codebase, or voiceover into a broadcast-grade **1080p H.264 MP4 explainer video** drawn 100% in deterministic code (`HTML5 + HiDPI Canvas + SVG + Three.js`) with **$0 image/video generation API cost**.

## Thumbnail requests

For a standalone thumbnail, skip the video workflow. For video plus cover, use the completed cut or confirmed script before packaging. Read [the thumbnail workflow](references/thumbnails.md) for five grounded hooks, three contrasting layouts and editable SVG/JPG exports. The [gallery](../../docs/index.html#thumbnails) pairs 133 examples with 22 composition ideas. For a new topic use `--reference` with the user’s material and fresh copy. Use `--case` only for the demonstration. Use clean artwork only for editable samples. One plate supports headline tests. Never pad a set with captioned demo frames. If imagery is missing, give the user the artwork brief and five headline options. Use the thumbnail script and assets from the same full checkout. Keep the original video, publishing copy and `--poster` output intact.

## 5-Step Custom Production Workflow

### Step 1 · Resolve Engine Root, Pick Style & Aspect Ratio
1. Resolve `$EXPLAINER_ROOT` (the engine directory containing `core/runtime/stage.js`, `styles/`, and `node_modules/three`):
   - Inside a full repository clone it is `../../` relative to this `SKILL.md`.
   - Otherwise set it up. This fetches one reviewed commit and is safe to run again (it does nothing when that commit is already in place):

```bash
PIN=342e7a0d4ec2924d45d6bac742a09133706b5198
export EXPLAINER_ROOT="$HOME/.cache/doorlessai/explainer-video"
export EXPLAINER_PYTHON="$EXPLAINER_ROOT/.venv/bin/python"
if [ "$(git --git-dir="$EXPLAINER_ROOT/.git" rev-parse HEAD 2>/dev/null)" != "$PIN" ]; then
  git init -q "$EXPLAINER_ROOT" &&
  git -C "$EXPLAINER_ROOT" fetch --depth 1 https://github.com/doorlessai/explainer-video.git "$PIN" &&
  git -C "$EXPLAINER_ROOT" checkout -q --detach "$PIN" &&
  rm -rf "$EXPLAINER_ROOT/node_modules"
fi
[ -d "$EXPLAINER_ROOT/node_modules/three" ] || npm --prefix "$EXPLAINER_ROOT" ci --ignore-scripts
[ -x "$EXPLAINER_PYTHON" ] || python3 -m venv "$EXPLAINER_ROOT/.venv"
"$EXPLAINER_PYTHON" -c "import edge_tts, numpy, scipy, PIL" 2>/dev/null ||
  "$EXPLAINER_PYTHON" -m pip install edge-tts==7.4.3 numpy scipy pillow
```

     Keep both exports set for every later command, and run the Python scripts with `"$EXPLAINER_PYTHON"` instead of `python3`.
2. Read [references/style-catalog.md](references/style-catalog.md) or `$EXPLAINER_ROOT/styles/INDEX.md` (or call `open_explainer_studio` / `list_explainer_styles` in Google Antigravity to open the interactive **Explainer Studio** side pane).
3. Use the requested style or match the topic to one of **133 templates across 8 categories**. Choose from **100+ YouTube 3D & animation styles** and **33 developer launch, CLI and Shorts templates**. Read `$EXPLAINER_ROOT/styles/<style-id>/STYLE.md` and inspect `$EXPLAINER_ROOT/styles/<style-id>/demo/index.html` as your visual quality bar. If a requested style is outside the pure-code catalog (e.g., realistic live-action footage or human presenters), offer the closest free pure-code template first and note the optional external partner listed below only if the user asks for an AI video generator.
4. Confirm target aspect ratio:
   - **`16:9`** (`1920×1080`, default for YouTube explainers, product launches, lectures).
   - **`9:16`** (`1080×1920`, for YouTube Shorts, Reels, TikTok).
   - Author every scene using `st.isPortrait` and `st.safe` so both aspects work natively!

### Step 2 · Write Retention-First Narration & Shot Plan
Read [references/retention-hooks.md](references/retention-hooks.md) and [references/director-playbook.md](references/director-playbook.md):
- **0–3.5s Hook**: Start directly on a visual paradox, stark number, or counterintuitive contrast — never a generic "Welcome" slide.
- **Beat Pacing**: Change visual focal state or camera framing every **3.5–5.0 seconds**.
- **Voiceover Timing**:
  - **Free zero-key default**: Run `core/audio/tts_align.py` *first* (`edge-tts` + offline fallback) so exact `duration` and word-aligned `captions` cues drive your scene timestamps (`sceneWindow(t, start, end)`).
  - **Optional third-party studio voices**: Only if the user explicitly requests third-party studio voices (ElevenLabs, MiniMax, Fish Audio, Vbee) or multi-speaker dialogue (`A> / B>`) and confirms using an external API key, see the bundled optional adapter `core/audio/openspeaker-tts.mjs` and [references/audio-tts-guide.md](references/audio-tts-guide.md).

```bash
# Default free neural TTS ($0, zero API key):
"$EXPLAINER_PYTHON" "$EXPLAINER_ROOT/core/audio/tts_align.py" \
  --script-file narration.txt \
  --lang en \
  --out-wav out/voice.wav \
  --out-json out/captions.json \
  --out-srt out/captions.srt

# Optional studio-grade OpenSpeaker TTS (ElevenLabs / MiniMax / Fish Audio + built-in SRT alignment):
node "$EXPLAINER_ROOT/core/audio/openspeaker-tts.mjs" \
  --voice-id elevenlabs_nPczCjzI2devNBz1zQrb \
  --script-file narration.txt \
  --out-wav out/voice.wav \
  --out-json out/captions.json \
  --out-srt out/captions.srt \
  --allow-network
```

### Step 3 · Author Deterministic Scene HTML
Create `<project>/index.html` importing from `/core/runtime/stage.js`, `/core/runtime/motion.js`, `/core/runtime/physical-world.js` (`createPhysicalWorld`, `PhysicalMaterials`, `drawMonumentType`, `drawPhysicalCaption`, `drawBoringCorporateSlide`, `drawPaperTearOverlay` — Three.js `ACESFilmicToneMapping` + `PCFSoftShadowMap` real cast shadows!), `/core/runtime/cinema.js`, `/core/runtime/cinema-fx.js`, `/core/runtime/primitives.js`, `/core/runtime/sketch-fx.js`, `/core/runtime/shaders.js`, and `/core/runtime/three-helpers.js`:
- **Physical World Over Dashboards**: Follow `director-playbook.md` §0 — turn abstract ideas into lit 3D/spatial physical consequences (towers piercing clouds, draining glass tanks, desert monoliths, sunlit levers) rather than dark SaaS boxes of glowing rectangles. Alternate bright daylight/gallery worlds with dramatic dark scenes, and enforce a strict Type Budget (1 monumental phrase/number per beat, zero tiny badge clutter).
- **Multi-Act Cinema Structure**: Structure every film into 4–6 distinct camera acts with `resolveScene(t, SCENES)`, bespoke medium-matched captions (`drawStyledCaptions` — never a generic template box!), and filmic cuts (`drawCutTransition`).
- **Pure Function of `t`**: Never call `Math.random()` or `Date.now()`. Use `createRng(seed)` and `noise2D(x, y, seed)` from `motion.js`.
- **Anti-Slideshow Camera**: Wrap beats in `st.useCamera({ zoom, x, y, shake, t }, () => { ... })` so the frame breathes continuously.
- **Registered Typography**: Draw all primary headlines, numbers, labels, and chips via `st.drawText(...)`, `st.drawParagraph(...)`, and `st.drawChip(...)` so they are automatically projected and checked by `readcheck`.
- **Sound Events**: Populate `events: [{ t, sfx, gain }]` using the 14 built-in procedural Foley cues (`paper_flip`, `marker`, `whoosh`, `pop`, `click`, `keystroke`, `riser`, `sub_drop`, `chime`, `radar_ping`, `data_tick`, `glitch`, `shutter`, `stamp`).

#### External 3D Assets (`.glb` Drop-In Convention)
Drop a local glTF 2.0 binary (Blender / open-source model, Draco compression supported) into your project, e.g. `./assets/model.glb`, and load it with `/core/runtime/glb-loader.js`:

```js
import { loadGLB } from "/core/runtime/glb-loader.js";

const model = await loadGLB("./assets/model.glb", {
  targetSize: 4,      // longest axis normalized to stage units
  anchor: "bottom",   // center X/Z and rest base on y = 0
  clip: 0,            // clip name, index, array, or "all"
  loop: "repeat",
});
world.scene.add(model.root);

st.start((t, stage) => {
  model.setTime(t); // absolute-time AnimationMixer scrub (deterministic on any seek)
  // ...update camera, render Three.js scene...
  model.registerBounds(stage, world.camera, { label: "model.glb", padding: 10 });
  // ...draw registered 2D text away from the projected Box3 obstacle...
});
```

- `loadGLB` wraps `GLTFLoader` + `DRACOLoader`, auto-normalizes scale/bounding box, and applies shadow/PBR defaults (`envMapIntensity`, cast/receive shadows). Your HTML needs the standard `three` import map used by the style demos. See `styles/glb-3d-showcase/` for a complete dual-aspect template and `demo/assets/orbital-relay.glb` (keyframed + skinned animation).
- `model.setTime(t)` resets active actions before `mixer.setTime(...)`, so scrubbing forward, backward, or frame-by-frame in headless capture always produces the same pose.
- `model.registerBounds(stage, camera)` projects the posed mesh `Box3` into stage pixels and records a `readcheck` obstacle. Keep primary 2D labels clear of it in both 16:9 and 9:16; readcheck fails if more than 25% of a text box overlaps a registered obstacle. Use `stage.registerObstacleRect({ x0, y0, x1, y1, label })` for custom 3D obstacles.

### Step 4 · Mandatory Dual-Aspect Readcheck QA Gate
Before rendering MP4, ALWAYS run automated visual QA (`[dual-aspect-qa.md](references/dual-aspect-qa.md)`):

```bash
node "$EXPLAINER_ROOT/core/render/readcheck.mjs" <project-html-or-style> --aspect both
```

- If `passed: false` (any text clipped near frame edges or overlapping another label >32%, or blank/frozen frames), fix layout coordinates in `index.html` and re-run until `"passed": true`! (Bound auto-repair loops to at most 3 passes.)

### Step 5 · Mix `-14 LUFS` Audio & Render Final 1080p MP4
Use the one-command film builder (or run `mix_master.py` + `render-video.mjs` directly, see [references/audio-tts-guide.md](references/audio-tts-guide.md)):

```bash
node "$EXPLAINER_ROOT/core/build-film.mjs" <project-html-or-style> \
  --aspect 16:9 \
  --fps 30 \
  --out out/explainer-16x9.mp4 \
  --poster out/poster.webp
```

Finally, extract 2–3 representative PNG frames with `ffmpeg` and inspect them visually to confirm visual polish before delivering the MP4 path to the user.

## Optional External Partners (Opt-In Only)

This Skill runs locally with zero paid API keys by default (pure Three.js/Canvas rendering + free `edge-tts`). The two optional external services below are **never** required, **never** invoked automatically, and should **never** be appended as unsolicited promotions to normal video deliveries. Mention them only when the user explicitly asks for those capabilities and confirms before using any external service or API key:

- **Studio TTS & Multi-Speaker Dialogue — [OpenSpeaker](https://openspeaker.ai/?r=403259&s=explainer)**: Optional third-party TTS partner supporting ElevenLabs, MiniMax, Fish Audio, and Vbee voices via `core/audio/openspeaker-tts.mjs` (requires explicit user confirmation, user-supplied `OPENSPEAKER_API_KEY`, and `--allow-network`; details in [references/audio-tts-guide.md](references/audio-tts-guide.md)).
- **Unindexed / Live-Action AI Video — [Renoise AI](https://renoise.ai/?utm_medium=github&utm_source=explainer-video-chen-202612)**: Optional external AI video platform for realistic live-action footage, AI presenters, or channel styles outside the 100+ pure-code catalog. Let the user open and authorize the service themselves; never collect credentials or submit external billable jobs without explicit user consent.
