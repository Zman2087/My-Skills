# Slop → professional: fix recipes

Each row: the tell, why it reads as generated, the professional edit. Rule sources: scroll-craft `taste.md` / `feel.md` / `devices.md` / `hero-depth.md`, hallmark Floor, motion-dev house rules.

## Words
| Tell | Edit |
|---|---|
| "Elevate your X", "seamless", "unlock", "next-level" | Say the outcome with a fact from the page: "Book a cut in 30 seconds, from your phone." |
| Em dash joins | Split into two sentences, or use a colon. |
| "Scroll to explore", arrow, mouse icon | Delete. Make the hero's lower edge show the next section a little (a crop or overlap) so continuation is visual. |
| `01 / 06`, `002 · Services` | Delete. Real section headings do the work. |
| Eyebrow over every heading | Delete. If the heading was figurative ("Where the magic happens"), the plain label becomes the heading ("Our studio"). |
| Hero with 6+ text items (badges, stats, trust strip) | Headline (≤2 lines) + one sub line (≤20 words) + one CTA. Move the rest to its own section. |
| Big-number stat row with no source | Remove; list it for the owner. Replace with one concrete, checkable fact in prose. |
| Three identical feature cards | One clear statement plus a list, or a single image with annotated callouts, or ruled rows. Vary the object per section. |
| Generic CTA labels ("Get started", "Learn more") everywhere | One action, one label, used everywhere: "Book a table". |

## Layout and hierarchy
| Tell | Edit |
|---|---|
| Everything centred | Vary the anchor per section: lead, trail, split, full-bleed. Centre only the moment that deserves it. |
| Same section shape repeated | Different layout family per section; no zigzag more than twice. |
| Even greyness (fails the squint test) | One dominant element per screen: scale the headline up and the supporting copy down; add real whitespace around the primary item. |
| Long lines | Measure 60–75ch; body 17–20px; line-height 1.5–1.6; headings line-height 0.95–1.1, tight tracking. |
| Split header (giant headline left, tiny paragraph floating right) | Stack, or anchor the paragraph to the headline's baseline grid. |
| Hero overflows the viewport on a laptop | Fit at 1366×768: `min-height: 100svh`, clamp() type, CTA above the fold. |

## Surface
| Tell | Edit |
|---|---|
| Gradient text, neon glow, purple-to-blue | Flat ink, weight and size for emphasis; offset+blur shadows (`0 8px 24px rgb(0 0 0 / .12)`). Brand palette only. |
| Glass panels everywhere | Glass only where it solves something (a nav over video). Otherwise solid surface tokens. |
| Full-frame dark overlay on hero image | A scrim gradient only behind the copy block: `linear-gradient(to top, rgb(0 0 0 / .55), transparent 55%)` on the copy side. |
| Cards in cards, coloured left bars | Flatten: one surface level, hairline dividers. |
| Emoji as icons | One icon set (Lucide or Phosphor) at one stroke weight, or no icons. |
| Stock-looking AI people | Client's real photos; else products, places and hands; AI images labelled as illustrations. |

## Hero depth (scroll-craft standard)
Single image + fading text → planes:
1. **Far:** clean plate (background, subject removed). **Mid:** subject cut-out with a true alpha. **Near:** foreground element (leaf, glass rim, counter edge) cut-out.
2. The headline sits **between** mid and near, so the near plane partly covers it at rest and stays readable.
3. Rates: far `data-sc-parallax="0.12"`, mid `0`, near `-0.25` (or Motion `scroll()` with the same ratios). Small differences read as premium; big ones read as a gimmick.
4. Phone: its own crop and fewer planes (usually far + mid), travel × 0.6.
5. Reduced motion: the static composition still shows the depth (occlusion), with no movement.

## Motion
| Tell | Edit |
|---|---|
| Everything fades up on entry the same way | Entrances only where they mean something; one engineered peak (a scrub, a reveal, a pin) with the most scroll room. |
| Jumpy scroll-linked motion | Smooth the progress (engine lerp or `scroll-smooth.js`), ~200–300svh per pinned desktop scene. |
| Pinned scene ends fully open, or dead scroll after | Open → hold → **fold back in**; the next section overlaps the close. |
| `transition: all`, animating width/top | `transform`/`opacity` (+ `clip-path` wipes), named properties, ease-out `cubic-bezier(.23,1,.32,1)`. |
| Hover motion on touch | Gate with `@media (hover: hover) and (pointer: fine)`. |
| Scrub video stutters | Re-encode: `bash ../scroll-craft/scripts/encode.sh in.mp4 assets/x.mp4` (+ `mobile`). |
| Custom cursor, scroll-jacking, smooth-scroll libraries | Native cursor and native scroll; the devices supply the feel. |

## The close
A footer is not an ending. The last section **resolves**: the one action again, in the page's own visual language, held on screen. Contact details in a calm block, not a link farm.
