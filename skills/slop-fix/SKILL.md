---
name: slop-fix
description: Use when an existing page, site, demo or AI-generated build needs to stop looking generated and start looking professionally made. "Remove the slop", "make this look pro", "clean this up", "polish", "this looks like a template", "fix the scroll", "edit this to scroll-craft standard". An audit, edit plan and edit pass using scroll-craft's method (journey, feeling curve, one peak, device variety, depth hero, taste rules) on top of hallmark's redesign record, proven with before/after evidence.
---

# Slop fix: professional edits to an existing page

The standard is **scroll-craft** (`../scroll-craft/SKILL.md`, its `references/taste.md`, `feel.md`, `devices.md`, `hero-depth.md`, `uniqueness.md`). This skill applies that standard to a page that already exists. You edit it, you don't start over, and you prove it got better.

Slop is anything that shows nobody decided: defaults, filler, symmetry for its own sake, motion with no reason, claims with no source. A professional edit makes each of those a decision, or deletes it.

## Depth (pick the lightest that fixes it, and say which)
| Depth | Keeps | Changes | When |
|---|---|---|---|
| **polish** | system + layout | only the tells: copy, contrast, states, motion feel, tokens, assets | "polish", "clean up", "fix what looks AI" |
| **restyle** | layout | type, colour, spacing, motion, hero depth | "keep the layout", "looks cheap" |
| **rework** | content + wiring | structure: journey, grammar, devices per beat, peak, signature move | "this looks like a template", "make it an experience", or the audit says the concept is the problem |

Default to **polish**. Go deeper only when the request says so or the audit shows polish can't fix it. A polish that finds the concept wrong says so and recommends rework. It never sneaks a rework in.

**Always kept, at every depth:** every fact, price, name and quote (nothing invented, nothing dropped); every link, form field, id, handler and script hook; the client's brand (logo, named colours, fonts); legal and consent text word for word. In git, start from a clean tree so the edit is one readable, revertable diff.

## 1. Record the before
```bash
node ../hallmark/scripts/sloplint.mjs <site> --render --before      # findings + .hallmark/before.json (links, fields, hooks) + screenshots
node scripts/slopscan.mjs <site>                                     # scroll-craft hard rules + house rules (em dashes, cues, counters, scrub video, CDN, ...)
node ../scroll-craft/scripts/serve.mjs --root <site> --port 4500 &
node ../scroll-craft/scripts/shoot.mjs --url http://localhost:4500 --out lab/before
node ../scroll-craft/scripts/shoot.mjs --url http://localhost:4500 --out lab/before-m --width 390 --height 844
```
**Look at `lab/before/sheet.png` before reading the lint output**, so the linter doesn't write the verdict.

## 2. Diagnose like scroll-craft
Write `EDIT-PLAN.md` beside the page:
1. **The read, in four lines:** what the page is for (audience and the one action), what works and stays (at least one thing), what reads as generated (the worst tells), what's broken.
2. **The journey it has vs the journey it needs:** list the sections as beats. Any section that serves no beat gets cut or merged.
3. **Feeling curve, felt cold:** scroll it and write one word per section. Two neighbours with the same feeling means one is filler. Where is the peak? Is there one, or three competing?
4. **Device audit:** the device per section (scroll-craft `devices.md`). Same device twice in a row, fewer than four families, or everything centred and faded-in means it's a template.
5. **Hero:** is there real depth (separate planes, occlusion, different rates) or one image with fading text? Headline ≤ 2 lines, sub ≤ 20 words, CTA visible without scrolling, ≤ 4 text elements.
6. **The fixes, ranked by how much each changes the read**, each tagged with its depth and the rule it answers. Recipes are in `references/fixes.md`.

Under explicit delegation ("just fix it"), carry on. Otherwise show the read and the top fixes in one message, then carry on unless told to stop.

## 3. Edit, in this order (the cheapest fix with the biggest effect first)
1. **Truth and words:** remove invented stats, testimonials and logos (list them for the owner), filler verbs, em dashes, scroll cues, counters and eyebrows. Rewrite each line from facts already on the page, in the customer's words. Log every changed line, before and after.
2. **Hierarchy:** pass the squint test (taste.md). One primary element per screen. Type scale, spacing rhythm, measure 60–75ch, vary the anchor (lead, trail, split, not centred everywhere).
3. **Surface:** tokens only; no gradient text, glows, glass as decoration, coloured left bars, cards inside cards; a scrim only behind the text.
4. **Hero depth:** rebuild as planes per `hero-depth.md` with the client's own photos (cut-outs) or approved Nano Banana plates, with a separate phone composition.
5. **Motion:** scroll devices carry the motion (scroll-craft engine `data-sc-*`, or Motion `scroll()`); everything else is small (UI under 300ms, ease-out, no `scale(0)`). House rules from motion-dev (Rules 5–13): smoothed progress, room per pin, **whatever opens out folds back in** before the next section, no layer edges in a layered hero, no layout shift from JS-added classes. Reduced motion means fewer and gentler, not zero.
6. **Rework only:** new grammar and device per beat, one peak with the biggest span, one bespoke signature move, a close that resolves. Clear the fingerprint gate (`uniqueness.md`).
7. **Assets:** re-encode scrub clips with `../scroll-craft/scripts/encode.sh` (dense GOP, no audio, a phone version). Generating new images is a spend, so ask first (`nano-banana`).

## 4. Prove it
```bash
node ../hallmark/scripts/sloplint.mjs <site> --render --kept         # content and wiring kept, gates now pass
node scripts/slopscan.mjs <site>                                     # 0 FAIL; every WARN fixed or justified in EDIT-PLAN.md
node ../site-qa/scripts/clip-check.mjs <site> index.html
node ../scroll-craft/scripts/shoot.mjs --url http://localhost:4500 --out lab/after            # + --width 390 --height 844, + --reduced-motion
```
Then the rest of the `site-qa` table (Lighthouse, `page-check.mjs` cls, hero-edges, form-fit, names).
Then the feel check again, cold: one word per section, compared with the intended curve. Put `lab/before/sheet.png` and `lab/after/sheet.png` side by side and look at them.

## Report
Depth used and why; the four-line read; before and after counts (sloplint FAIL, slopscan FAIL/WARN); the top changes with the rule each answers; changed copy lines; anything removed that the owner must re-supply (stats, reviews); before/after contact sheets; and what wasn't verified (a real phone, live data).
