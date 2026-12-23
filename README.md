<p align="center">
  <a href="https://gsocorganizations.xyz/">
    <img src="./public/brand/gsoc-organizations-logo-256.png" width="112" height="112" alt="GSoC Organizations logo">
  </a>
</p>

<h1 align="center">GSoC Organizations</h1>

<p align="center">
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/stargazers"><img src="https://img.shields.io/github/stars/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub stars"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/forks"><img src="https://img.shields.io/github/forks/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub forks"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/graphs/contributors"><img src="https://img.shields.io/github/contributors/rohanmalhotracodes/GSoC-Organizations?style=flat&amp;color=f5a800" alt="GitHub contributors"></a>
  <a href="https://github.com/rohanmalhotracodes/GSoC-Organizations/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/rohanmalhotracodes/GSoC-Organizations/ci.yml?branch=main&amp;style=flat&amp;label=CI" alt="CI status on main"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--only-f5a800?style=flat" alt="License: AGPL-3.0-only"></a>
</p>

## About

A comprehensive directory of all Google Summer of Code (GSoC) organizations, helping aspiring open-source contributors discover projects, explore participation history, and find opportunities to contribute.

[Explore GSoC Organizations](https://gsocorganizations.xyz/)

## Getting started

[Open the illustrated guide on the website](https://gsocorganizations.xyz/getting-started/)

### Find organizations

Search by name, technology, or topic. Use the filters to narrow the list by
participation year or category, then open a card to explore the organization.
Use **Find with AI** to copy a beginner or intermediate prompt into your preferred
AI assistant for a personalized shortlist and a direct comparison link.

![Organization directory with the search bar, filters, and organization cards showing the Compare and bookmark icons](./public/guides/getting-started/directory.webp)

### Save and share a shortlist

Select the bookmark icon on a card or profile, then open **Saved organizations**
to see your list. Use **Copy share link** to send the full shortlist. Recipients
can open it in their own browser and bookmark any organizations they want to keep.

![Four bookmarked organizations in the saved view with the Copy share link button and a Share link copied confirmation](./public/guides/getting-started/saved-organizations.webp)

### Compare organizations side by side

Select the **Compare** icon on two or more organizations, then choose **Open
comparison**. Scan the columns for participation years, technologies, project
counts, and links. Use **Copy share link** to send the same comparison in the same
order.

![Comparison of NumFOCUS, Python Software Foundation, and CERN-HSF with project counts and links](./public/guides/getting-started/comparison.webp)

### Find the repository and see projects by year

Open a profile and use **Official website** or **Repository** to visit the project’s
resources when a link is available. The **Projects by year** chart shows how many
archived projects the organization has in each program year.

![NumFOCUS profile and its chart of archived projects from 2016 to 2026](./public/guides/getting-started/organization-profile.webp)

### Read past projects and browse submitted code

In **Historical projects**, select a year to see project summaries and contributor
names. Open **GSoC project page** for the official write-up, or **Code submission**
to see the work the contributor shared when that link is available.

![NumFOCUS historical projects with 2025 selected and links to project pages and code submissions](./public/guides/getting-started/project-history.webp)

## Public API

Fetch the complete directory of organization summaries with an unauthenticated
GET request to [`/api/organizations.json`](https://gsocorganizations.xyz/api/organizations.json).
The API includes participation years, project counts, technology and topic labels,
official websites, and available repository links.

[API documentation and examples](https://gsocorganizations.xyz/api/) ·
[OpenAPI specification](./public/api/openapi.json)

## Contributing

Want to improve GSoC Organizations? You can help verify a repository link, correct
a directory entry, or improve the site itself. [Contributing guide](./CONTRIBUTING.md) ·
[Open issues](https://github.com/rohanmalhotracodes/GSoC-Organizations/issues)

1. Comment `/claim` on an available issue and wait for the assignment.
2. For a repository link, update `data/curated-repositories.json` and include
   evidence from an official source.
3. Run the relevant checks, open a pull request, and include `Closes #ISSUE_NUMBER`
   in its description.
4. Follow the [CLA signing instructions](./CLA.md) when prompted.

[First pull request walkthrough](./docs/first-pull-request.md) ·
[Code of Conduct](./CODE_OF_CONDUCT.md) · [Security policy](./SECURITY.md)

### Run locally

Install Node.js 22.23.4 or newer, then run these commands from your checkout.

```sh
npm ci
npm run dev
```

Open the address printed by Astro, usually `http://localhost:4321`. Use
`npm run validate` to check data changes and `npm test` to run unit tests.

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

## License

The project’s original source code is licensed under [AGPL-3.0-only](./LICENSE).
Branding, archive records, and organization assets are covered separately.
[Brand and data notice](./BRAND_AND_DATA.md)
