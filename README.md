<p align="center">
  <a href="https://gsocorganizations.xyz/">
    <img src="./public/brand/gsoc-organizations-logo-256.png" width="112" height="112" alt="GSoC Organizations logo">
  </a>
</p>

<h1 align="center">GSoC Organizations</h1>

<p align="center">
  Explore open-source communities. Find your next contribution.
</p>

<p align="center">
  A searchable directory of Google Summer of Code organization records,<br>
  participation histories, technologies, and archived projects.
</p>

<p align="center">
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/stargazers"><img src="https://img.shields.io/github/stars/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub stars"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/forks"><img src="https://img.shields.io/github/forks/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub forks"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/graphs/contributors"><img src="https://img.shields.io/github/contributors/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub contributors"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/rohanmalhotracodes/GSoC-Organizations/ci.yml?branch=main&amp;style=flat&amp;label=CI" alt="CI status on main"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--only-f5a800?style=flat" alt="License: AGPL-3.0-only"></a>
</p>

## About

GSoC Organizations helps prospective contributors explore communities, compare
participation across program years, and read past project descriptions before
choosing where to contribute. Search by name, technology, or topic, then save a
shortlist and explore each organization's history.

This is an independent community project, not an official Google Summer of Code
website. Historical participation does not confirm selection for a future program.

| Archive coverage | Organization name groups | Annual participations | Public project records |
| :--------------: | :----------------------: | :-------------------: | :--------------------: |
|  **2016–2026**   |         **645**          |       **2,135**       |       **12,047**       |

