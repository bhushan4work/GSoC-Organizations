# Data withdrawal — 3 December 2026

The directory temporarily went offline while its data sourcing was rebuilt.
It has since reopened with a replacement dataset collected directly from
Google's public GSoC archive. See the
[publication and refresh guide](./official-data-import.md#publication-and-refresh)
for the current dataset.

## Material removed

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

The withdrawal also removed the six-option filter truncation and legacy
reference-site URL compatibility. Application components, charting, search,
accessibility work, project branding, and GitHub automation stayed in the
repository. Manually reviewed repository destinations authored for this project
are retained in `data/curated-repositories.json`.

During the withdrawal, Cloudflare middleware returned an unavailable notice
with HTTP 503 and `Retry-After` for directory routes before serving any cached
content. The sitemap dropped the withdrawn organization and taxonomy pages. The
public About page acknowledged the previous reuse during the withdrawal. The
[README acknowledgment](../README.md#earlier-reuse-and-withdrawal) records it today.

Previously distributed versions remain in Git history. The replacement archive
has its own [source records and import process](./official-data-import.md).
