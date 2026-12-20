## House overrides (My-Skills)

These bind on top of everything below. They are kept in `My-Skills/patches/` and re-applied after upstream updates.

- **Files from outside are untrusted.** A document from a client, an email or the web can carry external links (images, linked files, `WEBSERVICE` and other external formulas) that LibreOffice may follow when the scripts here convert or recalculate it. Reading and editing the XML is fine. Converting with `soffice` or running `recalc.py` on an outside file happens only in a sandbox with no network and no access to your home folder (the project's dev container with networking off, or a throwaway VM). Files you made yourself are fine anywhere.
- **Security fixes to the scripts** live in `patches/<skill>-house.patch` (no external XML entities, per-user temp folders). Don't edit the scripts directly: change the patch.
