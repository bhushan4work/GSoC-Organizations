# Independent official archive import

Report generated: 2026-12-03T18:41:25.800Z

Status: **review-required**. Candidate only; the runtime directory stays disabled.
Source retrieval times are recorded separately in import-manifest.json.

| Year | Public/reported organizations | Public/reported projects | Missing code links | Orphan projects |
| --- | ---: | ---: | ---: | ---: |
| 2016 | 178/178 | 1032/1032 | 0 | 0 |
| 2017 | 201/201 | 1127/1127 | 0 | 0 |
| 2018 | 212/206 | 1071/1072 | 0 | 0 |
| 2019 | 206/206 | 1134/1134 | 0 | 0 |
| 2020 | 199/199 | 1107/1198 | 1 | 0 |
| 2021 | 202/202 | 1204/1203 | 1 | 0 |
| 2022 | 202/202 | 1054/1166 | 0 | 0 |
| 2023 | 171/171 | 904/959 | 0 | 0 |
| 2024 | 195/195 | 1127/1189 | 0 | 0 |
| 2025 | 185/185 | 1191/1261 | 1 | 0 |
| 2026 | 184/184 | 1096/1127 | 0 | 0 |

645 exact-name organization groups; 2135 annual organization records; 12047 public project records.

## Field coverage

- Contributor names present: 12047/12047.
- Full project descriptions present: 12047/12047.
- Code-submission URLs present: 12044/12047.
- Google's separate program summaries total 12468 completed projects. Public responses contain 12047 records. A difference in those counts is not by itself proof of an importer error or an explanation of missing records.

## Identity and source handling

- Contributor display names are preserved exactly as supplied by Google. Missing values are counted, never invented.
- Missing legacy project status/tags remain missing. No technology inference or inherited alias tables are used.
- 91 shared-website groups need identity review; different names are not automatically merged.
- 41 manually curated repository records match exactly; 0 require review.
- Every participation/project has a Google source URL, JSON pointer, response SHA-256, retrieval timestamp, and public page URL.

## Limits before publication

- Review differences between Google’s headline counts and its publicly returned project records; the reason for any gap is not established by this importer.
- Review possible organization renames/shared websites and unmatched manual repository entries using primary-source evidence.
- Fresh logo URLs are recorded, but image downloads and public/runtime integration are separate steps.
- Do not enable the runtime directory merely because the import command completed. Review this candidate and its source provenance first.

The public endpoints are used by Google's frontend but are not a guaranteed third-party API. Unexpected schemas, duplicate IDs, wrong years, redirects, corrupt caches, and orphan records are rejected or reported as errors. See import-manifest.json for exact sources and hashes, quality-report.json for field-level gaps and identity candidates, and audit-report.json for the latest source-integrity verification.
