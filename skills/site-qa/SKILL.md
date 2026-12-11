---
name: site-qa
description: Use before calling any web page, demo or site change finished. The verification gate. Anti-slop lint (hallmark sloplint), clipped-headline check, screenshot strips at desktop and phone, reduced-motion and no-JS checks, Lighthouse and layout-shift checks. Evidence before claims.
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
| Lighthouse (mobile) | `npx lighthouse <url> --preset=perf --form-factor=mobile` and the a11y category | perf ≥ 90, a11y 100, CLS 0 |
| Links and assets | no 404s in the network log, no console errors | clean |
| Facts | every number, name, price and review traces to the brief | no invented facts |

Playwright once per machine: `npm i -g playwright && npx playwright install chromium webkit` (phone-check needs WebKit, Safari's engine).

## What to look for in screenshots
- Text over busy imagery with poor contrast. Headline descenders cut by masks. Orphans in H1s.
- A pinned scene that ends on its open state, or an empty band after it (it must fold back in; see motion-dev rule 8).
- Phone layouts that are a squashed desktop layout instead of their own composition.
- Anything that looks like a template: icon-card grids, centred everything, eyebrow labels, purple gradients.

Report: a table of checks with pass or fail and the evidence (numbers, file paths of screenshots).
