import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertOfficialEndpoint,
  createOfficialClient,
  PROGRAMS_URL,
  sha256,
} from '../../scripts/lib/official-client.mjs';
import {
  assembleCandidate,
  htmlText,
  normalizeProgram,
  sourceTags,
  validateProgramIndex,
} from '../../scripts/lib/official-records.mjs';

const program = {
  year: 2026,
  reportedOrganizations: 1,
  reportedCompletedProjects: 1,
};
const org = {
  slug: 'example',
  name: 'Example Foundation',
  program_slug: '2026',
  website_url: 'https://example.org/',
  logo_url: 'https://example.org/logo.png',
  tagline: 'Tools for education',
  description_html: '<p>Example &amp; tools</p>',
  tech_tags: ['Python'],
  topic_tags: ['education'],
  categories: ['Science'],
};
const project = {
  id: 'project-one',
  title: 'Build a tool',
  program_slug: '2026',
  organization_slug: 'example',
  organization_name: 'Example Foundation',
  contributor_display_name: '  Example Contributor Δ  ',
  abstract_html: '<p>A &lt; B &amp; C</p><script>bad()</script>',
  abstract_short: 'A short summary',
  project_code_url: 'https://example.org/submission',
  status: 'passed',
};
function source(data: unknown[], kind: string) {
  return {
    data,
    receipt: {
      url: `${PROGRAMS_URL}2026/${kind}/`,
      retrievedAt: '2026-12-03T00:00:00.000Z',
      sha256: sha256(JSON.stringify(data)),
    },
  };
}
function normalize(orgs = [org], projects = [project]) {
  return normalizeProgram(
    program,
    source(orgs, 'organizations'),
    source(projects, 'projects'),
  );
}

describe('independent official archive records', () => {
  it('preserves contributor spelling, submission URLs, and original-source evidence', () => {
    const result = normalize();
    const record = result.organizations[0].projects[0];
    expect(record.contributor).toBe(project.contributor_display_name);
    expect(record.codeUrl).toBe(project.project_code_url);
    expect(record.provenance.url).toBe(`${PROGRAMS_URL}2026/projects/`);
    expect(record.provenance.jsonPointer).toBe('/0');
    expect(record.provenance.sha256).toBe(sha256(JSON.stringify([project])));
    expect(result.quality.orphanProjects).toEqual([]);
  });

  it('extracts text with HTML entities and boundaries without retaining executable markup', () => {
    expect(
      htmlText(
        '<p>std::vector&lt;T&gt;</p><p>One &amp; two</p><style>body{}</style>',
      ),
    ).toBe('std::vector<T> One & two');
    expect(normalize().organizations[0].projects[0].description).toBe(
      'A < B & C',
    );
  });

  it('does not invent missing fields or merge technology synonyms', () => {
    const record = {
      ...project,
      contributor_display_name: '',
      project_code_url: '',
      status: undefined,
      tech_tags: undefined,
    };
    const result = normalize([org], [record]);
    expect(result.quality.missingProjectFields.contributor).toBe(1);
    expect(result.quality.missingProjectFields.codeUrl).toBe(1);
    expect(result.quality.missingProjectFields.status).toBe(1);
    expect(result.organizations[0].projects[0].status).toBeNull();
    expect(sourceTags([' C++ ', 'c++', 'C++17', 'Python', 'python'])).toEqual([
      'C++',
      'C++17',
      'Python',
    ]);
  });

  it('retains participation with zero public projects and reports headline differences', () => {
    const result = normalize([org], []);
    expect(result.organizations).toHaveLength(1);
    expect(result.quality.zeroProjectOrganizations).toEqual([
      { sourceId: 'example', name: 'Example Foundation' },
    ]);
    expect(result.quality.projectCountDifference).toBe(-1);
  });

  it('reports orphan projects and conflicting organization labels rather than guessing a match', () => {
    expect(
      normalize([org], [{ ...project, organization_slug: 'not-listed' }])
        .quality.orphanProjects,
    ).toHaveLength(1);
    expect(
      normalize(
        [org],
        [{ ...project, organization_name: 'Another organization' }],
      ).quality.nameDisagreements,
    ).toHaveLength(1);
  });

  it('rejects duplicate IDs, duplicate organization names, wrong years, and malformed arrays', () => {
    expect(() => normalize([org], [project, project])).toThrow(
      'Duplicate project ID',
    );
    expect(() =>
      normalize(
        [org, { ...org, slug: 'other', name: 'example foundation' }],
        [],
      ),
    ).toThrow('Duplicate organization');
    expect(() => normalize([{ ...org, program_slug: '2025' }], [])).toThrow(
      'wrong year',
    );
    expect(() =>
      normalize([org], [{ ...project, program_slug: '2025' }]),
    ).toThrow('wrong year');
    expect(() =>
      normalize([{ ...org, tech_tags: 'Python' } as never], []),
    ).toThrow('tag array');
    expect(() =>
      normalizeProgram(
        program,
        source([], 'organizations'),
        source([], 'projects'),
      ),
    ).toThrow('empty archive');
    expect(() =>
      normalize(
        [org],
        [{ ...project, project_code_url: 'javascript:alert(1)' }],
      ),
    ).toThrow('Invalid code');
  });

  it('validates official program counts without assuming a fixed set of years', () => {
    expect(
      validateProgramIndex([
        { year: '2026', slug: '2026', organization_count: 1, project_count: 2 },
      ])[0].year,
    ).toBe(2026);
    expect(() => validateProgramIndex([])).toThrow();
    expect(() =>
      validateProgramIndex([
        { year: '2026', slug: '2025', organization_count: 1, project_count: 2 },
      ]),
    ).toThrow();
  });

  it('groups only matching names and flags shared websites instead of importing rename aliases', () => {
    const current = normalize();
    const older = {
      year: 2025,
      organizations: [
        { ...current.organizations[0], name: 'Former Example Name' },
      ],
    };
    const candidate = assembleCandidate([current, older], {
      'Example Foundation': { repositories: [], source: 'manual' },
      'Unmatched Name': { repositories: [], source: 'manual' },
    });
    expect(candidate.organizations).toHaveLength(2);
    expect(candidate.identityReview.possibleRenamesOrSharedWebsites).toEqual([
      {
        website: 'example.org/',
        names: ['Example Foundation', 'Former Example Name'],
      },
    ]);
    expect(candidate.identityReview.manuallyCuratedRepositoryMatches).toEqual([
      'Example Foundation',
    ]);
    expect(candidate.identityReview.unmatchedCuratedRepositoryNames).toEqual([
      'Unmatched Name',
    ]);
    const sameName = assembleCandidate([
      current,
      {
        ...older,
        organizations: [
          { ...older.organizations[0], name: 'EXAMPLE FOUNDATION' },
        ],
      },
    ]);
    expect(sameName.organizations).toHaveLength(1);
    expect(sameName.organizations[0].years).toEqual([2026, 2025]);
  });
});

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});
async function cacheDirectory() {
  const directory = await mkdtemp(
    path.join(os.tmpdir(), 'gsoc-official-test-'),
  );
  directories.push(directory);
  return directory;
}
const jsonResponse = (data: unknown) =>
  new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });

