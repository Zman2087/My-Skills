## House overrides (My-Skills)

These bind on top of everything below and win where they conflict. They are kept in `My-Skills/patches/scroll-craft-house.md` and re-applied after upstream updates.

- **This skill is the standard for every marketing page.** New builds follow it in full (`website-build` runs it). Existing pages get the same standard through `slop-fix`. Never "just tweak" a page that looks generated.
- **Creative authority:** a direct request to build ("make me a site for X") counts as explicit creative delegation unless the user asks to be interviewed. Write the `Self-authored under explicit creative delegation` brief and proceed. Client facts (names, prices, hours, claims, photos) are never authored: only real, sourced facts, with visible `[placeholders]` for the rest.
- **Workspace:** one per machine, set in `~/.scrollcraft.json` by `My-Skills/install.sh` (default `~/scrollcraft`). Don't create per-repo workspaces. Its `FINGERPRINTS.md` is the shared registry: append every shipped build and commit it, so every agent clears the gate against every earlier build.
- **Assets:** stills and plates come from `nano-banana` (Gemini key), not kie.ai. The prompt scaffolds and style-preamble discipline in `references/assets.md` still apply. Clips: the client's own footage, or licensed stock credited in `MEDIA.md`. kie.ai video only if `KIE_AI_API_KEY` exists **and** the user approved the spend. Ask the user before every paid generation, with the count and the cost.
- **Engine and Motion:** acts and scroll devices use this engine (`data-sc-*`, which the verify harness reads). Motion 15 (`motion-dev`, self-hosted) is for micro-interactions (hover, press, `inView`) and for a signature move that needs springs. Never let both drive the same element. No CDNs: everything is in the build folder.
- **Feel:** nothing jumps. Scenes glide (engine lerp, or `scroll-smooth.js` for Motion), and pins get room (~200–300svh desktop, ~165–240svh phone). **Whatever opens out folds back in** (open → hold → close) and the next section overlaps the close. No dead scroll, never end a pin fully open.
- **Hallmark Floor also binds:** no eyebrow labels at all (stricter than one per three), no tracked-caps labels, tokens only.
- **Verify adds:** `node ../slop-fix/scripts/slopscan.mjs <build>` (0 FAIL), `node ../hallmark/scripts/sloplint.mjs <build>` (0 FAIL), and `site-qa`. For a real phone, serve with `--lan` and ask the user to open it on a real phone. Stop the server afterwards.
- **Copy:** plain and warm, no hype words, no em dashes.
- **Going live:** builds stay local or on a dev URL. Production only on the user's explicit "go live".
