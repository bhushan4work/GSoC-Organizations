# Data withdrawal — 3 December 2026

The directory is unavailable while its data sourcing is rebuilt. This change
removes material rather than introducing a replacement dataset.

Removed from the current tree:

- The eleven imported annual snapshots for 2016–2026, including the altered
  contributor records in the 2020 and 2021 snapshots.
- The generated organization/project dataset and generated repository directory.
- All 31 imported organization-rename mappings.
- The inherited technology/topic alias and expansion tables.
- The reference-derived archive compiler and its latest-three-participations
  aggregation rule.
- The old-schema project-link refresh script.
- Organization logo assets and their manifest, and screenshots showing the
  withdrawn data.

The six-option filter truncation and legacy reference-site URL compatibility
are also removed. The remaining application components, charting,
search, accessibility work, project branding, and GitHub automation remain.
Manually reviewed repository destinations authored for this project are retained
in `data/curated-repositories.json`; they are not currently a published archive.

The homepage presents an unavailable notice. Cloudflare middleware responds
with HTTP 503 and `Retry-After` for directory routes, avoiding cached archive
content. It returns its own notice before consulting the asset service, so old
cached profile HTML cannot be forwarded in an HTTP 503 body. The public About
page explicitly acknowledges the previous reuse.
The sitemap no longer lists withdrawn organization or taxonomy pages.

This change does not rewrite Git history, delete other people's repositories,
or erase the historical acknowledgment. Previously distributed versions still
exist in history. Deployment is a separate action.

An independent primary-source importer has since been added; see
[the importer guide](./official-data-import.md). It collects a local review
candidate directly from Google's archive. It does not restore the withdrawn
snapshots or enable the website. Before publication, review source gaps and
identity matching, obtain fresh cached images, integrate the reviewed candidate,
and update the dataset-dependent browser tests for that new source.
