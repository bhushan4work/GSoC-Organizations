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
  it('combines case variants only and keeps C, C++, and C# distinct', () => {
    const records = buildRuntime(
      [group('A', ['Python', 'C++', 'C#', 'C']), group('B', ['python'])],
      {},
      {},
    );
    expect(records[0].technologies[0]).toBe(records[1].technologies[0]);
    expect(records[0].technologies).toHaveLength(4);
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
});
