# Profile URL continuity

The independent archive publication keeps historical organization names separate.
Punctuation collisions can therefore give a profile a different URL from the
address previously used on this website.

[`data/profile-redirects.json`](../data/profile-redirects.json) preserves eight
former website addresses with permanent HTTP redirects. Each destination was
checked directly against Google's public organization API on December 5, 2026.
The record includes the exact organization name, its Google archive page, and
the review date. The former addresses came from this website's own published
URLs and Search Console history.

These are URL migration records, not organization identity aliases. They do not
merge histories, restore withdrawn datasets or rename tables, or copy records
from another directory. The replacement profile contains only the independently
collected records attached to that exact historical name. An uncertain former
address, such as `/org/semi-technologies/`, continues to return a real 404.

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
