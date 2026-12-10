# Edit plan: Fernhill Coffee

**Depth: rework.** The concept is the template, so polish can't fix it. Every section has the same shape: a counter, an eyebrow, a centred gradient heading, a subtitle, then a grid of identical glass cards. Removing the tells would leave a clean version of the same template. The page has no journey and no peak, and its most interesting fact (the roaster sits behind the counter, and a batch takes about twelve minutes) is buried in a card. Content and wiring are kept. Structure, grammar, devices, hero and motion are rebuilt.

Fernhill Coffee is fictional. Its facts are the same in both versions: a roaster and cafe in Fernhill at `[street address]`, roasting on site on Tuesdays and Fridays, about twelve minutes a batch, the eight-item menu with prices, oat or soy milk for 80c, House blend at $18 for 250g and $60 for 1kg, ground to order free, the hours, and `[phone]` and `[email]`.

## 1. The read, in four lines

- **For:** people who live or work nearby. The one action is to come in or **order ahead**. Buying beans comes second.
- **Works, and stays:** the photo of the roaster's cooling tray, the honest facts (roast days, the menu and prices, the hours), the order and beans links, and the sign-up form.
- **Reads as generated:** purple-to-blue gradient text on a coffee shop, "Elevate your mornings, one cup at a time", em dashes in every paragraph, ✨ eyebrows over every heading, `01 / 05` counters, "Scroll to explore" with a mouse icon, three emoji cards, glass everywhere, an invented stats row (10k+, 4.9★, 15+, 100%), three made-up testimonials and a "Most popular" tag nobody measured.
- **Broken:** every element fades up through a hand-rolled IntersectionObserver with no reduced-motion handling, and with JS off the whole page stays at opacity 0. The page uses `transition: all`, a nav at `100vw`, `overflow-x: hidden` and a full-frame 65% black overlay on the hero. The form shows a fake "Thanks for subscribing!" alert when nothing was sent.

## 2. The journey it has vs the journey it needs

| Has (sections) | Beat it serves | Verdict |
|---|---|---|
| Hero (centred claim, 2 buttons, 3 badges, scroll cue) | none clearly; it's a slogan | rebuild as **Recognition** |
| 01 Why Fernhill: 3 cards + stats row | filler, plus invented proof | cut. Keep the one real fact (roasted here, Tue/Fri, ~12 min) as **Curiosity** |
| 02 Menu: 8 glass cards with emoji | Range | keep the content; rebuild as ruled rows on its own paper |
| 03 Beans: 2 pricing cards | Range again (same feeling as menu) | merge into the roast peak, which folds back into "Take a bag home" |
| 04 Testimonials | invented proof | **cut** (owner must supply) |
| 05 Visit + newsletter | Commitment | keep; make it the resolving close; sign-up goes to the footer |

