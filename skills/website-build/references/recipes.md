# Recipes: the two builds that reach showcase level

Each recipe is the build order that has already produced a finished page. Follow it, change the subject, keep the
steps. Both sit on scroll-craft (journey, one peak, depth, verify) and hallmark (the floor). Plan in BRIEF.md: the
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

## Both
- Copy is plain and short; facts are real or a visible placeholder; generated images and film are labelled.
- **Booking and enquiry forms fit one screen on desktop**: options side by side (chips or a segmented row, not a
  long list), fields in two columns, a short textarea (3 rows). The header's "Book" link lands with the whole form
  visible under the sticky header (`scroll-padding-top` on `html` = header height plus a gap). Checked at 1280×720,
  1440×900 and 1920×1080 with `site-qa` `page-check.mjs form-fit`.
- Whatever opens out folds back in before the next section; motion eases toward its scroll target (about 0.14 s)
  so a fast wheel never jitters.
- Ship to a preview first; production only on the user's say-so.
