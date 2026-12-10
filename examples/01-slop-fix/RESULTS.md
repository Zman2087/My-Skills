# Results: slop-fix on Fernhill Coffee

`before/` is a deliberately typical AI-built landing page for a fictional neighbourhood roaster and cafe. `after/` is the `slop-fix` edit at **rework** depth, to the scroll-craft standard. The facts, links and form are the same in both. Reasoning is in [EDIT-PLAN.md](EDIT-PLAN.md) and photo credits in [CREDITS.md](CREDITS.md).

Open `before/index.html` and `after/index.html` from a local server (for example `npx serve`).

## The numbers

Raw output is in `results/`.

| Check | Before | After |
|---|---|---|
| `slopscan` (slop-fix) | **38 FAIL, 25 WARN** | **0 FAIL, 0 WARN** |
| `sloplint` (hallmark, static tier) | **121 FAIL, 11 REFLEX, 23 WARN** | **2 FAIL, 0 REFLEX, 0 WARN** |

Before, slopscan by rule: em-dash 10, transition-all 6, gradient-text 6, purple-blue-gradient 6, section-counter 5, scroll-cue 2, layout-animation 2, reduced-motion 1 (all FAIL). WARNs: filler-verb 9, glass 6, glow 3, img-size 2, hand-rolled-scroll 2, overflow-hidden 1, full-frame-scrim 1, eyebrows 1.

**The two FAILs left in the after are both in `after/scrollcraft.css`,** the scroll-craft engine stylesheet. It's copied unchanged, as the skill requires ("never edit the engine per-project"):

- **62 (hidden at rest):** the engine sets `[data-sc-in]` to `opacity: 0` until its script runs. The page cancels this without editing the engine. `site.css` makes every `[data-sc-cue]`, `[data-sc-in]` and `[data-sc-reveal]` visible unless the page script has added `.fh-live`, which it only does when motion is allowed and the engine has mounted. Screenshots with JS off and with reduced motion show every section (see "Verified").
- **67 (tracked caps label):** the engine's `.sc-label` class is uppercase and tracked. This page never uses that class.

`sloplint --render` could not run: no puppeteer-core was available on this machine, so both sloplint runs are the static tier only.

## Grammar, peak and signature move

