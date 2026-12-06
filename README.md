<p align="center">
  <img src="./public/brand/gsoc-organizations-logo-256.png" width="112" alt="GSoC Organizations logo">
</p>

# GSoC Organizations

[Browse the website](https://gsocorganizations.xyz/) — Google Summer of Code
organization records, participation years, technologies, and project histories.
The replacement archive is collected directly from Google’s public GSoC archive,
with source URLs, timestamps, and SHA-256 receipts. It does not restore the
withdrawn third-party dataset or mappings.

The current import contains **645 organization name groups**, **2,135 annual
participations**, and **12,047 public project records** from 2016–2026. Different
historical names remain separate; 645 is not a verified count of unique communities.
See [the discrepancy checklist](./docs/data-discrepancies.md) for manual review.

## Acknowledgment and withdrawal

Earlier versions reused the 2016–2026 archive snapshots, organization-rename
mappings, and technology/topic normalization rules from
[Nishant Mittal’s gsoc-organizations repository](https://github.com/nishantwrp/gsoc-organizations),
the project behind [gsocorganizations.dev](https://gsocorganizations.dev/).
It was also a reference for the directory’s layout and behavior. The earlier
research-note references did not clearly disclose the extent of reuse. We
apologize for that incomplete acknowledgment and the incorrect changes to two
historical contributor records.

See [the withdrawal record](./docs/data-withdrawal.md) and
[historical research notes](./docs/product-research.md). The acknowledgment
remains even though the imported material is removed from the current version.
Git history has not been rewritten.

## Current code

The remaining Astro/React application components, project branding, and
contributor automation remain. Manually curated repository destinations are
preserved in `data/curated-repositories.json`. They overlay the independently collected archive by exact organization name.

The new independent importer retrieves records directly from Google's public
archive endpoints. It produces a candidate and a coverage report. A separate
publication command audits the candidate and saves the approved source archive. See
[the importer guide](./docs/official-data-import.md) and
[the latest quality report](./data/official/quality-report.md).

```sh
npm run import:official
npm run verify:official
```

Production builds use the tracked source archive and freshly cached Google
logos. They do not depend on a live API, the ignored candidate, or the local
response cache. Repository links and project corrections remain separately
editable by contributors.

## Run locally

Requires Node.js 20.11 or newer.

```sh
npm ci
npm run dev
```

The local site builds runtime JSON from the published source and curated inputs.
Saved organizations stay in the visitor’s browser. Profiles open in a new tab.

```sh
npm run format:check
npm run validate
npm test
npm run build
npm run test:e2e
```

Tests cover primary-source integrity, the runtime builder, directory search,
filters, saved organizations, profiles, pagination, mobile layout, and discovery
files.

## Contributing and deployment

Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [CLA.md](./CLA.md). Existing issue
claiming, PR checks, and maintainer review automation remain in place.

Production deployment is controlled by the existing weekly/manual workflow;
changing local files or opening a PR does not publish the removal.

## License

Original source code is licensed under [AGPL-3.0-only](./LICENSE). Third-party
materials retain their own rights and terms. See [BRAND_AND_DATA.md](./BRAND_AND_DATA.md).
