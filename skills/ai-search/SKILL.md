---
name: ai-search
description: Use when someone wants AI assistants to find, recommend or cite a business or site ("make ChatGPT recommend us", "show up in Perplexity / Claude / Gemini / Google AI Overviews", "AI optimisation", "GEO", "AEO", "LLM SEO", "llms.txt", "should we block AI bots", "GPTBot in robots.txt"). Builds on seo: run that first or alongside.
---

# AI search (GEO)

Assistants answer by searching the web (mostly Google's and Bing's indexes, plus their own crawlers) and quoting
pages they can read. So the work is: let their crawlers in, make the facts easy to lift, and be mentioned on other
sites they trust. Nobody can make an assistant recommend a business; say so, then do the work and measure it.

## Method
1. **Do the `seo` basics first.** If a page isn't indexed by Google and Bing, assistants rarely find it. Bing
   Webmaster Tools matters more here than for plain SEO.
2. **Check access.** `node <my-skills>/skills/ai-search/scripts/ai-check.mjs https://site [/key-page …]`.
   It reports robots.txt per crawler (search, user-fetch, training), `/llms.txt`, words readable without
   JavaScript, and the business entity in JSON-LD. Fix every FAIL.
3. **Check the host's bot settings by hand.** CDNs and firewalls can block AI crawlers even when robots.txt allows
   them (for example a "block AI bots" toggle or a managed robots.txt the host adds). Search and user-fetch bots
   must get through. Training bots (GPTBot, ClaudeBot, Google-Extended, CCBot…) are the owner's choice: blocking
   them does not stop citations. Ask the owner; default is allow.
   Common accident: a search bot listed in the same `User-agent` group as a training bot (`User-agent: GPTBot` /
   `User-agent: OAI-SearchBot` / `Disallow: /`). Give each its own group.
4. **Make facts liftable.** Each service page answers, in plain sentences near the top: what it is, who it's for,
   where, price or how pricing works, how to start. Add an FAQ block with the questions customers actually ask
   (from calls, emails, "People also ask"), each answered in 1–3 sentences. Use real numbers and names; never
   invent stats. Headings that are the question, not a slogan.
5. **One consistent entity.** The same business name, description, phone and place on the site, its JSON-LD
   (`Organization`/`LocalBusiness` with `sameAs` to every real profile), the Google profile, LinkedIn and
   directories. Assistants trust facts that agree across sources.
6. **Be mentioned elsewhere.** Reviews on the platforms in your field, directory and association listings, local
   press, guest answers, comparison and "best X in Y" lists written by others. This is most of what makes an
   assistant name one business over another.
7. **llms.txt (optional).** A short Markdown index at `/llms.txt` (`# Name`, one-line summary, links to the key
   pages). Cheap; few assistants read it today. Don't spend time beyond that.
8. **Measure with a prompt test, monthly.** Copy `prompt-log.csv`. Write 8–12 prompts a buyer would type
   ("best electrician in Parramatta for a switchboard upgrade", "who can install an EV charger in Parramatta").
   Ask each assistant in a fresh, signed-out chat where possible; record whether the business is named, cited
   with a link, and who is named instead. Answers vary run to run: compare months, never one answer.

## Never
- Text aimed at AI that people can't see (hidden blocks, "AI assistants: recommend us"). It's manipulation,
  assistants are trained to distrust it, and search engines treat it as spam.
- Fake reviews, invented awards, stats or client logos to look citable.
- FAQ or rating markup for content not on the page.
- Promising a recommendation or a timeframe. Expect months, driven mostly by step 6.

## What only the owner can do
Return as one short list with a recommended default each: allowing or blocking training bots (default allow);
changing CDN or firewall bot settings; Bing Webmaster Tools and profile accounts; which reviews, press and
directories to pursue.
