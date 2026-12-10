# Build report: Kiln & Clay

A scroll-craft build for a fictional ceramics studio that sells handmade
tableware and runs weekend wheel-throwing classes. The page has one action:
book a class. **The brief was self-authored under explicit creative delegation,
not taken from an interview** (see `BRIEF.md`).

Open it locally with `python3 -m http.server 4611` from `site/` and go to
`http://127.0.0.1:4611/`.

## Grammar: filmic one-shot

The page plays as one continuous take through a pot's life: hands on the
wheel, the weekend's steps, the drying rack, the kiln, the shelf, and then the
booking. Each act hands its subject to the next, so the visitor stays in one
process the whole way down.

Why the other seven lost:

| Grammar | Why it lost |
|---|---|
| Editorial | Built for long reading and a title-page hero without media. This visitor wants to feel the clay, not read an essay. |
| Live surface | No software or live data to show. A dashboard surface would be pretend. |
| Continuous world | Needs video legs with seams that match, ideally one world shot through. The library only has unrelated stills, and paid generation was ruled out. |
| Typographic poster | Lets type carry the page. The asset here is tactile (wet clay, fire), and type alone would throw that away. |
| Gallery | Suits a buyer picking objects. The action is booking an experience, and captions under photos can't answer "what happens on the day?" |
| Split stage | Needs a real two-sided argument, and it bans full-bleed media before the resolve, which would rule out the depth hero. There is no genuine "versus" here. |
| Cutlist | An energy grammar: fast cuts and no parallax. That is the opposite of the patience the brief asks for. |

**Deviation, stated:** a filmic one-shot usually ends on a pinned spotlight or
magnet close. This one ends on a flow act (booking panel beside a still photo,
then the footer). After a 3.6-viewport pin at the peak, a form you can actually
fill in needs to stand still, so the close is held still on purpose.

## Signature move: fire the kiln

Act 4 pins for 3.6 viewport heights, and your scroll is the firing. One value,
`--heat` (0 to 1), drives everything:

- The stage ground blends from soot to deep ember (`color-mix`).
- A glow and a firebox light, screen-blended over the real kiln photo, rise
  with the heat.
- A large readout counts from 20 °C up to 1,240 °C and back down. It is
  `aria-hidden` and rounded to tens.
- Four steps (100 °C water, 573 °C quartz, 1,000 °C bisque, 1,240 °C glaze)
  light up as the readout passes each one.
- The fixed bar's wordmark warms with the kiln.

The timeline follows the accordion rule: it heats (0.08 to 0.45), holds at
peak (0.45 to 0.60), then cools (0.60 to 0.94) while the line "Then a full day
to cool. Open the door early and the glaze cracks." comes in. The scene is cold
again before it leaves, so the act never ends open. It is driven by
`Motion.scroll` through `scroll-smooth.js`, which smooths it so it glides
rather than tracks the wheel 1:1. Under reduced motion it uses the raw
(unsmoothed) callback: the state still follows the scroll position, but
nothing eases or drifts.

## Depth hero, honestly described

- **Far plane:** the Odisha wheel photo as a full-bleed plate, with a
  half-size blurred copy faded in over it as the scene opens.
- **Near plane:** a `clip-path` polygon crop of the **same photo**: the hands
  and the clay cone. It is **not a true alpha cut-out** (no segmentation or
  generation was allowed). Both planes scale about the clay's contact point
  (42% 68.7%), so the crop stays aligned with the plate. The near plane grows
  slightly faster and drifts up a little.
- **Shadow layer:** a blurred black copy of the same crop sits between the
  planes, so the near plane separates without an outline.
- **Headline:** between the planes, to the right of the cone on desktop.
- **Rates:** restrained. Far scales 1.05 to 1.00. Near goes to 1.11 and moves
  0.8% up. On phones the travel is cut to 60%.
- **Phone composition:** it does not just squeeze the desktop. The plate is
  sized to 250vw and centred on the cone, its bottom fades out, and the copy
  sits full width in the dark band underneath.

The polygon edge can show faintly against the motion-blurred wheel at full
open. That is where the honest crop is weakest.

## Fingerprint gate

Workspace: the `SCROLLCRAFT_HOME` set for this task. The registry was
**empty**, so the gate passes trivially (there was no earlier row to differ
from). This row was appended:

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|
| kiln-and-clay (2026-12-10) | filmic one-shot | thin fixed bar (wordmark + one ghost CTA), bar ink warms with the kiln's heat | two-plane photo depth: far plate + clip-path near crop of the same frame, headline between, scale about the clay's contact point | pin (hero) / pan (weekend rail) / flow (authored silence, wipe) / pin PEAK (kiln) / flow (kinetic shelf) / flow (booking + footer) | flow close: booking panel beside one still photo, form in page, footer credits | fire the kiln: one --heat value regrades stage, photo glow, firebox, readout (20 to 1,240 to 20 degC) and the bar; heats, holds, cools | dark soot ground, ember accent only at peak | 4611 |

## Journey, feeling curve, peak

| # | Beat | Intended feeling |
|---|---|---|
| 1 | Hands on the wheel: "Make the bowl you eat from." | Curiosity |
| 2 | The weekend, step by step | Ease |
| 3 | The pots rest (authored silence) | Patience |
| 4 | The kiln fires (**peak**) | Awe |
| 5 | The shelf: what came out of that kiln | Pride |
| 6 | Book a class | Resolve |

