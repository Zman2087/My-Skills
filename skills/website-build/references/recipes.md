# Recipes: the builds that reach showcase level

Each recipe is the build order that has already produced a finished page. Follow it, change the subject, keep the
steps. A and B are business pages; C and D are personal pages (portfolio, résumé, a maker's own site). All sit on scroll-craft (journey, one peak, depth, verify) and hallmark (the floor). Plan in BRIEF.md: the
recipe, the shot list with costs, the copy, the placeholders.

## A. Product showcase (film into a 3D product)
Worked example: `examples/04-exploded-engine` (a fictional coupe and its V12). Use it as the starting files.

**Journey.** Establishing film that plays by itself → scroll drives the product shot to the reveal frame → the 3D
product appears exactly on the filmed one and lifts out → it runs, cut open → it comes apart slowly → hold: drag to
turn it, click any part for a two-line card → it goes back together → turn it once more → end.

1. **Stills** (`nano-banana`, about US$0.05 each): establishing shot, product shot, and the reveal frame (cutaway,
   open lid) made with the product shot as reference, same framing.
2. **Film** (`nano-banana/scripts/omni-video.mjs`, about US$0.10 a second): clip 1 from the establishing still,
   clip 2 from the product shot with the reveal frame as `--last`. One slow camera move per clip, no audio.
3. **Encode** both clips into one file for scrubbing: `ffmpeg -i in.mp4 -an -c:v libx264 -g 4 -keyint_min 1
   -sc_threshold 0 -movflags +faststart -vf scale=1600:-2`, plus a 960-wide copy for phones.
4. **Play, then scrub.** The film autoplays muted through clip 1 and holds on its last frame. The first scroll
   takes over and `currentTime` follows smoothed scroll progress through clip 2 (`CLIP1` in `engine3d.js`).
5. **The 3D product**, built in code with three.js (or a supplied GLB). Real parts, each a named group, each
   moving part on its own; materials matched to the film (darker than you think).
6. **Lift-out.** Draw the model at the film's camera angle, then fit it two-point: measure two features in the
   film's last frame (for the engine, the two red cam covers: threshold the colour, take the centroids), project
   the same two part anchors, and scale and move the canvas so they land on each other. Lifting eases the fit
   back to the normal framing while the film drops and fades. Change `BAY` and the two anchor names for a new
   product; the maths does not change.
7. **Teach it**: explode one part at a time along its own line, hold, labels on the parts, drag with momentum in
   any direction, click a part or its label for a card (name and two sentences), the clicked part moves further
   out, everything folds back in before the next section.
8. **Static fallback**: no JS or reduced motion shows the reveal still, the captions and three stills of the
   model.
9. **Check**: Playwright with `channel: "chrome"` (bundled Chromium has no H.264); screenshot the hand-off frame
   side by side with the film at desktop and phone; test a label click and a model click; then `site-qa`.

## B. Service brand site (depth hero, finder, signature scene, listings)
The shape for travel, trades, clinics, studios, venues: anyone who sells a choice of services. Several pages,
one data file.

**Journey.** Depth hero → it settles into an inset card with the finder → proof row → category tiles → one pinned
signature scene → featured cards → about → one call to action → footer.

1. **Depth hero**: three image planes (far, mid, near cut-out: the business's own photos cut out, or `nano-banana`
   with a chroma key for the near plane) that part slowly on scroll, every plane bled past the edges
   (motion-dev rule 10), then the full-bleed hero settles into a rounded inset card. The headline is
   one plain line; the sub line says who, where and how.
2. **Finder in the hero**: three selects that map to the data (where, how long, what style) and one button that
   opens the listing page with those filters in the query string. The first thing a visitor can do is the job
   they came for.
3. **Proof row**: four short facts that are true (group size, nights per stop, places covered, number of
   offers). No invented ratings, no logos you don't have.
4. **Category tiles**: photo tiles with a name and a live count from the data, each linking to the filtered list.
   They can fly in from off-screen (motion-dev rule 11).
5. **Signature scene** (the peak, pinned): a drawn SVG map or process diagram that animates as you scroll. For
   travel, the route draws stop to stop while the camera eases in on each stop and a stack of photo cards deals
   one per stop (days, place, one line), then pulls back to the whole route. For a trade, the same scene is the
   job from first visit to handover. End on a button and one honest note ("Sample itinerary").
6. **Featured cards**: a row of six from the data: photo, style tag, name, route or scope, length, "from" price
   marked as a sample until the client confirms it.
7. **About**: one real photo or a labelled illustration, two short paragraphs, two or three facts.
8. **Call to action**: one dark inset panel, one line, a primary and a secondary button.
9. **Pages from one data file** (`data/*.js`): list page with filters read from the query string, detail page
   from `?id=`, category page, booking or enquiry form. In a demo the form says it sends nothing; for a client, wire
   it to the backend you deploy and test it.
10. **Check**: `site-qa` on every page at desktop and phone, the finder round-trip (pick, submit, filtered list),
    a detail page for every item, the pinned scene at slow and fast scroll, reduced motion and no-JS.

## C. Personal portfolio / résumé: workbench hero
For a person whose work can be shown on screens (sites, apps, design, video): the visitor looks down at their
workbench, the bench comes apart, and the phone on it shows the real work. Light gallery look. Starter files
(mechanics only, placeholder content): `references/starters/workbench/`.

**Journey.** Workbench hero (the bench from above, a card between the planes) → the props drift off while the
phone rises and scrolls a real site, then everything folds back onto the bench → the collection: a pinned strip
of work pans sideways while a phone beside it plays each piece's mobile version → one or two "pieces" set the same
way (a side project, something to try) → about: portrait and a ruled table of work and study → contact, set like a
wall label → footer with the credits line.

1. **Bench layers** (one value drives them all). A pinned stage (`position: sticky`, `100svh` minus the nav) holds:
   the plate (a `background` image bled `inset: -40px` past every edge, scaling 1 → 1.08), five or six prop
   cut-outs, the phone, and the text card. Each prop carries its own CSS custom properties: direction `--dx`/`--dy`
   (in 3% steps, so -60 means 180% of its width), growth `--ds`, turn `--r` and fade `--fade`; one `transform`
   multiplies them all by `--p`. Props head for the nearest edge and fade halfway; the phone has `--fade: 0`, the
   largest growth (`--ds: 0.38`) and a deeper shadow, so it is what rises from the bench. Size every prop as a % of
   the stage width so the generated objects keep their real proportions to each other. One prop sits above the
   card's corner (`z-index`): the card is between the planes, not on top of a picture.
2. **The phone shows real work.** A generated phone body with a `.screen` box inset over its glass (about 6.5% /
   3.3% / 86.6% × 93.6%, radius `9% / 4.6%`), `overflow: hidden`, and inside it a tall real capture of a mobile page.
   Scroll moves the capture up by `--sp`: `travel × min(1, q × 0.55)`, where travel is the capture's height minus
   the screen's, so it never scrolls past the page's end.
3. **Scroll mapping and fold-back.** Pin height `190svh` minus the nav: just under the house range (about 200 to
   300svh), which suited a hero with one move; go longer if it feels fast. `scroll()` with `offset: ["start start", "end start"]`;
   convert to `q` = 0 at pin start, 1 at release. Accordion curve: `q < 0.58 ? smooth(seg(q, 0, 0.4)) :
   1 - smooth(seg(q, 0.74, end))` with `end = 1 + 0.18 × innerHeight / run`, so the props settle back while the
   next section rises over the bench. Skip updates under 0.0008 of progress, and load `scroll-smooth.js` first.
4. **Arrival.** Props fade in on a 0.06 s stagger and the card's secondary lines rise 14px. The `h1` stays visible
   from the first frame (motion-dev rule 12).
5. **The sideways strip** (desktop only). Section height `n × 70svh + 100svh`; a sticky stage of
   `100svh` minus the nav, two columns: the strip viewport (`overflow: clip`) and a 260px phone. `scroll()` with
   `offset: ["start start", "end end"]`: `--tx = (track.scrollWidth − viewport.clientWidth) × p`, so it ends exactly
   on the last piece. The active piece is `round(p × (n − 1))`; the phone cross-fades to that piece's capture
   (opacity, 220ms) at each midpoint, then scrolls it with `local = clamp(f − i + 0.5)` × 0.7 × travel. Pieces are
   `flex: 0 0 min(760px, 100%)`, prints capped at `56svh` so the label never drops below the fold at 1280×720.
6. **One label schema** for every piece, like a gallery wall: title, a muted "kind and place" line, one "what it
   does" line, one link. The same schema carries the side projects and the contact block, which is what makes the
   page read as one collection.
7. **Mobile composition** (under 60rem): the nav wraps and its index scrolls sideways; the card comes first, the
   bench sits under it at `68svh` with only the phone (40% wide, centred) and three props; no pin, but `--p` still
   runs over the bench's pass through the screen (`run = H`, `end = 0.96`). The strip becomes a vertical list of
   prints with their labels; the side phone is hidden.
8. **Reduced motion and no-JS**: the class that pins (`js-live`) is added by a one-line script at the top of
   `<head>` only when motion is allowed (motion-dev rule 7), and removed if Motion fails to load. Without it the
   bench is one still composition with the card centred on it, and the strip is the vertical list.

**Assets (plan 8 to 10 purpose-made).** One bench plate seen from straight above, empty in the middle, 2400×1350;
the phone body, top-down, screen empty; four to six props that say what the person does (a tool, a part, a
notebook, a cup, one hobby object), generated together on a magenta key in the plate's light and cut apart; one
picture for a side section (work in progress). Real: a tall mobile capture of every piece at `deviceScaleFactor: 2`
(780 px wide), a desktop capture at 2× served as 800/1600/2400 `srcset`, and the person's own portrait. Label the
bench as AI-made on the card and in the credits line.

**Type and palette** (copy them; they are proven): a light serif display at 300 for headings and 400 for small
headings, with a plain grotesk body, both self-hosted. Warm paper `oklch(94.5% 0.010 76)` with two darker paper
steps, brown-black ink `oklch(19% 0.024 52)`, muted `oklch(47% 0.014 60)`, a single ink-blue accent
`oklch(41% 0.075 248)` used only for link underlines and focus. Card stock: a 160° gradient between three near-white
tints, a layered warm shadow and a hairline inset border. Square corners (2 to 3px), 1px rules, prints on a white
mat with a soft shadow.

**Check.** `site-qa` plus: `hero-edges` at the widest `--p` (the plate's bleed must cover its scale); the capture in
the hero phone never shows blank below the page; the strip stops exactly on the last piece and the side phone shows
the matching site at each stop; prints and labels fit at 1280×720 and 1920×1080; CLS with the head script in place;
every screenshot sharp at 100% on a 2× screen; mobile at 390 and 320 with no sideways scroll; reduced motion and
JS off show the static bench and the list.

## D. Two-sided split with a draggable divider
For a person (or a business) with two sides that answer each other: day job and after hours, studio and
workshop, before and after. Dark look. Starter files (mechanics only): `references/starters/split-seam/`.

**Journey.** Split hero: two full-height plates, side A on the left, side B on the right, the person standing across
the middle, one headline in two halves → the divider tips toward side B as you scroll, then folds back → the ledger:
two columns, row for row, each side A row answered by a side B row → the take-over: side A slides off the left edge
and side B fills the page with the work and the one action → footer.

1. **Layers**, bottom to top: plate B, plate A, the headline, person B, person A, the divider, then the chrome
   (name, the two side labels, the copy panel, the AI note). Side A shows left of the divider: plate A and person A
   each sit in a wrapper with `overflow: hidden` moved by `translateX((d − 100)%)` whose content moves back by
   `translateX((100 − d)%)`. That reveals exactly the left `d%` with transforms only (clip-path also works but is
   a paint property; prefer the wrapper). The two people share one geometry (`bottom: 0; left: 50%; height:
   min(86svh, 940px)`), so the outfit changes exactly where the divider passes over them.
2. **The divider.** A full-width track moved by `translateX((d − 50)%)` puts its centre at `d%` with no pixel maths;
   inside it a 44px-wide hit area (`role="slider"`, `tabindex="0"`, `touch-action: pan-y` so vertical swipes still
   scroll a phone), a 1px line, a 28×56 grip, and the two side labels riding either side of it.
   Its value is the user's position `u` plus a scroll shift `s`, clamped to 3 to 97. Pointer: `pointerdown` on the
   handle, `setPointerCapture`, `pointermove` sets `u` from `clientX` relative to the stage. Keyboard: arrows ±4,
   Shift ±10, Home and End to the stops. `aria-valuenow` follows, and `aria-valuetext` reads in words ("Half and
   half", "Mostly side B"). The portrait's `alt` describes both halves; the clipped copy is `aria-hidden`.
3. **Scroll.** Hero pin `190svh`, `scroll()` with `offset: ["start start", "end start"]` and the same accordion curve
   as recipe C (open by 40%, hold, fold back from 74% to just past release). The curve drives `--p`: plates drift up
   at different rates (−50 and −110 px, scaled 1.1 so no edge shows), the headline −48px, the person +24px; and it
   shifts the divider `s = −18 × e` (−12 on phones) toward side B, back to the even split by the hand-off.
4. **The ledger.** Two columns with a 1px centre rule and a sticky row of the two side names. Every row is a pair
   with real content on both sides: a fact and its answer, a figure and its counterpart, a screenshot. The side A
   cell lands first, its side B answer 0.22 s later (`inView`, once).
5. **The take-over** (desktop). Section `180svh`, sticky stage; side B's content is the base layer, and a side A
   panel (half width, side A's background, its name set large and one summary line) covers the left half and
   slides off with `translateX(q × −101%)`, `q = smooth(seg(p, 0.08, 0.72))`. It ends with side B alone: the work
   grid and the one action. This is the page's end, so it does not fold back.
6. **Mobile composition**: the person drops to `min(50svh, 460px)` and stands on the copy panel (`bottom: 168px`;
   the panel's top hides the cut edge); the headline halves sit above, smaller; side labels and the AI note go (the
   credits line keeps the label). The divider still drags. The ledger stacks into alternating bands, each opened by
   its side's name. The take-over unpins and the side A panel is hidden.
7. **Reduced motion and no-JS**: the divider still drags and answers the keyboard under reduced motion (that code
   runs before the motion check). Nothing pins; the split sits at 50/50; the ledger and the work are plain sections.
   With JS off the split is a still image of both halves.

**Assets (plan 7 to 10 purpose-made).** Two plates, one per side, 1200×1600, same time of day, lens and eye level so
the seam reads as one place cut in two; the person twice in the same pose, framing and light, side A's outfit and
side B's (start from a real photo with the person's consent, make the second from the first as the reference, both on
a magenta key, cut out, then check the two line up by toggling them); one picture for each ledger row that has no
real screenshot (three to five); optionally one for the take-over. Real: the person's photo, screenshots at 2×.

**Type and palette** (copy them): one variable grotesk with a width axis, display at weight 300 and
`font-stretch: 125%`, body at normal width, self-hosted. Midnight blue paper `oklch(14% 0.048 264)` with two lighter
steps (side A's panels use the second), near-white ink `oklch(95% 0.016 250)`, muted `oklch(73% 0.04 256)`, one
light-blue accent `oklch(80% 0.11 230)` for the primary button only. Square buttons, 1px rules, plates under a
top-and-bottom veil so the headline always reads.

**Check.** `site-qa` plus: drag with a mouse, with touch (vertical swipes on the handle still scroll), and with the
keyboard; the divider never leaves 3 to 97; the two outfits line up at every position; `hero-edges` with the plates
at full drift; at the hand-off the split is back to 50/50; the take-over ends with no sliver of side A; a screen
reader reads the slider's label and value; mobile 390 and 320; reduced motion (divider still works) and JS off.

## What made these work
C and D came out of one brief alongside two weaker options; the difference is these four things, and they apply to
every recipe.
- **One idea per page, followed all the way through.** C is a bench and the phone on it: the hero, the strip, the
  side pieces and the contact block all use the bench's objects and the gallery label. D is two sides: every section
  is a pair, and the page ends with one side taking over. The weaker options stacked several unrelated ideas on one
  page; each was fine on its own and the page read as generated. When a section does not serve the one idea, cut it or
  set it in the idea's terms.
- **Purpose-made images, about 7 to 10 per page.** Plan them in the brief, each with a job (a plate, a cut-out, a
  state, a section picture), made for this page in one light and one lens. Having none was the clearest tell on the
  weaker options. Generated ones are labelled; the person and their work stay real.
- **The media quality floor** (`SKILL.md` step 3). The weaker options shipped films at 960×540 under 1 Mbps and
  1× screenshots; the refined build encoded them at 1920×1080, 4 to 7 Mbps H.264, and shot every
  capture at 2× (780px phone captures, 2400px desktop `srcset`). Soft media undoes a good layout.
- **Real content kept as is.** Names, titles, figures and the person's own words go in exactly as the source has
  them. One weaker option reworded real content to clear a lint rule; explain the exception instead (lint is a
  floor, not the goal).

## Every recipe
- Copy is plain and short; facts are real or a visible placeholder; generated images and film are labelled.
- **Booking and enquiry forms fit one screen on desktop**: options side by side (chips or a segmented row, not a
  long list), fields in two columns, a short textarea (3 rows). The header's "Book" link lands with the whole form
  visible under the sticky header (`scroll-padding-top` on `html` = header height plus a gap). Checked at 1280×720,
  1440×900 and 1920×1080 with `site-qa` `page-check.mjs form-fit`.
- **Phones get a simpler page, not a squeezed one.** Walk it at 390×844 as a visitor before calling it done:
  - **No text over moving imagery.** Put captions on a solid band (one fixed band, faded in with the scene, not one per section, which slides across the picture at hand-offs). Put the subject in the top part of the screen and the words below it. Over a film, the scrim behind the words is at least 0.9 opacity.
  - **The subject fits the width.** Pull the 3D camera back by about `1 / aspect` on tall screens.
  - **Cut what is tiny.** Drop readouts and stat strips under 13px rather than shrinking them.
  - **Shorten the scroll.** Pinned scenes run at about 60% of their desktop length. Aim for a phone page under about 15 screens.
- Whatever opens out folds back in before the next section; motion eases toward its scroll target (about 0.14 s)
  so a fast wheel never jitters.
- Ship to a preview first; production only on the user's say-so.
