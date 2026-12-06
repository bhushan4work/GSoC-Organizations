import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createOfficialClient,
  PROGRAMS_URL,
  sha256,
  atomicWrite,
} from './lib/official-client.mjs';
import {
  validateProgramIndex,
  normalizeProgram,
  assembleCandidate,
} from './lib/official-records.mjs';

function argumentsFor(argv) {
  const options = {
    offline: false,
    refresh: false,
    strict: false,
    output: 'data/official',
    cache: '.cache/gsoc-official',
    years: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (['--offline', '--refresh', '--strict'].includes(flag))
      options[flag.slice(2)] = true;
    else if (['--output', '--cache', '--years'].includes(flag)) {
      const value = argv[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${flag}`);
      options[flag.slice(2)] = value;
    } else throw new Error(`Unknown argument: ${flag}`);
  }
  if (options.years) {
    if (!/^\d{4}(?:,\d{4})*$/.test(options.years))
      throw new Error(
        'Use comma-separated years, for example --years 2016,2026',
      );
    options.years = [...new Set(options.years.split(',').map(Number))];
  }
  return options;
}

function markdownReport(report) {
  const rows = report.years
    .map(
      (year) =>
        `| ${year.year} | ${year.publicOrganizations}/${year.reportedOrganizations} | ${year.publicProjectRecords}/${year.reportedCompletedProjects} | ${year.missingProjectFields.codeUrl} | ${year.orphanProjects.length} |`,
    )
    .join('\n');
  const totals = report.totals;
  return `# Independent official archive import

Report generated: ${report.generatedAt}

Status: **${report.status}**. Candidate only; the runtime directory stays disabled.
Source retrieval times are recorded separately in import-manifest.json.

| Year | Public/reported organizations | Public/reported projects | Missing code links | Orphan projects |
| --- | ---: | ---: | ---: | ---: |
${rows}

${totals.organizations} exact-name organization groups; ${totals.participations} annual organization records; ${totals.projects} public project records.

## Field coverage

- Contributor names present: ${totals.projects - totals.missingContributors}/${totals.projects}.
- Full project descriptions present: ${totals.projects - totals.missingDescriptions}/${totals.projects}.
- Code-submission URLs present: ${totals.projects - totals.missingCodeLinks}/${totals.projects}.
- Google's separate program summaries total ${totals.reportedCompletedProjects} completed projects. Public responses contain ${totals.projects} records. A difference in those counts is not by itself proof of an importer error or an explanation of missing records.

## Identity and source handling

- Contributor display names are preserved exactly as supplied by Google. Missing values are counted, never invented.
- Missing legacy project status/tags remain missing. No technology inference or inherited alias tables are used.
- ${report.identityReview.possibleRenamesOrSharedWebsites.length} shared-website groups need identity review; different names are not automatically merged.
- ${report.identityReview.manuallyCuratedRepositoryMatches.length} manually curated repository records match exactly; ${report.identityReview.unmatchedCuratedRepositoryNames.length} require review.
- Every participation/project has a Google source URL, JSON pointer, response SHA-256, retrieval timestamp, and public page URL.

## Limits before publication

${report.publicationBlockers.map((item) => `- ${item}`).join('\n')}

The public endpoints are used by Google's frontend but are not a guaranteed third-party API. Unexpected schemas, duplicate IDs, wrong years, redirects, corrupt caches, and orphan records are rejected or reported as errors. See import-manifest.json for exact sources and hashes, quality-report.json for field-level gaps and identity candidates, and audit-report.json for the latest source-integrity verification.
`;
}

async function main() {
  const options = argumentsFor(process.argv.slice(2));
  const getSource = createOfficialClient({
    cacheDirectory: options.cache,
    offline: options.offline,
    refresh: options.refresh,
  });
  const index = await getSource(PROGRAMS_URL);
  const available = validateProgramIndex(index.data);
  const programs = available.filter((program) =>
    options.years ? options.years.includes(program.year) : program.year >= 2016,
  );
  if (
    !programs.length ||
    options.years?.some(
      (year) => !programs.some((program) => program.year === year),
    )
  )
    throw new Error(
      'A requested year is not present in the official archive index.',
    );
  const sources = [index.receipt];
  const normalized = [];
  for (const program of programs) {
    console.log(`Fetching Google archive ${program.year}…`);
    const organizationSource = await getSource(
      `${PROGRAMS_URL}${program.year}/organizations/`,
    );
    const projectSource = await getSource(
      `${PROGRAMS_URL}${program.year}/projects/`,
    );
    const result = normalizeProgram(program, organizationSource, projectSource);
    normalized.push(result);
    sources.push(organizationSource.receipt, projectSource.receipt);
    console.log(
      `  ${result.quality.publicOrganizations} organizations; ${result.quality.publicProjectRecords} public projects (summary: ${program.reportedCompletedProjects}).`,
    );
  }
  const curated = JSON.parse(
    await fs.readFile('data/curated-repositories.json', 'utf8'),
  );
  const candidate = assembleCandidate(normalized, curated);
  const errors = normalized.flatMap((program) => [
    ...program.quality.orphanProjects.map(
      (record) => `Orphan project ${program.year}/${record.sourceId}`,
    ),
    ...program.quality.nameDisagreements.map(
      (record) =>
        `Organization name mismatch for project ${program.year}/${record.projectSourceId}`,
    ),
  ]);
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    status: errors.length ? 'failed' : 'review-required',
    source: PROGRAMS_URL,
    years: normalized.map((program) => program.quality),
    totals: {
      organizations: candidate.organizations.length,
      participations: normalized.reduce(
        (sum, program) => sum + program.organizations.length,
        0,
      ),
      projects: normalized.reduce(
        (sum, program) => sum + program.quality.publicProjectRecords,
        0,
      ),
      reportedCompletedProjects: normalized.reduce(
        (sum, program) => sum + program.quality.reportedCompletedProjects,
        0,
      ),
      missingContributors: normalized.reduce(
        (sum, program) =>
          sum + program.quality.missingProjectFields.contributor,
        0,
      ),
      missingCodeLinks: normalized.reduce(
        (sum, program) => sum + program.quality.missingProjectFields.codeUrl,
        0,
      ),
      missingDescriptions: normalized.reduce(
        (sum, program) =>
          sum + program.quality.missingProjectFields.description,
        0,
      ),
    },
    identityReview: candidate.identityReview,
    errors,
    publicationBlockers: [
      'Review differences between Google’s headline counts and its publicly returned project records; the reason for any gap is not established by this importer.',
      'Review possible organization renames/shared websites and unmatched manual repository entries using primary-source evidence.',
      'Fresh logo URLs are recorded, but image downloads and public/runtime integration are separate steps.',
      'Do not enable the runtime directory merely because the import command completed. Review this candidate and its source provenance first.',
    ],
  };
  const contents =
    candidate.organizations
      .map((organization) => JSON.stringify(organization))
      .join('\n') + '\n';
  const manifest = {
    schemaVersion: 1,
    generatedAt: report.generatedAt,
    officialOrigin: 'https://summerofcode.withgoogle.com',
    sources,
    candidate: {
      file: 'candidate.ndjson',
      sha256: sha256(contents),
      bytes: Buffer.byteLength(contents),
      organizationCount: candidate.organizations.length,
    },
    identityPolicy: candidate.identityReview.policy,
    curatedRepositoriesSha256: sha256(
      await fs.readFile('data/curated-repositories.json'),
    ),
  };
  await atomicWrite(path.join(options.output, 'candidate.ndjson'), contents);
  await atomicWrite(
    path.join(options.output, 'quality-report.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  await atomicWrite(
    path.join(options.output, 'quality-report.md'),
    markdownReport(report),
  );
  await atomicWrite(
    path.join(options.output, 'import-manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  );
  console.log(
    `\nCandidate: ${candidate.organizations.length} organization groups and ${report.totals.projects} projects.\nReport: ${path.join(options.output, 'quality-report.md')}\nRuntime files were not changed.`,
  );
  if (errors.length) process.exitCode = 1;
  else if (
    options.strict &&
    report.years.some(
      (year) => year.projectCountDifference || year.organizationCountDifference,
    )
  )
    process.exitCode = 2;
}

main().catch((error) => {
  console.error(`Official import failed: ${error.message}`);
  process.exitCode = 1;
});
