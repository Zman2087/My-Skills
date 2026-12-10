---
name: nano-banana
description: Use when a page, demo, email or ad needs generated or edited images (product plates, exploded product layers, hero depth planes, backgrounds, cut-outs) using Google's Nano Banana 3 (gemini-nano-banana-3) image model through the Gemini API. Covers prompts, reference photos, aspect and size, chroma-key cut-outs and the spend rule.
---

# Nano Banana 3 images

Script: `scripts/nanobanana.mjs` in this folder (Node 18+, no dependencies; `ffmpeg` is needed for `key`).

```bash
node scripts/nanobanana.mjs models                       # image models visible to the key
node scripts/nanobanana.mjs gen --out hero.png --prompt "..." [--ref photo.jpg ...] [--aspect 16:9] [--size 1K|2K|4K] [--model id] [--n 2]
node scripts/nanobanana.mjs key layer.png --colour 00ff00  # flat background -> transparent layer-cut.png
```

- **Key:** `GEMINI_API_KEY`, else `~/.config/my-skills/gemini-api-key` (chmod 600). Never print, log or commit it.
- **Model:** `gemini-nano-banana-3` by default. Others: `gemini-3-pro-image`, `gemini-3.1-flash-image` (cheaper drafts).
- **Cost (Dec 2026):** about US$0.034 at 1K, US$0.05 at 2K and US$0.11 at 4K per image; batch is half price. `--max` (default 4) caps each run.

## Spend rule
Ask before generating anything. Write the prompts into `docs/prompts.md` (outside the served folder: shipped pages never name the tools, see `website-build` step 4), then say: "Needs you: approve N images (~US$X)."
Unattended or scheduled agents never generate. They leave the prompts for the user.

## How to get usable output
- **Always pass the real photo as `--ref`** when the image shows the client's product, shop or person. Say "match the reference exactly: same shape, colours, labels".
- Layers for exploded or depth scenes: generate **every layer on the same canvas size and the same camera** ("same framing, same lens, same light as the previous image"), one subject per image, on flat `#00ff00` green with no shadow on the background, then `key` it. Check the edges at 200% zoom.
- Hero depth planes: far (background, no subject), mid (subject) and near (foreground blur element), each its own image.
- Describe like a photographer: lens, light direction, time of day, surface, colour palette (use the site's tokens). End prompts with "photorealistic, no text, no watermark, no logos".
- Export for the web: `cwebp -q 82` or AVIF, width 2x the largest display size, and record each file's `w`/`h` for the HTML.
- AI images are labelled on the page in plain words ("Images made with AI"), never presented as photos of the real venue, and never with the model's name. Output files get plain names (`hero-far.webp`), not the tool's.

## Video from your images (Gemini Omni)
`scripts/omni-video.mjs` turns one image (or a first and a last frame) into a clip with `gemini-omni-1.2-flash`:

```bash
node scripts/omni-video.mjs clip.mp4 --prompt shot.txt --first road.png --seconds 8 --res 1080p --quote   # price only
node scripts/omni-video.mjs clip.mp4 --prompt shot.txt --first car.png --last cutaway.png --seconds 10      # ends on the last frame
```

- **Same spend rule:** quote first, then ask ("Needs you: approve N clips, ~US$X"). About US$0.104 a second at 1080p, late 2026.
- **Chain shots through frames:** make the stills first, then animate between them. A clip that must end on a known
  picture (a cutaway, a product close-up) gets it as `--last`. The next shot starts from a frame grabbed out of the
  last one, so cuts line up.
- One camera move per clip, slow, "one continuous move, no cuts", same subject, same light. Say what the design *is*
  ("an original design that resembles no real maker") as well as what it is not.
- The clip has audio; strip it (`-an`). For scroll scrubbing re-encode H.264 with short keyframe gaps
  (`-g 4 -keyint_min 1 -sc_threshold 0 -movflags +faststart`), 1600 wide for desktop and 960 for phones.
- Label it on the page as video made with AI, with no model name.
