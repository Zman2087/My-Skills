# Intake: one round of questions, then build

The aim is a finished, showcase-level site from **one prompt plus one round of answers**. Ask everything that changes
the build *before* the first line of code, in a single message (in Claude Code, one `AskUserQuestion` call with up to
four questions; elsewhere a short numbered list). Every question carries a recommended default, so "go with your
picks" is a complete answer. After that, decide and build. Come back only for money you were not already given, going
live, or a fact only the user knows.

Skip any question the prompt already answers. Never ask what you can find out (their site, files, brand assets).

## The questions (pick the four that matter most for this brief)

1. **The story and the feel.** "What should it feel like, and what's the reference?" Offer 2–3 concrete grammars
   with one-line previews, for example *car commercial* (one long take, film then product), *Apple product page*
   (calm, exploded, specs), *editorial* (long read, photos). Default: the grammar scroll-craft picks for the brief.
2. **What's real.** "Do you have footage, photos or a 3D model?" Default: generate stills, then video from them.
   Real material always wins; generated material is labelled.
3. **Film, 3D or both.** "Should the product be film (most lifelike, fixed path) or interactive 3D (drag to turn,
   click parts to learn) or both?" Default: **both**, film for the story, a matched cut into 3D for the product.
   Offer an **A/B pair** (two pages, one switch in the header) only when the user can't choose; build one first.
4. **Budget for generation.** "Up to how much can I spend on images and video?" Give the quote: images about
   US$0.05 each at 2K (a full-bleed hero plate needs 4K, about US$0.11), video about US$0.10 a second at 1080p (check current prices). Default: enough for the planned
   shots plus one retake each. This answer is the approval; don't ask again inside it.
5. **Interaction and sound.** Drag to turn, click to learn, hover details? Sound? Default: drag and click on;
   **no sound** (synthesised engine or ambient sound reads as cheap; real recorded sound only if they supply it).
6. **Pace.** Default: **slow**. Explainers are for understanding: parts move one at a time, everything eases toward
   its scroll target, nothing jitters on a fast wheel, and what opens out folds back in.
7. **Where it goes.** Preview only, or a domain? Default: local preview; live only on an explicit "go live".

## A demo for a real business (a prospect)
The audit and their public channels answer most of the questions, so usually nothing needs asking:
- **Feel:** the closest proven recipe, rebranded to *their* brand (SKILL.md step 0): their logo colours, fonts,
  signage and the look of their own posts. No new palette.
- **What's real:** their own photos, prices, hours, services and reviews, from their site, Google profile and socials,
  each with its source noted. Gaps get visible placeholders, never invented facts. Health practitioners and other
  regulated trades may not be allowed testimonials or outcome claims: check before showing reviews.
- **The one problem:** the demo fixes the single biggest problem the audit found (no online booking, a broken phone
  layout, no prices), and that fix is the page's peak or its main action.
- **Budget:** none unless the user approved one; their real photos come first.
- **Where it goes:** a private preview only, `noindex`, until the business agrees.

## Defaults that hold unless the user says otherwise
- Phones get their own framing (crop points, caption placement, a smaller video file).
- Reduced motion and no-JS show stills and the full text.
- Captions are real text, short, plain; no hype, no invented specs.
- Generated people, products and brands are fictional and look it: no real maker's look-alikes.

## Then pick a recipe
`references/recipes.md` has the two proven builds, step by step: the **product showcase** (film into a 3D model you
can take apart) and the **service brand site** (depth hero, finder, a pinned map or process scene, data-driven
listing pages, enquiry). Name the recipe in BRIEF.md; most requests are one of the two with a different subject, and
the proven demo behind it is rebranded, not redesigned (SKILL.md step 0).
