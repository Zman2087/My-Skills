# Examples

Real output from the skills, run by an agent following this repo's rules. Each folder has the source, the lint results, the agent's own plan and report (including what it couldn't verify), and photo credits. Business names, addresses and prices are invented for the demo and marked as placeholders.

To run one locally, serve the folder (`npx serve examples/01-slop-fix/after`) and scroll.

## 01 · slop-fix: a generated café page, edited to scroll-craft standard

`slop-fix` on a typical AI-built landing page for a fictional café.

| Before | After |
|---|---|
| ![Before: purple gradient headline, eyebrow pill, scroll cue, fake rating badges](01-slop-fix/media/before-desktop-01.webp) | ![After: a depth hero with the cup in front of the headline and the roaster behind](01-slop-fix/media/after-desktop-01.webp) |

| Check | Before | After |
|---|---|---|
| slopscan | 38 FAIL, 25 WARN | 0 FAIL, 0 WARN |
| sloplint (static) | 121 FAIL, 11 REFLEX, 23 WARN | 2 FAIL (both in the unchanged scroll-craft engine CSS, not used by the page) |

**What changed:** gradient text, the em dashes, the hype copy, the eyebrow pills, the section counters, the scroll cue, `transition: all` and the invented stats and reviews came out. In went a filmic five-act page with a depth hero. The peak is a batch roasting under your scroll: beans turn from green to brown, a clock runs to 12:00, the roast stages light up in turn, then the scene folds back in. Phones get their own layout. Reduced motion and no-JS show the whole page.

![The roast scene: a clock at 5:36 and the roast stages lighting up](01-slop-fix/media/after-desktop-03.webp)

[![Before and after, from the promo video](01-slop-fix/media/preview.webp)](01-slop-fix/media/promo.mp4)

Videos: [60 s promo with music](01-slop-fix/media/promo.mp4) · [before, 15 s](01-slop-fix/media/before-desktop.mp4) · [after, 15 s](01-slop-fix/media/after-desktop.mp4) · [after on a phone](01-slop-fix/media/after-mobile.mp4). The plan is in [EDIT-PLAN.md](01-slop-fix/EDIT-PLAN.md) and the results in [RESULTS.md](01-slop-fix/RESULTS.md).

## 02 · scroll-craft build: a pottery studio from a one-line brief

`website-build` with full creative delegation, for a fictional pottery studio.

![Hero: hands throwing a pot, headline "Make the bowl you eat from."](02-scroll-craft-build/media/desktop-01.webp)

**Grammar:** a filmic one-shot following one pot from wheel to rest, kiln, shelf and booking. **Signature move:** "fire the kiln". The scroll is the firing: the stage warms from soot to ember, a readout climbs from 20 to 1,240 °C and lights each stage, then it cools back down so the act closes.

![The kiln act at 480 °C](02-scroll-craft-build/media/desktop-04.webp)

[![Before and after, from the promo video](02-scroll-craft-build/media/preview.webp)](02-scroll-craft-build/media/promo.mp4)

| Check | Result |
|---|---|
| slopscan | 0 FAIL, 0 WARN |
| sloplint (static) | 2 FAIL, 1 REFLEX, all in the unchanged engine CSS |
| Checked | Desktop and 390 px phone, reduced motion, JS off, keyboard, text contrast over photos (≥ 4.5:1), no sideways scroll from 320 to 1440 px |

Videos: [60 s promo with music](02-scroll-craft-build/media/promo.mp4) · [before, 15 s](02-scroll-craft-build/media/before-desktop.mp4) · [after, 15 s](02-scroll-craft-build/media/after-desktop.mp4) · [after on a phone](02-scroll-craft-build/media/after-mobile.mp4).

The "before" for this build is [`slop-baseline/`](02-scroll-craft-build/slop-baseline/): a page written to look like what a one-shot AI prompt returns for the same brief (purple gradients, emoji badges, invented stats and five-star quotes). It is a deliberate counter-example, made for the comparison, and marked as such in its source. On it, slopscan finds 16 FAIL and sloplint 104 FAIL. See also [BRIEF.md](02-scroll-craft-build/BRIEF.md) and [BUILD-REPORT.md](02-scroll-craft-build/BUILD-REPORT.md).

## 03 · product-docs: a docs site generated from the product

`product-docs` on the notes API, MCP server and CLI that the `new-app` templates make. The API, MCP and CLI reference
pages are generated from the OpenAPI file, the running MCP server and the CLI's own `--help`, then built into plain
HTML with Markdown copies and `llms.txt`. See [03-product-docs](03-product-docs/README.md).

| Home | MCP tools reference |
|---|---|
| ![Docs home](03-product-docs/media/docs-home.jpg) | ![Generated MCP tools table](03-product-docs/media/docs-tools.jpg) |

## 04 · A V12, from the road to the crankshaft

Made like a car commercial: AI film of a fictional coupe on a mountain pass drives into the engine bay, where the
filmed engine becomes a running 3D V12 built in code and lifts out of the car. It comes apart slowly; drag it any way
and click parts to learn what they do. See [04-exploded-engine](04-exploded-engine/README.md).

[![The V12 pulling apart and going back together](04-exploded-engine/media/preview.webp)](04-exploded-engine/media/v12-engine.mp4)

| Check | Result |
|---|---|
| slopscan / sloplint | 0 FAIL / 0 FAIL |
| Checked | Desktop and 390 px phone, reduced motion, no console errors |

## Phone views

| 01 after | 02 |
|---|---|
| <img src="01-slop-fix/media/after-mobile-01.webp" width="300" alt="Café page on a phone"> | <img src="02-scroll-craft-build/media/mobile-01.webp" width="300" alt="Pottery page on a phone"> |

Photos come from Wikimedia Commons under CC licences and are credited in each example's `CREDITS.md` and page footer. Examples 01 and 02 use no AI-generated images. Example 04's road, car and film are AI-generated, of a fictional car, credited in its `CREDITS.md`; its engine is a 3D model built in code. The videos' music is synthesised from scratch for them, so there is nothing to license.