- **Grammar:** filmic one-shot, 5 acts, about 9 viewport-heights at 1280x800. The plan says why the other seven grammars lost.
- **Hero:** three planes from above. The roaster's cooling tray is the far plane, the headline sits between, and true-alpha cut-outs of a cup and a scatter of beans are the near planes, each moving at its own rate. The cup overlaps the end of the headline. Phones get their own composition: type above, the cup lower right, no beans plane, travel ×0.6.
- **Peak and signature move:** a batch roasts under your scroll. A porthole of green beans opens out to fill the frame as the drum turns. The beans regrade from green to brown, a clock runs from 0:00 to 12:00 (the page's own "about twelve minutes"), and the roast stages light in order. Then it folds back into the porthole, and "Take a bag home" takes the place of the steps. It gets the largest span on the page (3.2 viewports desktop, 2.5 phone).
- **Close:** "Come by for a cup." with a live open-now line worked out from the published hours, the hours table, the address, and the cup from the hero set back down.

## Top changes and the rule each answers

1. **Structure rebuilt around a journey with one peak.** The card-grid sections became recognition, curiosity, peak, appetite and resolve. (scroll-craft `feel.md` §1–2, `uniqueness.md` §2–3)
2. **Invented proof removed:** the stats row, three testimonials, "4.9 Rated" and "Most popular". (hallmark Floor 8 / gate 46a; `taste.md` no invented statistics)
3. **Depth hero** built from library photos cut to true alpha, with a separate phone composition. (`hero-depth.md`; slop-fix `fixes.md` Hero depth)
4. **Copy rewritten from facts only.** No filler verbs or em dashes, and one label per action ("Order ahead", "Buy beans"). (`taste.md` refuse list; `fixes.md` Words)
5. **Template labels deleted:** eyebrows, `01 / 05` counters, "Scroll to explore" and its mouse icon, emoji icons. (house overrides; scroll-craft hard rules; hallmark Floor 9 and 11)
6. **Surface:** purple-to-blue gradient text, glows, decorative glass and the full-frame overlay are gone. Every colour and font is a token: fern-dark ground, one crema accent, sage paper for the menu, a scrim only behind the copy. (`taste.md` Colour and Text over media; hallmark Floor 1 and 11)
7. **Motion:** the engine drives the acts, each act's progress is smoothed at 170ms, the peak opens, holds and folds back in, and Motion handles only button press and hover. Only transform, opacity and clip-path animate. (motion-dev rules 1, 2, 8 and 9; `taste.md` Motion)
8. **Reduced motion and JS-off show the whole page.** The roast becomes a static porthole split green and brown, and nothing takes pinned scroll space. (hallmark Floor 7 / gates 27 and 62)

Also: the menu is ruled price rows instead of eight emoji cards, the form no longer fakes success, and fonts, engine and Motion are all self-hosted.

## Copy, before → after

| Where | Before | After |
|---|---|---|
| Title | Fernhill Coffee \| Elevate Your Coffee Experience | Fernhill Coffee: roaster and cafe, Fernhill |
| Hero eyebrow | ✨ Specialty Coffee Roasters | (removed) |
| H1 | Elevate Your Mornings — One Cup at a Time | Roasted out back. Poured out front. |
| Hero sub | Experience the perfect blend of passion and craft — seamlessly roasted in-house and served with love in the heart of Fernhill. Your journey to the perfect cup starts here. | Small-batch coffee, roasted behind the counter and poured from 6:30 weekdays. |
| Nav CTA | Get Started | Order ahead |
| Hero buttons | Order Ahead / Explore Menu | Order ahead / See the menu |
| About heading | Crafted for the Modern Coffee Lover | The roaster sits behind the counter. |
| Roast fact | Every batch is roasted right here behind the counter on Tuesdays and Fridays — about 12 minutes of pure craft. | Every batch is roasted right here, on Tuesdays and Fridays. Each one takes about twelve minutes, start to finish. Here’s one. |
| Peak heading | (none) | Twelve minutes in the drum. |
| Menu heading | Discover Your Perfect Cup | The menu |
| Menu sub | Handcrafted beverages and fresh bites, made to elevate every moment of your day. | Espresso is the House blend. The filter is a single origin that changes every few weeks. |
| Menu items | "Bold, rich and perfectly balanced" and other taglines | names and prices only; "Banana bread, toasted with butter", "Sourdough toast, butter and jam" |
| Milk note | 🌾 Oat or soy milk +$0.80 | Oat or soy milk is 80c extra. |
| Beans heading | Fresh Beans, Delivered to Your Cup | Take a bag home |
| Beans | 250g Bag $18 "Perfect for trying something new" / 1kg Bag $60 "For the true coffee enthusiast" / Shop Now | House blend, 250g $18 / House blend, 1kg $60 / Ground to order: Free / Buy beans |
| Visit heading | Your New Favourite Spot Awaits | Come by for a cup. |
| Newsletter | Join the Fernhill Family ✨ / Subscribe to our newsletter and never miss a roast day — exclusive perks delivered seamlessly to your inbox. / Subscribe | One email on roast days, nothing else. / Sign me up |
| Form result | alert "Thanks for subscribing! ☕✨" (nothing was sent) | "Nothing was sent: this form is not connected yet." |
| Footer | Elevating mornings, one cup at a time. / © … All rights reserved. Made with 💜 | Fernhill Coffee is a fictional cafe, made up for this example. |

## Removed: the owner must supply

- The stats (10k+ customers, 4.9★ rating, 15+ origins, 100% ethically sourced), the three testimonials, the "4.9 Rated" badge and the "Most popular" tag. Re-add only with real, sourced figures and real, attributed reviews.
- The "Ethically sourced", "partner with farmers" and "Community first" claims, unless they can be backed with specifics.
- The `#reviews` nav link (its section is gone).
- Real `[street address]`, `[phone]` and `[email]`, the real order and beans URLs (now `example.com` placeholders), and an endpoint for the sign-up form.

## Verified

- Desktop screenshots (1280x800) through `scripts/demo-capture.mjs` and a targeted capture at hero 0 and 0.7, the behind-the-counter section, and the roast at 0, 0.12, 0.35, 0.5, 0.62, 0.78 and 0.95. I looked at each one. The hero headline is readable with the cup overlapping its end, the peak opens, regrades, holds and folds back, and the menu and close are clean.
- Phone screenshots (390x844) at the same kinds of positions. Phone-specific problems found and fixed: the headline breaking into four lines, a misaligned drum, and a split-header layout in the second section.
- Reduced motion (desktop) and JavaScript off (phone): every section shows, nothing is clipped, and the roast is a static green and brown porthole with the steps and bean prices.
- `clip-check` (site-qa) reported **all clear** at 1440, 1100 and 390 with no sideways scroll. It was run from a temporary copy that skips a candidate instead of crashing when its capture box falls outside the viewport (the unmodified script crashed on this page). That means it skipped its only masked candidates, the three kinetic lines of "The roaster sits behind the counter.". Those lines were checked by eye in screenshots instead (they have no descenders).
- The engine and Motion files are byte-identical to the repo's copies.

## Not verified

- **A real phone.** Headless Chromium can't reproduce iOS scrolling, the iOS URL bar, or Low Power Mode. The pinned scenes should be checked on a device.
- **Smoothness by eye in a live recording.** Screenshots show states, not frame rate. The progress smoothing is in code (170ms ease toward the target) but wasn't filmed.
- **sloplint's render tier**, which needs puppeteer-core (not installed), and **scroll-craft's `shoot.mjs` harness** (contrast-at-brightest-frame and dead-scroll report). Contrast was judged from screenshots only.
- **The open-now line uses the visitor's clock and time zone.** A real shop should pin its own time zone.
- **The form endpoint and the order and beans links are placeholders.**
- No row was appended to the scroll-craft fingerprint registry, because this example was built inside `examples/` only.