Needed journey: **Recognition** (your morning cup, from the roaster's tray) → **Curiosity** (the roaster sits behind the counter) → **Delight, the peak** (watch one batch roast green to brown) → **Appetite** (the menu) → **Resolve** (come by: open now, hours, order ahead).

## 3. Feeling curve, felt cold (before)

Hero: *generic*. Why Fernhill: *generic*. Stats: *suspicious*. Menu: *busy*. Beans: *salesy*. Testimonials: *suspicious*. Visit: *flat*.

Hero and Why Fernhill give the same feeling side by side, and so do Stats and Testimonials. There is no peak, so every section is the same loudness. The ending is a four-column footer.

Intended curve (after): warmth → curiosity (quiet, the silence before the peak) → **delight** (peak, the largest span on the page) → appetite → resolve.

## 4. Device audit

| Before | Device |
|---|---|
| every section | centred heading + fade-up + card grid |

One device family, centred everywhere, everything faded in: it's a template.

After (filmic one-shot grammar, 5 acts, about 9 viewport-heights at 1280x800):

| Beat | Device | Why |
|---|---|---|
| Recognition | `pin` + parallax planes (tray far, headline between, cup and beans near) | depth from above, like looking down at a table |
| Curiosity | `flow` + `kinetic` heading | a quiet document moment before the peak |
| **Peak** | `pin` + bespoke roast scene (signature move), span 3.2 | the one thing to remember |
| Appetite | `flow` + `reveal` wipe on the photo, sticky photo column, light paper ground | a hard ground change says "menu" |
| Resolve | `pin` + greet-and-hold cue, the hero's cup set down | the page ends where it started |

That's five families (parallax, flow/in, kinetic, pin, reveal) and never the same device twice in a row. Anchors vary: lead bottom-left, left stacked into a staircase, left column over a right drum, split photo and list, split text and cup.

**Grammar: filmic one-shot**, carrying the burden of proof. A neighbourhood cafe is one linear morning, and the visitor should feel carried from the cup to the roaster to the counter.
- **Chaptered editorial** bans a media hero, and the depth hero is required here.
- **Live surface** is for software.
- **Continuous world** needs worldflight video, and there's no video budget.
- **Typographic poster** bans the photographs this place needs.
- **Gallery** bans a hero claim.
- **Split stage** needs a two-sided argument.
- **Rhythmic cutlist** suits energy brands and bans the pin the peak needs.

**Signature move:** a batch roasts under your scroll. A porthole of green beans opens out to fill the frame while the drum turns. The beans regrade from green through yellow to brown, a clock counts from 0:00 to 12:00 (from the page's own "about twelve minutes"), and the roast stages light in order. Then the scene folds back into the porthole, and the steps hand over to "Take a bag home" with the bean prices.

Tell-someone sentence: *"it's the site where you scroll and the beans roast from green to brown under your thumb."*

**Fingerprint check** against the two rows in the local registry (a gallery build and a split-stage build): this build differs on grammar, nav, hero device, act shape, close and signature move, so 6 of 6 for both rows. No row was appended, because this task was confined to `examples/`.

## 5. Hero check

**Before:** one photo under a full-frame 65% black overlay, two blurred purple and blue blobs, and fading text. It has no depth. The headline runs 8 words over 2 lines plus an em dash, the subtitle is 28 words, and there are 8 text elements (eyebrow, h1, sub, 2 buttons, 3 badges) plus a scroll cue. The CTA is visible.

**After:** three planes. The far plane is the cooling tray, at the slowest rate with a slow push-in. The headline sits between the planes. The near planes are a true-alpha cut-out of the cup, which overlaps the end of "back." and so sits in front of the type, plus a blurred cut-out of roasted beans at the fastest rate. The headline is 6 words on 2 lines, the sub is 12 words, and there's one CTA plus one text link: 4 text elements. The scrim covers only the corner behind the copy. On phones the type sits above the subject, the cup moves to the lower right partly off-frame, the beans plane is dropped and travel is ×0.6.

## 6. The fixes, ranked by how much each changes the read

| # | Fix | Depth | Rule it answers |
|---|---|---|---|
| 1 | Rebuild the structure as a journey with one peak (the roast scene) and a resolving close; cut the card-grid sections | rework | scroll-craft feel.md §1–2 (curve, one peak, ending resolves); uniqueness.md §2–3 (grammar, signature move) |
| 2 | Remove invented stats, testimonials, the "4.9 Rated" badge and "Most popular"; list them for the owner | rework (truth) | hallmark Floor 8 (46a); taste.md "no invented statistics" |
| 3 | Depth hero from the library photos: tray far, headline between, cup and beans near (true alpha), separate phone composition | rework | hero-depth.md; slop-fix fixes.md "Hero depth" |
| 4 | Rewrite every line from the facts: no "elevate", "seamless", "unlock", "next-level" or em dashes; plain and warm; one label per action ("Order ahead", "Buy beans") | polish | taste.md refuse list (filler verbs, em dash); fixes.md "Words" |
| 5 | Delete eyebrows, `01 / 05` counters, the scroll cue and mouse icon, and the emoji icons | polish | house overrides (no eyebrows); scroll-craft hard rules; hallmark Floor 9, 11 |
| 6 | Surface: drop the purple-to-blue gradient text, glows, glass and the full-frame overlay; tokens only; fern-dark palette with one crema accent and a sage paper for the menu | restyle | taste.md Colour (AI-purple trap, palette trap); hallmark Floor 1, 11; gate 65 avoided |
| 7 | Motion: scroll-craft engine for acts, smoothed progress (170ms) for the scenes, open → hold → fold back in, Motion only for button press and hover, transform/opacity/clip-path only, no `transition: all` | rework | motion-dev rules 1, 2, 8, 9; taste.md Motion |
| 8 | Reduced motion and JS-off show the full page as a static composition (the porthole split green and brown); no pinned scroll space when motion is reduced | restyle | hallmark Floor 7 (27, 62); devices.md reduced motion |
| 9 | Menu as ruled price rows (tables, tabular numerals) beside one big photo, not 8 emoji cards | rework | taste.md Cards; fixes.md "Three identical feature cards" |
| 10 | Form: no fake success. It says nothing was sent until an endpoint exists | polish | hallmark gate 70 (fake send) |
| 11 | Self-host fonts (Fraunces and Manrope, OFL), the engine and Motion; no CDN | polish | house rule (no CDNs) |

## Owner must supply (removed, not replaced)

- Stats row: "10k+ Happy Customers", "4.9★ Average Rating", "15+ Origins Roasted", "100% Ethically Sourced". Supply real, sourced figures if wanted.
- Testimonials from "Sarah M.", "James K." and "Priya R." Supply real reviews with permission and attribution.
- Hero badge "⭐ 4.9 Rated" and pricing tag "Most Popular". Supply a real rating source or sales data.
- Claims with no fact behind them: "Ethically Sourced", "We partner with farmers around the world", "Community First". Supply sourcing details if true.
- The nav link to `#reviews` was removed along with the testimonials section.
- Real contact details for `[street address]`, `[phone]` and `[email]`, the real order and beans URLs (currently `example.com` placeholders), and an endpoint for the sign-up form (`data-endpoint=""`).
