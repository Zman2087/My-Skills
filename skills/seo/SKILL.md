---
name: seo
description: Use when someone wants a site to show up on Google or Bing ("rank first for…", "why can't people find us", "SEO audit", "local SEO", "Google Business Profile", "Search Console", titles and meta descriptions, sitemap, structured data, a new domain with no traffic). Pair with ai-search when they also want ChatGPT, Perplexity, Claude or Google's AI answers to name them.
---

# SEO

Measure the site, fix what the crawl shows, then do the off-site work that actually moves a small or new site.
Evidence first: every claim in the report comes from the crawl, Search Console, or a search you ran.

## The honest answer first
Nobody can promise first place, and paid tricks get sites and listings penalised. Say so up front, then give the
realistic route and timing (below). Never write fake reviews, buy links, invent a street address, add rating markup
without real reviews on the page, or make near-copy pages per suburb ("doorway pages").

## Method
1. **Crawl.** `node <my-skills>/skills/seo/scripts/seo-crawl.mjs https://site [--json pages.json]`
   (a local preview URL works). It reads robots.txt and every sitemap, fetches each listed page on the same origin
   and flags FAIL / WARN / INFO. Fix every FAIL; fix or justify each WARN. Order: anything that hides pages
   (noindex, blocked crawlers, redirects off-site) → content only rendered by JavaScript → broken JSON-LD, viewport
   → titles, descriptions, headings.
2. **See what really ranks.** Web-search the 3–5 terms a customer would type ("electrician parramatta",
   "emergency electrician near me"). Note who holds the map pack, the top results, and what kind of page each is
   (directory, service page, blog). Pick the terms a small site can win: specific service + place, and questions.
   Without an SEO tool connected you have no volume numbers; say so rather than invent them.
3. **On-page, one page per real service.** The title leads with the service and place, ≤ 60 chars; one `<h1>`; a
   120–160 char description that says what happens next; the main facts (what, where, licence, hours, contact)
   in plain text near the top (and a licence number wherever local rules require it in advertising); internal links between related services. A single "areas we serve" page, not one
   per suburb.
4. **Structured data.** JSON-LD for the business (`LocalBusiness` or a subtype, with name, url, telephone, address
   or `areaServed`, `openingHours`, `sameAs` links to its profiles), `Service` on service pages, `BreadcrumbList`,
   `BlogPosting` on articles. Only facts visible on the page. Someone working from home: no street address in the
   markup or on the profile; use `areaServed` and a hidden-address service-area profile. Check with Google's Rich Results Test.
5. **Index it.** Search Console and Bing Webmaster Tools: verify, submit the sitemap, request indexing for the
   home page and key service pages. A canonical page that points elsewhere stays out of the sitemap.
6. **Off-site, where a new site's ranking comes from.** Google Business Profile (right primary category, service
   area, hours, real photos, services). The same name, phone and suburb everywhere: Bing Places, Apple Business
   Connect, the main local and industry directories. Ask every real customer for a review with a direct link;
   never pay, reward or write them (consumer law fines fake reviews). The first reviews come from past customers,
   anyone who has really bought, and a review link sent the day each job finishes. Real local links: suppliers, associations,
   clubs, local news.
7. **Measure monthly.** Search Console impressions, clicks and average position for the chosen terms; profile
   calls and direction requests; review count. Re-run the crawl after every site change.

## What only the owner can do
Return these as one short list with a recommended default each: creating or verifying Google Business Profile,
Search Console, Bing Webmaster Tools and directory accounts; the public phone number and address (or service
area) to show; asking customers for reviews; any ad budget.

## Timing to quote
| Channel | Typical time |
|---|---|
| Search ads, and Google's pay-per-lead local service ads where the trade and country qualify | days (the only fast route onto page one) |
| Business profile in the map results | weeks after verification; climbing takes 3–6 months, mostly reviews and distance |
| Organic results for a competitive local term | 6–12 months for a new domain; not guaranteed |

## Common mistakes
- Reporting "looks fine" without running the crawl. Run it and quote the numbers.
- Stuffing the phone number and every suburb into the title.
- Content rendered only by JavaScript: the crawl's word count shows what's in the HTML.
- Fixing titles and calling it done while the business has no profile and no reviews.
- Rating or FAQ markup for things not on the page. Google shows FAQ rich results for very few sites now, so
  add FAQs for readers and AI answers, not for a promised snippet.
