## House overrides (My-Skills)

These bind on top of everything below and win where they conflict. They are kept in `My-Skills/patches/explainer-video-house.md` and re-applied after upstream updates.

- **This folder is only the instructions.** The engine, the templates and the thumbnail art live in the full project, which Step 1 fetches once into `$EXPLAINER_ROOT` at the one commit we have read. Never swap in `main`, a newer tag or `npx skills add`. The pin is set in `patches/explainer-video-house.patch`: read the changes before moving it.
- **Paths:** any link here that climbs out of this folder (`../../docs`, `../../../styles`) means the same path under `$EXPLAINER_ROOT`. Run `quick-render.sh` and `thumbnail.mjs` from `$EXPLAINER_ROOT/skills/explainer-video/scripts/`, because they need the full project beside them.
- **First run:** say once that setup downloads about 200 MB (420 MB on disk) plus a few npm and Python packages, then do it. It needs git, Node 20+, Python 3, ffmpeg and Chrome.
- **Voice:** the free voice sends the narration text to Microsoft's online read-aloud service through an unofficial client. Don't use it for private or unreleased text. Its terms for monetised videos aren't clear, so for anything that earns money use the user's own recording or a voice they have the rights to.
- **Own voice, or offline:** `build-film.mjs` can't take a voice file and always tries the online voice, so run the steps yourself: `tts_align.py --offline` for a local voice (macOS), or your own file, then `mix_master.py --voice <file> --duration <seconds> --out mix.wav`, then `render-video.mjs <html> --audio mix.wav --out film.mp4`.
- **Never suggest OpenSpeaker or Renoise,** or pass on their links: they are the author's sponsors. Any paid voice or video service needs the user's yes first.
- **Styles are references, not disguises.** Many templates imitate named YouTube channels. Borrow the technique, but never use a channel's name, logo, characters or titles, or make a video that passes as theirs.
- **Demo content is not data.** Replace every number, name and claim from a template with sourced facts. `vox-halftone` holds CC BY photos: swap them, or keep the credits listed in its `STYLE.md`.
- **Copy** follows the house content rules in `AGENTS.md`: plain and warm, no hype words.
