# Independent official GSoC importer

The importer reads Google's public archive responses directly. It does not read
the withdrawn annual files, the reference repository, its API, its alias tables,
or historical Git blobs. Importing and publishing are separate steps. The
website now uses the independently collected archive; uncertain names remain
separate and source gaps are disclosed.

## Sources and method

The public endpoints were identified by inspecting Google's own archive frontend:

- Index: `https://summerofcode.withgoogle.com/api/archive/programs/`
- Organizations: `/api/archive/programs/<year>/organizations/`
- Projects: `/api/archive/programs/<year>/projects/`
- Human-readable archive: <https://summerofcode.withgoogle.com/archive>

The index discovers available archived years. The default import covers every
available year from 2016 onward. Responses are arrays, and the importer rejects
an unexpected wrapper or changed schema instead of assuming one page is complete.
These endpoints power Google's website; they are not a guaranteed, versioned
third-party API.

Requests are sequential, with a 200 ms pause, bounded timeouts/retries, and
respect for `Retry-After`. Only fixed public archive GET endpoints on Google's
HTTPS origin are allowed. Redirects and other hosts are rejected. No account,
cookie, access token, or third-party directory is used.

## Run and reproduce

```sh
npm ci
npm run import:official
npm run verify:official
```

`npm run verify:official -- --live` additionally checks an organization detail
and a project detail for each imported year against the annual lists. It selects
that year's organization with the most public projects. These spot checks are
recorded with source URLs, times, and hashes; they do not prove every live page
is unchanged or explain discrepancies in Google's headline totals.

Existing cached responses are reused after SHA-256 verification. To retrieve
fresh responses, use `npm run import:official -- --refresh`. For an offline
replay, use `npm run import:official -- --offline`.

To test a subset or write a separate evaluation:

```sh
npm run import:official -- --years 2016,2026 --output /tmp/gsoc-evaluation
npm run verify:official -- --output /tmp/gsoc-evaluation
```

Use `--strict` to return exit code 2 when public record counts differ from
Google's separate headline totals. Structural/source errors return exit code 1.
The default successful exit indicates that retrieval and parsing completed; it
does **not** certify a complete or publication-ready directory.

## Files

- `.cache/gsoc-official/`: original response bodies and receipts, ignored by Git
  and Prettier. Receipts record URL, retrieval time, byte length, response hash,
  ETag, and Last-Modified where supplied.
- `data/official/candidate.ndjson`: one independently collected organization
  group per line, including annual records and projects. This bulk candidate is
  ignored by Git while it is under review.
- `data/official/import-manifest.json`: exact source receipts and candidate hash.
- `data/official/quality-report.json` and `.md`: annual coverage, source-count
  differences, missing fields, zero-project participations, and identity checks.
- `data/official/audit-report.json`: offline verification against every source
  record, including exact contributor names and code URLs. The verifier rejects
  checksum changes, missing records, duplicate IDs, changed names/links, and
  provenance that points at the wrong source or year.

Each participation and project includes its source response URL, JSON pointer,
retrieval timestamp, SHA-256, and public Google page URL. A manifest plus the
verified local cache makes the import reproducible; the manifest alone is not
a substitute for the cached source bodies.

## Transformations and identity

Google-supplied contributor display names, project titles, and code-submission
URLs are preserved. HTML descriptions are converted to plain text using parse5;
scripts/styles are discarded, entities decoded, and block boundaries retained.

Organization names are grouped only when equal after Unicode NFC, whitespace,
and case normalization. Different names are kept separate even when they share
a website. Shared websites are review candidates, not proof of a rename.
The resulting source group count is not a verified count of unique organizations.
A separate, explicit `data/organization-identities.json` review may consolidate
profiles only after primary-source evidence establishes continuity. It records
exact member names, the retained canonical name, evidence URLs, reason and review
date. The original archive is unchanged. Annual names, projects, attribution and
source URLs remain available; overlapping participation years are rejected.
The [review log](./organization-identity-review.md) records the independently
verified consolidations and current profile count. See
[URL continuity](./profile-url-migrations.md) for redirects and bookmark migration.
The “Names first seen” filter describes exact names within 2016-onward
coverage; it does not assert first-ever participation.

Technology and topic labels receive whitespace/case deduplication only. There
are no inherited synonym/expansion tables, inferred technologies, or guesses
for missing historical project tags/status. Categories remain source arrays.
Top-level organization metadata comes from its latest exact-name participation.
After a reviewed consolidation, the canonical profile supplies its description,
website, logo and primary category. Explicit technology, topic and category
labels from reviewed members are combined. A small set of reviewed spelling variants is normalized for display. Older
source labels/metadata remain in the source archive.

The retained manual repository records are matched by exact normalized name.
Matches and unmatched entries are reported, and the curated input is hashed.
Matching an entry does not independently reverify its destination. After an
explicit identity review, a verified member record can supply a missing canonical
repository; the original verification flags and dates are preserved.

## How to assess the result

Read [the generated quality report](../data/official/quality-report.md) and
[the complete field report](../data/official/quality-report.json).

Google's public lists and its program headline counts do not always agree.
The importer preserves the public records and reports the differences. It does
not establish why records are absent or manufacture projects to match totals.
Older project responses also omit fields such as status and project-level tags.
Those absences are recorded, not filled with guesses.

## Publication and refresh

The current source archive is tracked as `data/official/archive.ndjson` with
`publication.json` recording its hash, counts, and source response receipts.
Builds verify this archive without needing the ignored local response cache.
The original annual metadata is retained inside each source record.

To refresh (at least once when a new annual archive becomes available):

```sh
npm run import:official -- --refresh
npm run verify:official -- --live
npm run publish:official
npm run cache:logos
npm run validate
npm test
npm run build
npm run test:e2e
```

`publish:official` verifies all cached source records before replacing the
tracked archive and regenerating `docs/data-discrepancies.md`. Review the diff
and report before committing. This command does not deploy the website.
The weekly production workflow deploys committed data; it does not fetch new
archive data on every build. No automatic annual refresh has been configured.

`prepare:data` derives ignored `src/data/organizations.json` and
`api/repository-links.json` from the tracked archive, fresh logo manifest, and
curated inputs. Contributors edit `data/curated-repositories.json` for repository
links and `data/project-corrections.json` for verified missing code links.
A correction requires a source evidence URL and review date. It survives imports.
Official contribution guides and original starting-point summaries live in
`data/contribution-guides.json`, with evidence URLs and review dates. Invalid or
unmatched guide/identity records fail preparation instead of silently disappearing.

The interactive directory receives only its initial 48 summaries plus filter
counts. A content-versioned `/data/organizations-<hash>.json` supplies all summaries
on demand for filtering, searching, sorting, saved profiles and loading more.
Project histories and source receipts are not in that browser dataset. Plain
HTML pagination and the homepage's 2026 archive link work without JavaScript.

Fresh logos are fetched only from Google’s media origin. The manifest records
source URLs, retrieval times, and byte hashes; filenames include hashes so old
CDN images cannot be substituted. Missing images display initials instead.

Read [the manual review checklist](./data-discrepancies.md): annual headline
count differences, three missing code URLs, and 91 groups sharing websites.
Shared websites are not automatically merged. The older third-party snapshots,
rename maps, semantic tag normalization rules, and cached logos are not used.