describe('official source retrieval', () => {
  it('allows only public archive endpoints on the official Google origin', () => {
    expect(assertOfficialEndpoint(PROGRAMS_URL)).toBe(PROGRAMS_URL);
    for (const url of [
      'https://gsocorganizations.dev/2016.json',
      'https://example.org/api/archive/programs/',
      'http://summerofcode.withgoogle.com/api/archive/programs/',
      `${PROGRAMS_URL}?redirect=x`,
      'https://summerofcode.withgoogle.com/api/manage/users/',
    ])
      expect(() => assertOfficialEndpoint(url)).toThrow();
  });

  it('records response hashes and supports exact offline replay without networking', async () => {
    const directory = await cacheDirectory();
    const fetcher = vi.fn(async () => jsonResponse([{ year: '2026' }]));
    const get = createOfficialClient({
      cacheDirectory: directory,
      fetcher,
      sleep: async () => {},
      now: () => '2026-12-03T00:00:00Z',
    });
    const result = await get(PROGRAMS_URL);
    expect(result.receipt.sha256).toBe(
      sha256(JSON.stringify([{ year: '2026' }])),
    );
    const offlineFetch = vi.fn();
    const offline = createOfficialClient({
      cacheDirectory: directory,
      offline: true,
      fetcher: offlineFetch,
    });
    expect(await offline(PROGRAMS_URL)).toEqual(result);
    expect(offlineFetch).not.toHaveBeenCalled();
    await writeFile(
      path.join(directory, `${sha256(PROGRAMS_URL)}.body.json`),
      '[]',
    );
    await expect(offline(PROGRAMS_URL)).rejects.toThrow('integrity');
  });

  it('retries rate limiting with the requested wait, but does not retry a missing endpoint', async () => {
    const directory = await cacheDirectory();
    const sleep = vi.fn(async () => {});
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
      )
      .mockResolvedValueOnce(jsonResponse([]));
    await createOfficialClient({ cacheDirectory: directory, fetcher, sleep })(
      PROGRAMS_URL,
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2000);
    const missing = vi.fn(async () => new Response('', { status: 404 }));
    await expect(
      createOfficialClient({
        cacheDirectory: directory,
        refresh: true,
        fetcher: missing,
        sleep,
      })(PROGRAMS_URL),
    ).rejects.toThrow('404');
    expect(missing).toHaveBeenCalledTimes(1);
    // The failed refresh did not overwrite the last successful cached response.
    expect(
      JSON.parse(
        await readFile(
          path.join(directory, `${sha256(PROGRAMS_URL)}.body.json`),
          'utf8',
        ),
      ),
    ).toEqual([]);
  });

  it('rejects HTML/error responses and missing offline sources', async () => {
    const directory = await cacheDirectory();
    await expect(
      createOfficialClient({
        cacheDirectory: directory,
        fetcher: async () => new Response('<html>error</html>'),
        sleep: async () => {},
      })(PROGRAMS_URL),
    ).rejects.toThrow('Expected JSON');
    await expect(
      createOfficialClient({ cacheDirectory: directory, offline: true })(
        PROGRAMS_URL,
      ),
    ).rejects.toThrow('No verified cached source');
    expect(() =>
      createOfficialClient({
        cacheDirectory: directory,
        offline: true,
        refresh: true,
      }),
    ).toThrow('cannot be combined');
  });
});
