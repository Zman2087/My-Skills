---
name: site-qa
description: Use before calling any web page, demo or site change finished. The verification gate. Anti-slop lint (hallmark sloplint), clipped-headline check, screenshot strips at desktop and phone, reduced-motion and no-JS checks, Lighthouse, layout shift, layered-hero edges, booking-form fit and shipped tool names. Evidence before claims.
---

# Site QA gate

Run everything, read the output, and look at the screenshots yourself. "Should be fine" is not a result.

| Check | Command | Pass |
|---|---|---|
| Anti-slop floor | `node ../hallmark/scripts/sloplint.mjs page.html` | 0 FAIL |
| scroll-craft hard rules | `node ../slop-fix/scripts/slopscan.mjs <site>` | 0 FAIL, WARNs fixed or justified |
| Clipped headlines | `node scripts/clip-check.mjs <root> index.html` (`WIDTHS=1440,1100,390` default) | no CLIPPED lines |
| Scroll screenshots | `node ../scroll-craft/scripts/shoot.mjs` (see scroll-craft `references/verify.md`) or Playwright, every ~0.5 viewport at 1440×900 and 390×844 | you've looked at each one |
| Reduced motion | Playwright `reducedMotion: "reduce"` | everything visible, no pins, no dead scroll |
| JS off | Playwright `javaScriptEnabled: false` | all content readable |
| Overflow | at 320px: `document.documentElement.scrollWidth <= innerWidth` | true |
| Real iPhones | `node scripts/phone-check.mjs <base-url> /,/page/ [--devices se,15,max]` (WebKit as iPhone SE, 15 and 15 Pro Max with Safari's bars showing; slow scroll, a screenshot every step) | 0 FAIL: no text over text, nothing covering text on the first screen or at the end of the page (chat buttons, contact bars), no sideways scroll, no visible text under 12px. Then look at every screenshot: a script can't judge contrast of text on a photo |
| Lighthouse | `npx lighthouse <url> --form-factor=mobile` and again with `--preset=desktop` | perf ≥ 90, a11y 100, CLS < 0.1, mobile LCP ≤ 2.5 s |
| Layout shift | `node scripts/page-check.mjs cls <url>` (load plus a slow scroll, 1440×900 and 390×844) | CLS < 0.1 at both (aim ≤ 0.01) |
| Layered hero edges | `node scripts/page-check.mjs hero-edges <url>` (20 scroll steps × pointer centre and corners × 1280, 1440, 1920, 390) | no layer shows its own edge (motion-dev rule 10) |
| Booking or enquiry form | `node scripts/page-check.mjs form-fit <url>` (1280×720, 1440×900, 1920×1080) | the form section fits below the sticky header, and the "Book" link lands with the whole form visible |
| Tool names | `node scripts/page-check.mjs names <served-dir>` | no tool, model or library names anywhere a visitor can see (website-build step 4) |
| Links and assets | no 404s in the network log, no console errors | clean |
| Facts | every number, name, price and review traces to the brief | no invented facts |

Playwright once per machine: `npm i -g playwright && npx playwright install chromium webkit` (phone-check needs WebKit, Safari's engine). The `page-check.mjs` modes need the page served (`node ../scroll-craft/scripts/serve.mjs --root <site> --port 4500`); `--hero`, `--layers` and `--form` take a selector when the defaults pick the wrong element.

## What to look for in screenshots
- Text over busy imagery with poor contrast. Headline descenders cut by masks. Orphans in H1s.
- A pinned scene that ends on its open state, or an empty band after it (it must fold back in; see motion-dev rule 8).
- Motion that is too fast or too faint: on a showcase demo, motion that reads as nothing is a fail too (motion-dev rule 5).
- Phone layouts that are a squashed desktop layout instead of their own composition.
- Anything that looks like a template: icon-card grids, centred everything, eyebrow labels, purple gradients.

Report: a table of checks with pass or fail and the evidence (numbers, file paths of screenshots).