Counts describe the [published source archive](./data/official/publication.json).
The archive groups records by organization name. Confirmed historical names
share a directory profile after [manual review](./docs/organization-identity-review.md).
The [live directory](https://gsocorganizations.xyz/) shows the current profile count.

## What you can do

- **Search and filter.** Narrow the directory by participation year, category,
  technology, and topic, with sorting options to compare results.
- **Explore organization profiles.** See descriptions, technologies, topics,
  participation years, and archived project counts.
- **Read project histories.** Switch between years to find project descriptions,
  contributor names, official GSoC pages, and available code-submission links.
- **Find official websites and repositories.** Open an organization profile to
  follow links to its website and verified source-code destination, when available.
- **Save and share a shortlist.** Bookmark organizations in your browser and use
  **Copy share link** in **Saved organizations** to share the list. Anyone with
  the link can open it, and their own bookmarks stay intact.
- **Compare organizations side by side.** Compare up to ten organizations by
  participation, technologies, project counts, and links. Use **Copy share link**
  to send the comparison.
- **Browse on desktop or mobile.** Use a responsive directory with accessible
  controls and keyboard navigation.

## Interface

### Organization directory

Search, filters, saved organizations, and participation summaries in one view.

![Organization directory with filters and organization cards](./docs/screenshots/directory.png)

### Organization profile

An organization's overview, source-code links, and project history across years.

![Python Software Foundation profile showing technologies, repository links, and annual project counts](./docs/screenshots/organization-profile.png)

### Historical projects

Year tabs reveal archived projects, contributor names, and links to the original
GSoC and code-submission pages.

![NumFOCUS historical projects with 2017 selected](./docs/screenshots/project-history.png)

The illustrated [Getting Started guide](https://gsocorganizations.xyz/getting-started/)
shows how to save, compare, and share organizations, and find code from past projects.

## Data provenance and acknowledgment

### Earlier reuse and withdrawal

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

### Current data and its limits

The replacement archive is collected directly from
[Google’s public GSoC archive](https://summerofcode.withgoogle.com/archive).
The independent importer records source URLs, retrieval timestamps, and SHA-256
receipts. It does not use the withdrawn third-party dataset, rename mappings, or
technology/topic normalization tables. Contributor display names are preserved
as supplied by Google.

The directory combines historical names when a manual identity review confirms
they belong to the same community. Google's public record counts sometimes differ
from its program headline totals, and some historical fields are missing. These
gaps are disclosed in the [manual review checklist](./docs/data-discrepancies.md).

Builds use the tracked source archive and cached logos; they do not depend on a
live API. Verified repository destinations and project-link corrections are kept
in separate contributor-editable files so refreshes preserve them. See
[the importer guide](./docs/official-data-import.md) for retrieval, verification,
publication, and refresh instructions.

## Run locally

Requires **Node.js 22.23.4 or newer** and npm. Node.js 24 LTS is recommended.

```sh
git clone https://github.com/rohanmalhotracodes/GSoC-Organizations.git
cd GSoC-Organizations
npm ci
npm run dev
```

Open the address printed by Astro, usually **http://localhost:4321**. The dev
command prepares runtime data from the committed archive and curated inputs.
You do not need API credentials or a fresh archive import to run the site.

### Development commands

| Command                | Purpose                                            |
| ---------------------- | -------------------------------------------------- |
| `npm run format:check` | Check formatting                                   |
| `npm run validate`     | Validate archive data and curated repository links |
| `npm test`             | Run unit tests                                     |
| `npm run test:e2e`     | Run Playwright browser tests                       |
| `npm run build`        | Build the static production site                   |
| `npm run preview`      | Preview the production build locally               |

Before running browser tests for the first time, install Chromium with
`npx playwright install chromium`.

### Built with

**Astro · React · TypeScript · CSS · Vitest · Playwright · Cloudflare Pages**

| Location                                                                   | Contents                                                             |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [`src/`](./src/)                                                           | Pages, interactive components, styles, and application logic         |
| [`data/official/`](./data/official/)                                       | Published Google archive and provenance records                      |
| [`data/curated-repositories.json`](./data/curated-repositories.json)       | Manually verified repository destinations                            |
| [`data/contribution-guides.json`](./data/contribution-guides.json)         | Official contribution guides and reviewed starting points            |
| [`data/organization-identities.json`](./data/organization-identities.json) | Evidence for manually reviewed historical identities                 |
| [`data/project-corrections.json`](./data/project-corrections.json)         | Evidence-backed project-link corrections                             |
| [`scripts/`](./scripts/)                                                   | Importing, verification, data preparation, and validation            |
| [`tests/`](./tests/)                                                       | Unit and browser tests                                               |
| [`docs/`](./docs/)                                                         | Contribution walkthroughs, source documentation, and review policies |

## Contributing

First-time contributors are welcome. Start with the pinned
[repository-link initiative](https://github.com/rohanmalhotracodes/GSoC-Organizations/issues/382)
or browse [open issues](https://github.com/rohanmalhotracodes/GSoC-Organizations/issues).

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md) and claim an available issue with
   `/claim`. You may hold up to two active issue assignments.
2. Make a focused change. For repository-link tasks, edit
   [`data/curated-repositories.json`](./data/curated-repositories.json) and include
   evidence from an official source; do not edit generated runtime files.
3. Run the relevant checks, open a pull request, and link its issue with
   `Closes #ISSUE_NUMBER`.
4. Follow the [CLA signing instructions](./CLA.md) and address review feedback.

New to GitHub? Follow the [first pull request walkthrough](./docs/first-pull-request.md).
Please read the [Code of Conduct](./CODE_OF_CONDUCT.md); report security concerns
through the [security policy](./SECURITY.md).

Production deploys from `main` on **Sundays at 09:00 Asia/Kolkata**, with manual
releases available to maintainers. Merging a PR does not immediately deploy it.

## License

Original source code is licensed under [AGPL-3.0-only](./LICENSE). Project branding
and third-party materials have separate terms; see [BRAND_AND_DATA.md](./BRAND_AND_DATA.md).
Google Summer of Code records and organization assets retain their respective
owners' rights and are not relicensed by this project.

<p align="center">
  If this project helps you, consider giving it a star and helping improve the directory.
</p>
