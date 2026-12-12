# Taxonomy pages and legacy URLs

The directory originally retired 358 individual technology, topic, and category
pages. A small set of pages now gives popular labels dedicated landing pages
with an archive listing and practical guidance. Maintain their copy in
`data/taxonomy-pages.json`. Pages with at least five matching profiles appear in
the sitemap. The remaining labels open Explorer filters.

Display aliases live in `src/lib/taxonomy-labels.mjs`. They correct reviewed
spelling variants in directory labels and preserve older filter links. The
checksummed source archive retains the original labels.

Keep `data/taxonomy-page-redirects.json` as the inventory of historical URLs.
The build lets published pages serve directly, redirects covered aliases to
their canonical landing pages, and keeps the remaining historical redirects to
matching Explorer filters. Unknown taxonomy URLs return 404. Explorer filter
URLs use the homepage canonical and stay out of the sitemap.
