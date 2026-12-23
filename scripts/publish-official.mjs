import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { hash, runtimeSlugs } from './lib/runtime-data.mjs';

const verification = spawnSync(
  process.execPath,
  ['scripts/verify-official.mjs'],
  { stdio: 'inherit' },
);
if (verification.status !== 0) process.exit(verification.status ?? 1);
const candidate = fs.readFileSync('data/official/candidate.ndjson');
const manifest = JSON.parse(
  fs.readFileSync('data/official/import-manifest.json', 'utf8'),
);
const quality = JSON.parse(
  fs.readFileSync('data/official/quality-report.json', 'utf8'),
);
if (hash(candidate) !== manifest.candidate.sha256)
  throw new Error('Candidate checksum does not match import manifest.');
const groups = candidate
  .toString()
  .trim()
  .split('\n')
  .map(JSON.parse)
  .map(({ repository, ...group }) => group);
const archive = groups.map((group) => JSON.stringify(group)).join('\n') + '\n';
fs.writeFileSync('data/official/archive.ndjson', archive);
fs.writeFileSync(
  'data/official/publication.json',
  JSON.stringify(
    {
      schemaVersion: 1,
      publishedAt: new Date().toISOString(),
      file: 'archive.ndjson',
      sha256: hash(archive),
      bytes: Buffer.byteLength(archive),
      organizationNameGroups: groups.length,
      annualOrganizationRecords: groups.reduce(
        (s, g) => s + g.participations.length,
        0,
      ),
      projectRecords: groups.reduce((s, g) => s + g.totalProjects, 0),
      identityPolicy: quality.identityReview.policy,
      sourceResponses: manifest.sources,
      originalCandidateSha256: hash(candidate),
    },
    null,
    2,
  ) + '\n',
);
const slugs = runtimeSlugs(groups);
const redirects = new Map(
  JSON.parse(fs.readFileSync('data/profile-redirects.json', 'utf8')).map(
    ({ from, to }) => [from, to],
  ),
);
const byName = new Map(groups.map((group) => [group.name, group]));
const rows = quality.years
  .map(
    (y) =>
      `| ${y.year} | ${y.publicOrganizations} / ${y.reportedOrganizations} | ${y.publicProjectRecords} / ${y.reportedCompletedProjects} | ${y.projectCountDifference} |`,
  )
  .join('\n');
const missing = groups.flatMap((g) =>
  g.participations.flatMap((p) =>
    p.projects
      .filter((project) => !project.codeUrl)
      .map(
        (project) =>
          `- **${g.name}, ${p.year}** — [${project.title}](${project.provenance.pageUrl}), contributor: ${project.contributor}. Correction key: \`${p.year}/${project.sourceId}\`.`,
      ),
  ),
);
const reviews = quality.identityReview.possibleRenamesOrSharedWebsites
  .map(
    (review, index) =>
      `### ${index + 1}. ${review.website}\n\n${review.names
        .map((name) => {
          const g = byName.get(name);
          const path = `/org/${slugs.get(g.identityKey)}/`;
          const profilePath = redirects.get(path) ?? path;
          return `- **${name}** (${g.years.join(', ')}): [Google record](${g.participations[0].provenance.pageUrl}) · [our profile](https://gsocorganizations.xyz${profilePath})`;
        })
        .join('\n')}`,
  )
  .join('\n\n');
const curated = JSON.parse(
  fs.readFileSync('data/curated-repositories.json', 'utf8'),
);
const repositoryNames = new Set(
  Object.keys(curated).map((name) =>
    name.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(),
  ),
);
const missingRepositories = groups.filter(
  (group) => !repositoryNames.has(group.identityKey),
);
const csv = (value) => `"${String(value).replaceAll('"', '""')}"`;
fs.writeFileSync(
  'docs/repository-review.csv',
  [
    [
      'Organization name',
      'Participation years',
      'Official website',
      'Google archive record',
    ],
    ...missingRepositories.map((group) => [
      group.name,
      group.years.join(', '),
      group.website,
      group.participations[0].provenance.pageUrl,
    ]),
  ]
    .map((row) => row.map(csv).join(','))
    .join('\n') + '\n',
);
const annual = groups.reduce((s, g) => s + g.participations.length, 0);
const projects = groups.reduce((s, g) => s + g.totalProjects, 0);
const gap = quality.years.reduce(
  (s, y) => s + y.reportedCompletedProjects - y.publicProjectRecords,
  0,
);
fs.writeFileSync(
  'docs/data-discrepancies.md',
  `# Official archive: manual review checklist\n\nGenerated ${new Date().toISOString()}. Source: [Google’s archive](https://summerofcode.withgoogle.com/archive).\n\n## Counts\n\n${groups.length} exact-name groups are **not** a verified count of unique communities. There are ${annual.toLocaleString('en-US')} annual participation records and ${projects.toLocaleString('en-US')} public project records. We preserve Google’s public records rather than inventing projects to match its separate headline totals. The net difference from headline project totals is ${gap} fewer records.\n\n| Year | Organizations: records / headline | Projects: records / headline | Project difference |\n| --- | --- | --- | --- |\n${rows}\n\nThese differences are already present in Google’s responses. Their cause is unconfirmed.\n\n## Missing code submission links\n\n${missing.join('\n')}\n\nAdd independently verified corrections to \`data/project-corrections.json\`, keyed by year/project ID, with \`codeUrl\`, \`evidenceUrl\`, and \`lastChecked\` (YYYY-MM-DD). Do not edit generated runtime JSON.\n\n## Names sharing a website (${quality.identityReview.possibleRenamesOrSharedWebsites.length} groups)\n\nThis is a source-level candidate list, not a list of profiles still awaiting consolidation. See [the current identity review log](./organization-identity-review.md) before treating a group as unresolved. Shared websites can indicate a rename, a parent organization, or unrelated programs hosted together; they do not prove identity. No inherited rename mapping is used.\n\n${reviews}\n\n## Repository coverage\n\nRepository coverage and the missing-repository checklist below are a publication-time source-name snapshot. Current curations live in [data/curated-repositories.json](../data/curated-repositories.json); reviewed profiles can combine multiple source names, so a missing exact-name record does not imply the canonical profile lacks a repository. Profiles with no verified destination omit the repository button; no search-engine or guessed destination is used. See [the missing repository checklist](./repository-review.csv) for names, years, official websites, and primary-source records. Historical name variants are included; these are not necessarily separate unresolved communities. Existing GitHub issue numbers and claims are unchanged. Older issue instructions naming the retired compiler should now use \`data/curated-repositories.json\`.\n\n## Other limitations\n\n- Historical project status and project-level tags are often absent. No successful/failed status or technology is guessed.\n- A participation with no public projects is shown as having no public project records; it is not described as a failed program.\n- “Names first seen” means first seen under that name within 2016 onward coverage, not confirmed first participation in GSoC.\n- The canonical profile supplies current descriptive metadata; explicit labels from reviewed members are retained, with reviewed spelling variants normalized for display.\n- Repository destinations come from the separately curated file; ${Object.keys(JSON.parse(fs.readFileSync('data/curated-repositories.json', 'utf8'))).length} entries are retained. Only an explicit identity review can preserve an existing manually verified member destination on a canonical profile that has none; verification flags and dates are not changed.\n`,
);
console.log(
  `Published source archive: ${groups.length} name groups. Review docs/data-discrepancies.md.`,
);
