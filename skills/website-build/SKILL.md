---
name: website-build
description: Use when building any new website, landing page, client demo or campaign page from scratch to deploy. The end-to-end pipeline: one round of intake questions up front, then scroll-craft (brief, journey, grammar, feeling curve, peak, depth hero, verify), with hallmark as the floor, motion-dev for micro-motion, nano-banana for assets, slop-fix/site-qa for verification and a preview-first ship step, so every build comes out the same way regardless of which agent runs it. For an existing page use slop-fix.
---

# Website build: the whole pipeline

This is the build order. **scroll-craft is the spine**: its SKILL.md (with the house overrides at the top) is the method, and the steps below are where the other skills plug in. Each step names the skill that owns the detail. Fixing a page that already exists is `slop-fix`, not this. Read that skill's `SKILL.md` when you reach the step.
If your harness cannot load skills by name, open `../<skill>/SKILL.md` relative to this file.

## 0. Intake and brief (no code yet)
- **Ask once, then build.** Run the single round of questions in `references/intake.md` before anything else: the
  feel and reference, what's real, film or 3D or both (offer an A/B pair), the generation budget, interaction and
  sound, pace. Each with a recommended default. Skip what the prompt already answers. The budget answer is the
  spend approval for the planned shots.
- Then follow the matching recipe in `references/recipes.md`: the **product showcase** (film that plays, scroll
  into the product, the 3D model lifts out of the film, comes apart, drag and click to learn) or the **service brand
  site** (depth hero with a finder, proof row, tiles, one pinned signature scene, listing and detail pages from one
  data file, enquiry). For a person's own site: the **workbench portfolio** (the bench from above comes apart, a
  phone on it plays the real work, then a sideways strip with a phone beside it) or the **two-sided split** (two
  plates, the person across a draggable divider that swaps their outfit, a row-for-row ledger, one side takes the
  page). Each recipe lists its assets, its build order and its checks; C and D have starter files in
  `references/starters/`.
- **One idea per page, followed all the way through** (`references/recipes.md`, "What made these work"). Every
  section serves the one signature idea or is set in its terms; a page that stacks several unrelated moves reads as
  generated however good each move is.
- Who is the business, who visits, what the one action is (book, call, order, enquire).
- Collect only **real** facts: name, suburb, hours, services, prices, photos. Anything unknown becomes a visible placeholder such as `[ABN]` or `[price]`, and you list them at the end.
- **Rebrand, don't reinvent.** A site or demo for a real business (a client, or a prospect you hope to win) uses that business's own brand: logo colours, fonts, photos, prices and hours, read from their site, Google profile and socials, never from memory. A fictional showcase demo copies the design system (palette, type, components) of a proven demo you already have, and changes only the name, copy and images. Either way, start from the closest recipe in `references/recipes.md` and change the subject. Never invent a palette: agent-picked themes (teal and gold, sage and coral, oat paper and a didone) all converge on the same generated look. With only brand colours known, take the neutrals as tints of the brand's dark colour and the type and components from the proven demo; if text on the accent fails contrast, put the dark brand colour on it instead of white. A rebrand still clears the Floor (step 2): whatever the source demo does that breaks it (eyebrow labels, say) goes.

## 1. Plan: `scroll-craft` Steps 0–2
- `BRIEF.md` (self-authored under delegation for a direct build request; client facts only from real sources), the **journey** (4–7 beats), a **grammar** chosen from all eight (say why the others lost), the **feeling curve** with one peak, one **signature move**, and the **score table** (one device per beat, ≥4 families, never the same twice in a row).
- Clear the **fingerprint gate** against the workspace `FINGERPRINTS.md` (`node scroll-craft/scripts/workspace.mjs` prints it) (≥4 of 6 dimensions against every row).
- Depth hero planned per `hero-depth.md`, with a separate phone composition.

## 2. Floor and direction: `hallmark`
- Hallmark's Floor binds on top of scroll-craft's taste rules: tokens at `:root`, no `transition: all`, `overflow-x: clip`, focus-visible, reduced-motion fallback, no invented metrics or testimonials, no eyebrows or tracked-caps labels, no purple-blue gradients, no emoji icons.
- Use its direction step for type and palette only when there is neither a brand nor a proven demo to rebrand (step 0). Write the direction at the top of the main CSS (grammar, hero, signature move).

## 3. Assets: `nano-banana` (paid, so ask first; the intake budget counts as asking)
- Prefer the client's own photos and footage. Generated images are for depth planes, exploded product layers and gaps.
- **Plan about 7 to 10 purpose-made images per page** in the brief, each with a job (plate, cut-out, state, section
  picture), all in one light and lens. A page with none reads as generated; the recipes list theirs.
