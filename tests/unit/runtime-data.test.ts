import { describe, it, expect } from 'vitest';
import { buildRuntime, runtimeSlugs } from '../../scripts/lib/runtime-data.mjs';
const group = (name: string, technologies = ['Python']) => ({
  identityKey: name.toLowerCase(),
  name,
  website: 'https://example.org/',
  logo: 'https://summerofcode.withgoogle.com/media/a.png',
  description: 'Independent fixture',
  categories: ['Science', 'Education'],
  technologies,
  topics: ['Data'],
  ideasUrl: '',
  participations: [
    {
      year: 2026,
      provenance: {
        pageUrl:
          'https://summerofcode.withgoogle.com/archive/2026/organizations/test/',
      },
      projects: [
        {
          sourceId: 'x',
          title: 'A project',
          contributor: 'Original name',
          description: 'Full description',
          shortDescription: 'Short',
          codeUrl: '',
          provenance: {
            pageUrl:
              'https://summerofcode.withgoogle.com/archive/2026/projects/x/',
          },
        },
      ],
    },
  ],
});
describe('runtime archive integration', () => {
  it('keeps different names sharing websites separate and preserves contributor attribution', () => {
    const records = buildRuntime(
      [group('Old name'), group('New name')],
      {},
      {},
    );
    expect(records).toHaveLength(2);
    expect(records[0].participations[0].projects[0].contributor).toBe(
      'Original name',
    );
    expect(
      records[0].participations[0].projects[0].inferredTechnologies,
    ).toEqual([]);
    expect(records[0].categories).toEqual(['Science', 'Education']);
  });
  it('normalizes reviewed spellings and keeps C, C++, and C# distinct', () => {
    const records = buildRuntime(
      [
        group('A', ['Python', 'C++', 'C#', 'C', 'cpp', 'postgres']),
        group('B', ['python', 'cpp', 'postgresql']),
      ],
      {},
      {},
    );
    expect(records[0].technologies).toEqual([
      'Python',
      'C++',
      'C#',
      'C',
      'PostgreSQL',
    ]);
    expect(records[1].technologies).toEqual(['Python', 'C++', 'PostgreSQL']);
  });
  it('expands explicit combined technologies and normalizes equivalent topic labels', () => {
    const source = group('A', [
      'c/c++',
      'C++17',
      'C#',
      'C\\C++',
      'c/c==',
      'c/c+',
      'python 3',
      'html/css/js',
      'HTML5',
      'CSS3',
      'javascipt',
      'ReactJS',
      'react-native',
      'golan',
      'r-project',
      'ruby on rail',
      'free/netbsd',
    ]);
    source.topics = [
      'ai/ml',
      'artificial intelligence',
      'machine-learning',
      'computer-vision',
      'computer vision',
    ];
    const [record] = buildRuntime([source], {}, {});
    expect(record.technologies).toEqual([
      'C',
      'C++',
      'C#',
      'Python',
      'HTML',
      'CSS',
      'JavaScript',
      'React',
      'React Native',
      'Go',
      'R',
      'Ruby on Rails',
      'free/netbsd',
    ]);
    expect(record.topics).toEqual([
      'AI',
      'machine learning',
      'computer vision',
    ]);
    expect(source.technologies).toContain('c/c++');
    expect(source.topics).toContain('ai/ml');
    expect(record.categories).toEqual(['Science', 'Education']);
  });
  it('gives colliding names deterministic distinct URLs', () => {
    const groups = [group('A+B'), group('A B')];
    const slugs = runtimeSlugs(groups);
    expect(new Set(slugs.values()).size).toBe(2);
    expect(runtimeSlugs([...groups].reverse())).toEqual(slugs);
  });
  it('applies curated repositories only to the matching name', () => {
    const entry = {
      repositories: [{ url: 'https://github.com/example' }],
      source: 'manual',
    };
    const records = buildRuntime([group('A'), group('B')], { a: entry }, {});
    expect(records[0].repository).toEqual(entry);
    expect(records[1].repository.repositories).toEqual([]);
  });
  it('applies source-backed corrections without overwriting the collected record', () => {
    const original = group('A');
    const correction = {
      '2026/x': {
        codeUrl: 'https://example.org/code',
        evidenceUrl: 'https://example.org/evidence',
        lastChecked: '2026-12-04',
      },
    };
    const [record] = buildRuntime([original], {}, {}, correction);
    expect(record.participations[0].projects[0].codeUrl).toBe(
      correction['2026/x'].codeUrl,
    );
    expect(original.participations[0].projects[0].codeUrl).toBe('');
    expect(() =>
      buildRuntime(
        [original],
        {},
        {},
        { '2026/missing': correction['2026/x'] },
      ),
    ).toThrow();
    expect(() =>
      buildRuntime(
        [original],
        {},
        {},
        {
          '2026/x': { ...correction['2026/x'], codeUrl: 'javascript:alert(1)' },
        },
      ),
    ).toThrow();
  });
  it('does not substitute a stale image when Google reports a new logo source', () => {
    const [record] = buildRuntime(
      [group('A')],
      {},
      {
        a: {
          source: 'https://example.org/old.png',
          path: '/organization-logos/old.png',
        },
      },
    );
    expect(record.logo).toBe('');
  });

  it('joins only reviewed identities without changing source records or unrelated slugs', () => {
    const old = group('Old name');
    old.participations[0].year = 2020;
    const current = group('Current name');
    const original = structuredClone([old, current, group('Other')]);
    const review = {
      canonicalName: 'Current name',
      members: ['Old name', 'Current name'],
      evidenceUrls: ['https://example.org/rename'],
      reason: 'Official rename announcement',
      lastChecked: '2026-12-07',
    };
    const records = buildRuntime(original, {}, {}, {}, [review]);
    const merged = records.find((record) => record.name === 'Current name')!;
    expect(records).toHaveLength(2);
    expect(merged.years).toEqual([2026, 2020]);
    expect(merged.totalProjects).toBe(2);
    expect(merged.participations.map((p) => p.organizationName)).toEqual([
      'Current name',
      'Old name',
    ]);
    expect(merged.participations[1].projects[0].contributor).toBe(
      'Original name',
    );
    expect(records.find((record) => record.name === 'Other')?.slug).toBe(
      buildRuntime([group('Other')], {}, {})[0].slug,
    );
    expect(original).toEqual([old, current, group('Other')]);
    expect(() =>
      buildRuntime(original, {}, {}, {}, [
        { ...review, members: ['Missing', 'Current name'] },
      ]),
    ).toThrow('Invalid identity review');
    expect(() =>
      buildRuntime([group('Old name'), current], {}, {}, {}, [review]),
    ).toThrow('overlapping years');
    expect(() => buildRuntime(original, {}, {}, {}, [review, review])).toThrow(
      'Invalid identity review',
    );
  });

  it('uses a reviewed canonical slug and its cached logo for colliding names', () => {
    const old = group('A+B');
    old.participations[0].year = 2020;
    const current = group('A B');
    const review = {
      canonicalName: current.name,
      canonicalSlug: 'ab-project',
      members: [old.name, current.name],
      evidenceUrls: ['https://example.org/rename'],
      reason: 'Official naming history',
      lastChecked: '2026-12-23',
    };
    const logo = {
      source: current.logo,
      path: '/organization-logos/cached.png',
    };
    const [record] = buildRuntime(
      [old, current],
      {},
      { 'ab-project': logo },
      {},
      [review],
    );
    expect(record.slug).toBe('ab-project');
    expect(record.logo).toBe(logo.path);
    expect(record.years).toEqual([2026, 2020]);
    expect(() =>
      buildRuntime([old, current], {}, {}, {}, [
        { ...review, canonicalSlug: 'Invalid/slug' },
      ]),
    ).toThrow('Invalid identity review');
    expect(() =>
      buildRuntime([old, current, group('AB Project')], {}, {}, {}, [review]),
    ).toThrow('Duplicate published organization slug');
  });

  it('retains explicit historical labels when a reviewed profile is consolidated', () => {
    const old = group('Old name', ['C', 'C++']);
    old.participations[0].year = 2020;
    old.categories = ['Education'];
    old.topics = ['Legacy topic'];
    const current = group('Current name', ['Python', 'C++']);
    current.categories = ['Science'];
    const review = {
      canonicalName: 'Current name',
      members: ['Old name', 'Current name'],
      evidenceUrls: ['https://example.org/rename'],
      reason: 'Official rename announcement',
      lastChecked: '2026-12-08',
    };
    const [merged] = buildRuntime([old, current], {}, {}, {}, [review]);
    expect(merged.technologies).toEqual(['Python', 'C++', 'C']);
    expect(merged.categories).toEqual(['Science', 'Education']);
    expect(merged.category).toBe('Science');
    expect(merged.topics).toEqual(['Data', 'Legacy topic']);
    expect(old.technologies).toEqual(['C', 'C++']);
  });

  it('retains verified old-name curation after a merge and prefers the current destination', () => {
    const old = group('Old name');
    old.participations[0].year = 2020;
    const current = group('Current name');
    const review = {
      canonicalName: 'Current name',
      members: ['Old name', 'Current name'],
      evidenceUrls: ['https://example.org/rename'],
      reason: 'Official rename announcement',
      lastChecked: '2026-12-07',
    };
    const oldEntry = {
      repositories: [{ url: 'https://github.com/example/old', verified: true }],
      source: 'manual',
    };
    const curated = { 'Old name': oldEntry };
    expect(
      buildRuntime([old, current], curated, {}, {}, [review])[0].repository,
    ).toEqual(oldEntry);
    const currentEntry = {
      repositories: [
        { url: 'https://github.com/example/current', verified: true },
      ],
      source: 'manual',
    };
    expect(
      buildRuntime(
        [old, current],
        { ...curated, 'Current name': currentEntry },
        {},
        {},
        [review],
      )[0].repository,
    ).toEqual({
      ...currentEntry,
      repositories: [...currentEntry.repositories, ...oldEntry.repositories],
    });
    expect(
      buildRuntime(
        [old, current],
        { 'Old name': oldEntry, 'Current name': oldEntry },
        {},
        {},
        [review],
      )[0].repository.repositories,
    ).toHaveLength(1);
    const unverified = {
      repositories: [
        { url: 'https://github.com/example/guess', verified: false },
      ],
      source: 'derived',
    };
    expect(
      buildRuntime([old, current], { 'Old name': unverified }, {}, {}, [
        review,
      ])[0].repository,
    ).toEqual({ repositories: [], source: 'search' });
    expect(curated['Old name']).toEqual(oldEntry);
  });

  it('adds reviewed contribution guides and rejects unknown names or unsafe links', () => {
    const guide = {
      url: 'https://example.org/contributing',
      evidenceUrl: 'https://example.org/',
      startingPoint: 'Build the project and reproduce an issue.',
      lastChecked: '2026-12-07',
    };
    const source = group('A');
    const [record] = buildRuntime([source], {}, {}, {}, [], { A: guide });
    expect(record.contributionGuide).toBe(guide.url);
    expect(record.contributionHint).toBe(guide.startingPoint);
    expect(source).not.toHaveProperty('contributionGuide');
    expect(() =>
      buildRuntime([source], {}, {}, {}, [], { Missing: guide }),
    ).toThrow('Invalid contribution guide');
    expect(() =>
      buildRuntime([source], {}, {}, {}, [], {
        A: { ...guide, url: 'javascript:alert(1)' },
      }),
    ).toThrow('Invalid contribution guide');
  });
});