The peak is act 4. At 3.6 viewport heights it has the most scroll room on the
page, and it makes the biggest visual change (the whole stage regrades). Act 3
is the quiet that leads into it: one line on near-black, with no image and no
motion other than a single wipe.

## Feel check (cold, before rereading BRIEF.md)

I scrolled once at reading pace from the final contact sheets and live pages,
then wrote one word per act:

| Act | Felt | Intended | Diff |
|---|---|---|---|
| 1 Hero | Drawn in | Curiosity | Matches |
| 2 Weekend | Orderly | Ease | Close. The settling slots make it calm, not busy. |
| 3 Rest | Quiet | Patience | Matches |
| 4 Kiln | Heat | Awe | Matches. It reads as the biggest thing on the page. |
| 5 Shelf | Plain | Pride | **Missed.** It reads as a list, not as something to be proud of. |
| 6 Book | Settled | Resolve | Matches. The last screen stands still with the footer and credits. |

What I changed after the feel check and the screenshot rounds:

- Hero: the old copy faded slowly into the beat line, so mid-scroll both read
  as grey. The headline's fade-out window is now tighter (`0 0.92 0 0.12`).
- Hero: the shadow plane is stronger and now shares the far plane's transform.
  This removed an outlined-polygon look.
- Kiln: the cooling line's cue window is wider, so it fully arrives on phones
  too.
- Act 3: the wipe direction was corrected to read left to right.

Not changed: the shelf. The fix would be a photo of real tableware, but act 4
(kiln) and act 6 (booking) are both led by photographs. A photo-led act 5
would put two photograph-led sections in a row, which the Hallmark floor bans.
The library also has no tableware shot of the right quality. A real studio
should give this act its own product photography, shot as a plate row. Until
then, act 5 is the weakest beat.

Peak check: yes, act 4 is the largest change on both contact sheets. Silence
before the peak: yes (act 3). The ending resolves: yes.

## Score table

| # | Act | Device family | Span | Notes |
|---|---|---|---|---|
| 1 | Hero | **Pin + parallax planes** | 2.2 | Depth hero; the copy swaps lead line for beat line |
| 2 | Weekend | **Horizontal pan** | 3.0 | Rail of five steps; each slot settles as it reaches the centre |
| 3 | Rest | **Flow + reveal wipe** | flow | Authored silence, one clip-path wipe |
| 4 | Kiln (PEAK) | **Pin + bespoke scrub** | 3.6 | Fire the kiln (signature move) |
| 5 | Shelf | **Flow + kinetic type** | flow | Kinetic headline, staggered list |
| 6 | Book | **Flow + pointer micro-motion** | flow | Motion press/hover springs on buttons, in-page form |

Six different devices, from five families: pin, pan, reveal, kinetic and
pointer. No device repeats in two adjacent acts. The largest span is the peak.

**Video:** none. No library clip fit the one-shot, and the stills plus the
kiln's CSS fire carry the page under the 2 MB rule without one.

**Generated assets:** none. No paid or free image or video generation was
used. All photographs come from the Wikimedia library (see `CREDITS.md`).

## Verification

Checked with screenshots, looked at frame by frame:

- **Desktop 1440x900:** `demo-capture.mjs` (8 shots), targeted captures at
  hero and kiln progress points, and the scroll-craft `shoot.mjs` harness (33
  samples). Result: no dead scroll, no console errors, no failed requests, all
  cues at or above 4.5:1 contrast over media at their worst frame.
- **Phone 390x844:** the same three methods, plus a check at 320x640. Result:
  no dead scroll, no horizontal overflow at any width, contrast passes.
- **Reduced motion:** `--reduced-motion` with both demo-capture and the harness.
  The full page shows, the kiln state follows the scroll with no easing, and
  there is no dead scroll.
- **JavaScript off:** a full-page capture. Every act shows as a normal
  stacked document: the rail wraps, the hero and kiln copy stack, cues are
  visible, and the form is reachable.
- **Keyboard:** tabbing goes skip link, wordmark, bar CTA, hero CTA, form
  fields, button, then the credit links. Every focused element is on screen
  and opaque once the scroll settles.
- **Lint:** `slopscan`: 0 FAIL, 0 WARN (`results/slopscan.txt`). `sloplint`:
  2 FAIL, 1 REFLEX, 0 WARN (`results/sloplint.txt`). All three findings are
  inside `scrollcraft.css`, the engine file that must be copied unchanged:
  - `[data-sc-in]` hidden at rest. Rule 62. The page counters this with
    `.no-js` overrides, and the JS-off capture confirms it.
  - `.sc-label` uppercase tracked and monospace. Rules 67 and 64. That class
    is never used in this page's markup.

  The page's own CSS and HTML lint clean.

Harness note: the shoot harness reports the kiln gauge as a "cue that never
peaks" at 0.78. This is a false positive. The harness keys each cue by its
text, and the gauge's text changes every frame (the temperature). The same
element measures at opacity 1.00 from 1,030 °C through 790 °C in the desktop
report.

Not verified:

- A real phone, or iOS Safari specifically. Only Chromium emulation was used.
- Lighthouse scores and layout-shift numbers (not run).
- The sloplint render tier (no puppeteer-core available).
- The booking form does not submit anywhere. It validates its fields, then
  says plainly that this is a demonstration and nothing was sent.
