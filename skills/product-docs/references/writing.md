# Writing product docs: checklist

Use this when reviewing a page before it ships.

## Every page
- [ ] The title and description match what the page actually does. The description is one sentence.
- [ ] The first paragraph says what the reader will be able to do.
- [ ] Requirements (with versions) come before step 1.
- [ ] Every command, request and code sample was run, as written, against the current build.
- [ ] Each step that changes something shows the expected result.
- [ ] UI labels are copied from the app (bold), and values and names from the code (`code`).
- [ ] No invented facts: numbers, limits, prices, uptime, customers or quotes. Gaps are `[placeholders]` and are listed for the user.
- [ ] No hype words, and no "simply", "just" or "easy". Sentences are short.
- [ ] Links go to other pages (`page.md`) instead of repeating them. No dead links.
- [ ] It reads well as Markdown too (`<slug>.md`), since assistants read that version.

## How it works / explanation
- [ ] The data flow is written step by step, from the user's action to the result.
- [ ] Every outside service that receives data is named, with what it receives.
- [ ] Storage is covered: what is kept, where, for how long, and how to delete it.
- [ ] There is a "What it never does" list, and every item on it is true.
- [ ] Limits and failure modes are stated honestly.

## API guide
- [ ] Base URL, versioning and the deprecation policy.
- [ ] Auth: how to get a token, the header, its scopes and how to rotate it. Tokens never go in URLs.
- [ ] A first request in curl, JavaScript and Python, with the real response shown.
- [ ] Errors: an RFC 9457 example, the status codes used, and the request ID to quote.
- [ ] Pagination, rate limits (and the 429 response), and idempotency keys for retries.
- [ ] Webhooks (if any): events, the payload, how to verify the signature, retries and replay.

## MCP pages
- [ ] Setup for Claude Code, Claude Desktop, Cursor and VS Code, each tested.
- [ ] The env vars, and what the token allows.
- [ ] A first prompt to try, and the tool it should call.
- [ ] The tools reference is regenerated from the current server, with destructive tools marked.
- [ ] Security: tool results are data, not instructions; least-privilege tokens; what the server can't reach.

## CLI pages
- [ ] Install steps for macOS, Linux and Windows, plus a checksum or signature check.
- [ ] Config precedence (flags > env > file > defaults) and the file's location.
- [ ] Output formats, exit codes and shell completion.
- [ ] The reference is regenerated from `--help` of the current build.

## Site
- [ ] `make docs-check` passes and `docs/` is committed with `docs-src/`.
- [ ] Search finds the main tasks by the words users would type.
- [ ] Checked at phone width, in dark mode and with the keyboard only.
- [ ] `basePath` matches where the site is served, so the `llms.txt` links work.
