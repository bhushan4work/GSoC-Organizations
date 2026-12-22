# Repository curation workflow

Publish a repository link when an official source verifies the destination.
Profiles with an unresolved destination omit the **Repository** button.

## Schema

The directory uses an independently collected, checksummed Google archive.
Manually verified destinations belong in `data/curated-repositories.json`, keyed
by an exact organization name from that archive. Preparation attaches matching
records to the published profiles. Different historical names stay separate
unless an explicit, primary-source identity review establishes continuity.

```json
{
  "Organization Name": {
    "repositories": [
      {
        "label": "Main repository",
        "url": "https://github.com/example/project",
        "host": "GitHub",
        "verified": true,
        "lastChecked": "2026-11-05"
      }
    ],
    "organizationProfile": "https://github.com/example",
    "source": "manual"
  }
}
```

Supported host labels are `GitHub`, `GitLab`, `Codeberg`, `SourceHut`, `Bitbucket`,
`Subversion`, and `Self-hosted Git`.

Edit the curated JSON file and run `npm run validate`. The ignored
`api/repository-links.json` and `src/data/organizations.json` files are generated
during preparation; do not edit or commit them. Do not recover the withdrawn
snapshots or mapping tables from Git history. Some older issue descriptions name
the retired compiler or generated files; the curated JSON is the current input.

## Primary destination

The profile's **Repository** button opens `repositories[0].url` when available.
It uses `organizationProfile` if the repository list has no URL. The order of
entries determines which destination visitors see.

- For a single project, put its exact canonical source repository first.
- For an umbrella organization or a community spanning multiple projects, put
  its official organization, group, or source-collection root first.
- Never use a generic hosting-service homepage or an arbitrary umbrella
  subproject as the primary destination.
- Keep `organizationProfile` as the broader source-host profile or fallback.
  Additional repository records remain useful data, but they are not separate
  primary buttons in the current interface.

## Manual review procedure

1. Start with an official GSoC page, contribution guide, or organization-controlled website. Record the exact evidence URL in the PR or the commit-linked issue resolution; do not use withdrawn archive copies as evidence. Maintainer batches also keep a [review log](./repository-link-evidence.md).
2. Follow only organization-controlled navigation to a source-code host. Do not treat a generic web search result or an unrelated contributor fork as authoritative.
3. Confirm that the repository owner, project name, and linked website agree with the organization identity.
4. Apply the primary-destination rules above. For umbrella organizations, use
   an official organization/group root first and record other actively
   referenced repositories only as secondary entries. Do not imply that one
   subproject represents the umbrella.
5. Normalize the destination to the repository or organization root. Remove tracking parameters, file anchors, `blob`/`tree` paths, and `.git` suffixes.
6. Record the host precisely. A self-hosted GitLab or Gitea instance is `Self-hosted Git`, not GitHub.
7. Set `source` to `manual`, `verified` to `true`, and `lastChecked` to the actual UTC review date.
8. Run the offline validator and the opt-in network validator.
9. Open each changed link in a normal browser and confirm the final destination. Some hosts block `HEAD` requests, so a successful browser check remains necessary.

## Unresolved destinations

If the official sources do not establish a destination, leave the link
unresolved. The build handles missing entries in the curated file automatically.
If you find a possible match, record it in the issue for further review and
add it to the curated file once you have primary-source evidence.

## Validation

Offline format and duplicate checks:

```sh
npm run prepare:data
npm run validate
```

Redirect and reachability checks:

```sh
node scripts/validate-repository-links.mjs --network
```

The network mode intentionally fails on redirects, non-success HTTP responses, and timeouts so reviewers must inspect the result rather than silently accepting a changed target.

## Full-dataset review queue

Review in this order:

1. Current-year organizations without a verified repository destination.
2. Current-year verified links whose `lastChecked` is older than 90 days.
3. Historical organizations, most recent participation first.
4. Entries sharing a repository URL across different organization names. Check
   whether the names represent the same community or distinct communities
   sharing an umbrella repository.

Do not delete historical records solely because their website or repository is unavailable. Preserve the archive fact and downgrade the link state when evidence is no longer sufficient.