- **Never generate without the user's OK.** Write the prompts and the count first ("Needs you: approve N images, about US$X").
- Label AI images plainly ("Images made with AI"), never as photos of the real venue. Match the real product.
- Video: generated with `nano-banana/scripts/omni-video.mjs` or supplied. H.264 with short keyframe gaps (`-g 1` to `-g 4`) for scrubbing, no audio, a poster image, and a smaller file for phones.
- **Quality floor.** Media quality is the first thing a visitor judges, so it beats file size on a showcase.
  - Encode films from the highest-quality source, never from an earlier re-encode, and never below the source's resolution.
  - Use CRF 16 to 18 with the slow preset, at least 4 to 8 Mbps for 1080p screen content, and `-movflags +faststart`.
  - A showcase film is 1920×1080 or larger. 960×540 under 1 Mbps visibly sank a page that was otherwise good.
  - Film to play (not scrub): keyframes every 1 to 2 s, and no transforms or filters on it while it plays.
  - Shoot screenshots at `deviceScaleFactor: 2` and serve them with `srcset`.
  - Compare one frame of each film, and each image, at 100% against its source. Anything visibly softer goes back.
  - With no budget for new images, say what that costs the page instead of quietly downgrading.
- **Lint is a floor, not the goal.** Never change real content, such as a product name or a person's words, or remove a working design choice just to clear a lint gate. Explain the exception instead.

## 4. Build: `scroll-craft` Step 4
- Rebranding a proven demo: start from its files and keep its scroll machinery. Otherwise start from `scroll-craft/references/template.html`, copy `engine/scrollcraft.{js,css}` in with the code unchanged (served as `assets/vendor/scenes.{js,css}`, see "Never name the tools"), theme with tokens, write real markup with `data-sc-*` acts. Read `taste.md` before writing markup.
- Static HTML + CSS + vanilla JS, no framework or build step unless asked. Everything the page loads lives in its own folder (no CDNs; fonts may come from Google Fonts).
- Semantic HTML, real text over imagery (never text baked into images), `alt` on every image, explicit `width`/`height`.
- Plain warm copy, short sentences. Lead with the customer's outcome. No hype words.
- SEO basics: unique `<title>` and meta description, Open Graph tags, JSON-LD `LocalBusiness` (facts must match the visible copy), `robots.txt`, `sitemap.xml`. Demos get `noindex`.
- **Never name the tools.** No tool, model, library or skill names anywhere a visitor can see: copy, alt text, captions, HTML/CSS/JS comments, file and folder names, data files, view-source. Vendored engines and libraries go in `assets/vendor/` under neutral names (`scenes.js`, `anim.js`), licence text kept. Lint the source, then ship a copy with comments stripped from HTML, CSS and JS (that removes the template's header and the lint stamp too). "Images made with AI" in the footer is the honest label. Prompt logs, briefs and build notes live in `docs/`, outside the served folder.
- **Booking and enquiry forms fit one screen on desktop** (`references/recipes.md`, "Every recipe").

## 5. Motion: scroll-craft devices + `motion-dev`
- Scroll devices (scrub, pin, pan, reveal, parallax, kinetic) come from the scroll-craft engine. Motion 15.0.2 (`motion-dev/vendor/motion/`) handles hover, press, `inView` and spring-driven signature moves. Never both on one element.
- Transform and opacity only. Reduced motion and no-JS show the finished page.
- The feel rules live in `motion-dev` (Rules): a showcase is bold but slow and smooth (5, 9), what opens out folds back in (8), no layout shift from JS-added classes (7), layered heroes never show a layer's edge (10), grids may fly in (11), the hero's largest element paints at once (12).

## 6. Verify: `site-qa`
Do not call it done until all of these pass:
0. scroll-craft Step 5: `shoot.mjs` at desktop, 390px and reduced motion; **read `sheet.png`**; then the cold feel check against BRIEF.md.
1. `node <slop-fix>/scripts/slopscan.mjs <site>` and `node <hallmark>/scripts/sloplint.mjs <page.html>`, both with 0 FAIL.
2. `node <site-qa>/scripts/clip-check.mjs <root> <page.html>`, with no clipped headlines at 1440, 1100 and 390.
3. Screenshot strip at 1440 and 390 for every section, and look at them yourself. Also check reduced motion and JS off.
4. The rest of the `site-qa` table: Lighthouse at mobile and desktop, `page-check.mjs` `cls`, `hero-edges`, `form-fit` and `names`, no horizontal scroll at 320px.
5. Every placeholder listed, and every fact traceable to the brief.

Append the build's row to `FINGERPRINTS.md` and commit it.

## 7. Ship
- Deploy to a preview or staging URL first, on whatever host the project uses. **Never put anything on a live public domain without the user saying so explicitly.**
- After deploying, check the live URL serves the new build, `robots.txt` is right for the environment (previews `noindex`), and HTTPS/HSTS are on.

## Report back
scroll-craft's report (grammar and why, signature move, fingerprint result, journey, feeling curve and peak, feel-check diff, score table) plus a short list: what was built, the URLs or paths, the screenshots, the placeholders still open, and the single thing that needs the user (approval, money or going live). A demo made to win a business then goes to the project's outreach step, if it has one; nobody outside is contacted without the user's OK.
