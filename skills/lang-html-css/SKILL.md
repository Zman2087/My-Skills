---
name: lang-html-css
description: Use when writing, reviewing or fixing HTML or CSS by hand: app UIs, templates, emails, static pages and component styles. House HTML/CSS style on top of eng-standards: semantic structure, accessibility, file layout, naming, design tokens, responsive layout, performance and linting. Marketing pages also follow website-build/scroll-craft; React markup also follows lang-typescript.
---

# HTML & CSS house style
Contract: `eng-standards`. Security: `secure-code`. Marketing pages: `website-build` (layout, motion, art direction). QA: `site-qa`.

- **Layout (static sites):** `index.html` (and one `.html` per page) at the root; `assets/css/` (`tokens.css`, `base.css`, `components.css`, one file per page section only when it is large), `assets/js/` (ES modules, one job per file), `assets/img/` (optimised, named for what they show: `kiln-firing-1600.webp`), `assets/fonts/` (self-hosted `woff2`). No `misc/`, `new/`, `final2` files. Apps keep styles beside their components.
- **HTML:** `<!DOCTYPE html>`, `<html lang>`, `<meta charset>` and viewport first; one `<h1>`, headings in order; landmarks (`header`, `nav`, `main`, `footer`), `section` with a heading, `button` for actions and `a href` for navigation (never a clickable `div`); every image has `alt` (empty `alt=""` when decorative), `width` and `height`; every input has a `<label>`; no inline styles or `on*=` handlers; valid markup (W3C validator / `html-validate` clean).
- **Accessibility (WCAG 2.2 AA):** text contrast ≥ 4.5:1 (3:1 for large text and UI parts), visible `:focus-visible` styles, keyboard reachable in a sensible order, tap targets ≥ 24 px (44 px preferred), `prefers-reduced-motion` respected, nothing conveyed by colour alone, ARIA only when no native element does the job.
- **CSS naming:** `kebab-case` classes named for what a thing is, not how it looks (`.price-card`, not `.blue-box`); one convention per project (BEM `block__element--modifier` by default); no IDs or element chains for styling; specificity flat (`:where()` for resets), no `!important` except utility overrides with a comment.
- **Tokens:** colours, type scale, spacing, radii and shadows as custom properties in `tokens.css` (`--color-ink`, `--space-3`, `--text-lg`); no raw hex or magic pixel values in components. Fluid type with `clamp()`.
- **Layout and responsive:** mobile-first, `min-width` media queries or container queries; Grid for two-dimensional layout, Flexbox for one; logical properties (`margin-inline`, `padding-block`); no fixed heights on text containers; no horizontal scroll from 320 px up.
- **Comments and order:** a short comment heading each section of a stylesheet; inside a rule, group properties (position → box → type → visual → motion). Comments explain why (a browser bug, a design decision), never what.
- **Performance:** critical CSS small and in the head, no unused framework CSS shipped; images in AVIF/WebP with `srcset`/`sizes` and `loading="lazy"` below the fold; fonts `woff2`, `font-display: swap`, preloaded only when above the fold; animate `transform` and `opacity` only; scripts `type="module"` or `defer`.
- **Tooling:** Prettier formats HTML and CSS; Stylelint (`stylelint-config-standard`) and `html-validate` run in `make lint`; EditorConfig for whitespace. No CDNs except Google Fonts.
- **Security:** escape all user content (server templates auto-escape; never build HTML with string concatenation or `innerHTML` from data); a strict Content-Security-Policy; `rel="noopener"` on `target="_blank"`; no secrets or API keys in front-end code.
