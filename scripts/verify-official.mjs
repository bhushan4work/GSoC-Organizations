import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  atomicWrite,
  createOfficialClient,
  OFFICIAL_ORIGIN,
  PROGRAMS_URL,
  sha256,
} from './lib/official-client.mjs';
import { identityName } from './lib/official-records.mjs';

async function main() {
  const options = {
    output: 'data/official',
    cache: '.cache/gsoc-official',
    live: false,
  };
  for (let index = 2; index < process.argv.length; index += 1) {
    const flag = process.argv[index];
    if (flag === '--live') {
      options.live = true;
      continue;
    }
    if (!['--output', '--cache'].includes(flag))
      throw new Error(`Unknown option: ${flag}`);
    const value = process.argv[++index];
    if (!value || value.startsWith('--'))
      throw new Error(`Missing value for ${flag}`);
    options[flag.slice(2)] = value;
  }
  const manifest = JSON.parse(
    await fs.readFile(
      path.join(options.output, 'import-manifest.json'),
      'utf8',
    ),
  );
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.officialOrigin, OFFICIAL_ORIGIN);
  assert.equal(manifest.candidate.file, 'candidate.ndjson');
  const bytes = await fs.readFile(
    path.join(options.output, 'candidate.ndjson'),
  );
  assert.equal(
    sha256(bytes),
    manifest.candidate.sha256,
    'Candidate hash differs from the import manifest.',
  );
  assert.equal(bytes.length, manifest.candidate.bytes);
  assert.equal(
    sha256(await fs.readFile('data/curated-repositories.json')),
    manifest.curatedRepositoriesSha256,
    'Curated repository input changed; import again.',
  );
  const get = createOfficialClient({
    cacheDirectory: options.cache,
    offline: true,
  });
  const sources = new Map();
  for (const receipt of manifest.sources) {
    assert(!sources.has(receipt.url), 'Duplicate source receipt.');
    const source = await get(receipt.url);
    assert.equal(source.receipt.sha256, receipt.sha256);
    assert.equal(source.receipt.retrievedAt, receipt.retrievedAt);
    sources.set(receipt.url, source);
  }
  assert(sources.has(PROGRAMS_URL), 'Missing official program-index receipt.');
  function original(evidence, expectedUrl, pageUrl) {
    assert.equal(evidence.url, expectedUrl);
    assert.equal(evidence.pageUrl, pageUrl);
    assert.match(evidence.jsonPointer, /^\/(?:0|[1-9]\d*)$/);
    const source = sources.get(evidence.url);
    assert(source, 'Record points to an unrecorded source.');
    assert.equal(evidence.sha256, source.receipt.sha256);
    assert.equal(evidence.retrievedAt, source.receipt.retrievedAt);
    const record = source.data[Number(evidence.jsonPointer.slice(1))];
    assert(record, 'Source JSON pointer does not exist.');
    return record;
  }
  const candidate = bytes
    .toString('utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  assert.equal(candidate.length, manifest.candidate.organizationCount);
  const identities = new Set();
  const organizations = new Set();
  const projects = new Set();
  for (const group of candidate) {
    assert(!identities.has(group.identityKey), 'Duplicate group identity.');
    identities.add(group.identityKey);
    let count = 0;
    const years = new Set();
    for (const participation of group.participations) {
      const year = participation.year;
      assert(!years.has(year), 'Duplicate annual participation in one group.');
      years.add(year);
      assert.equal(identityName(participation.name), group.identityKey);
      const url = `${PROGRAMS_URL}${year}/organizations/`;
      const raw = original(
        participation.provenance,
        url,
        `${OFFICIAL_ORIGIN}/archive/${year}/organizations/${encodeURIComponent(participation.sourceId)}/`,
      );
      assert.equal(participation.name, raw.name);
      assert.equal(participation.sourceId, raw.slug);
      assert.equal(String(year), raw.program_slug);
      const organizationId = `${year}/${participation.sourceId}`;
      assert(!organizations.has(organizationId));
      organizations.add(organizationId);
      for (const project of participation.projects) {
        const url = `${PROGRAMS_URL}${year}/projects/`;
        const raw = original(
          project.provenance,
          url,
          `${OFFICIAL_ORIGIN}/archive/${year}/projects/${encodeURIComponent(project.sourceId)}/`,
        );
        assert.equal(raw.organization_slug, participation.sourceId);
        assert.equal(raw.program_slug, String(year));
        assert.equal(project.sourceId, raw.id);
        assert.equal(project.title, raw.title);
        assert.equal(project.contributor, raw.contributor_display_name ?? '');
        assert.equal(project.codeUrl, raw.project_code_url ?? '');
        const id = `${year}/${project.sourceId}`;
        assert(!projects.has(id), 'Duplicate published project.');
        projects.add(id);
        count++;
      }
    }
    assert.equal(group.totalProjects, count);
    assert.deepEqual(group.years, [...years]);
    assert.equal(group.latestYear, Math.max(...years));
  }
  for (const [url, source] of sources) {
    if (url === PROGRAMS_URL) continue;
    const match = new URL(url).pathname.match(
      /\/programs\/(\d{4})\/(organizations|projects)\/$/,
    );
    assert(match, 'Unexpected source kind.');
    const ids = match[2] === 'projects' ? projects : organizations;
    for (const row of source.data)
      assert(
        ids.has(`${match[1]}/${match[2] === 'projects' ? row.id : row.slug}`),
        'An official source record was lost from the candidate.',
      );
  }
  const liveSpotChecks = [];
  if (options.live) {
    const live = createOfficialClient({
      cacheDirectory: options.cache,
      refresh: true,
    });
    const years = [
      ...new Set(candidate.flatMap((group) => group.years)),
    ].sort();
    for (const year of years) {
      const records = candidate
        .flatMap((group) =>
          group.participations.filter((record) => record.year === year),
        )
        .sort((left, right) => right.projects.length - left.projects.length);
      const sample = records[0];
      const organization = await live(
        `${PROGRAMS_URL}${year}/organizations/${encodeURIComponent(sample.sourceId)}/`,
      );
      assert(
        Array.isArray(organization.data.projects),
        'Live organization detail has no project array.',
      );
      assert.deepEqual(
        organization.data.projects.map((project) => project.id).sort(),
        sample.projects.map((project) => project.sourceId).sort(),
        'Live organization project IDs differ from the annual list.',
      );
      const sampleProject = sample.projects[0];
      assert(sampleProject, 'No public project available for the live sample.');
      const project = await live(
        `${OFFICIAL_ORIGIN}/api/archive/projects/${encodeURIComponent(sampleProject.sourceId)}/`,
      );
      assert.equal(project.data.title, sampleProject.title);
      assert.equal(
        project.data.contributor_display_name ?? '',
        sampleProject.contributor,
      );
      assert.equal(project.data.project_code_url ?? '', sampleProject.codeUrl);
      liveSpotChecks.push({
        year,
        organization: organization.receipt,
        project: project.receipt,
        organizationProjectCount: sample.projects.length,
        projectIdsMatchAnnualList: true,
        projectTitleContributorAndCodeMatch: true,
      });
      console.log(
        `Live ${year}: organization detail and project detail match the imported lists.`,
      );
    }
  }
  const audit = {
    schemaVersion: 1,
    verifiedAt: new Date().toISOString(),
    candidateSha256: manifest.candidate.sha256,
    sourceResponsesVerified: sources.size,
    organizationGroups: identities.size,
    annualOrganizationRecordsVerified: organizations.size,
    projectRecordsVerified: projects.size,
    contributorNamesAndCodeLinksMatchSource: true,
    allSourceRecordsAccountedFor: true,
    candidateChecksumVerified: true,
    liveSpotChecks,
    networkRequests: liveSpotChecks.length * 2,
  };
  await atomicWrite(
    path.join(options.output, 'audit-report.json'),
    JSON.stringify(audit, null, 2) + '\n',
  );
  console.log(JSON.stringify(audit, null, 2));
}

main().catch((error) => {
  console.error(`Official verification failed: ${error.message}`);
  process.exitCode = 1;
});
