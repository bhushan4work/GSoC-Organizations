# Profile URL continuity

The independent archive publication keeps historical organization names separate.
Punctuation collisions can therefore give a profile a different URL from the
address previously used on this website.

[`data/profile-redirects.json`](../data/profile-redirects.json) preserves reviewed
former website addresses with permanent HTTP redirects. The initial eight destinations were
checked against Google's public organization API on December 5, 2026; later
reviews carry their own dates and evidence.
The record includes the exact organization name, its Google archive page, and
the review date. The former addresses came from this website's own published
URLs and Search Console history.

A redirect alone does not establish an organization identity or merge history.
Only an explicit, separately evidenced identity review can consolidate records.
Neither mechanism restores withdrawn datasets or rename tables, or copies
records from another directory. An uncertain former
address, such as `/org/semi-technologies/`, continues to return a real 404.

## Reviewed identity consolidation

On December 7, 2026, five 52°North names were consolidated under
`/org/52-north-spatial-information-research-gmbh/`. The review uses
[52°North's own rename announcement](https://52north.org/news/we-are-now-52north-spatial-information-research-gmbh/),
its GSoC participation history, and its own 2020/2021 project reports, beyond a
shared website. Exact evidence and member names are recorded in
[`data/organization-identities.json`](../data/organization-identities.json).

All eleven annual participations retain their exact source names, projects,
contributors and Google archive URLs. Four former profile paths redirect directly
to the canonical profile and are excluded from the sitemap. Saved bookmarks map
to that profile and are deduplicated. The source archive and receipt remain
unchanged. Other organizations sharing domains are not automatically merged.

The [subsequent review log](./organization-identity-review.md) documents additional
confirmed identities. Old-name searches resolve to the retained profile, and a
manually verified repository attached to an earlier name is preserved when the
canonical profile has no destination. Existing legacy redirects are updated
directly to the final canonical URL.

To propose another review, supply exact `members`, `canonicalName`, primary
`evidenceUrls`, a `reason`, and `lastChecked`. Preserve the chosen current slug;
add redirects for retired profiles. A reviewed identity may specify a
`canonicalSlug` when its published route needs a new readable address. Choose
an unused slug, update existing aliases and the former canonical URL to point
directly to it, and move the cached logo manifest entry to the new slug.
Preparation rejects duplicate published slugs, missing/duplicate members,
reuse across reviews, and overlapping participation years. Review yearly source
records individually rather than assuming a matching domain proves identity.

## Updating a redirect

1. Find the exact destination record in Google's archive and the independently
   generated organization data. Confirm the name, official website and archive
   participation belong to the intended former website page.
2. Add the old internal profile path, current internal path, exact organization
   name, Google archive evidence URL and review date to the redirect file.
3. Run `npm run validate`, `npm test` and `npm run build`. Preparation rejects
   duplicate sources, missing targets, current URLs used as redirect sources,
   and evidence that does not belong to the destination record.

The edge middleware applies a redirect before reading static assets, preserving
query parameters and combining a hostname correction in the same response.
Unknown profile and organization-logo paths return fresh, non-cacheable 404s
before the assets service is consulted. This prevents a cached response from a
retired publication being served as though it still belonged to the directory.
`src/data/published-routes.json` is generated from the checksummed source during
preparation and must not be edited or committed.

## Search metadata

Organization descriptions identify their exact name, project-record count and
participation years. Shared source taglines do not make their search snippets
identical. The browser tab title remains the organization name.

The sitemap lists current canonical URLs only. Data-derived directory and hub
pages use the archive publication date for `lastmod`; it is not reset on every
build. Profiles and manually written pages omit that date because their later
curation or editing is not represented by the archive publication timestamp.

## After deployment

Check each former address returns a single 301 to its evidenced replacement,
each destination returns 200 with its own canonical URL, and unknown addresses
return 404. Inspect representative replacements in Search Console and monitor
the existing sitemap submission. The inspection API reports Google's stored
state; it does not force a recrawl or guarantee indexing or ranking changes.

Google's guidance: [permanent redirects](https://developers.google.com/search/docs/crawling-indexing/301-redirects),
[URL migrations](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes),
and [accurate sitemap modification dates](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
