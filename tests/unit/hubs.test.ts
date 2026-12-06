import { describe, expect, it } from 'vitest';
import {
  buildTaxonomyHubs,
  buildYearHubs,
  hubSlug,
  TAXONOMY_HUB_MIN_ORGANIZATIONS,
} from '../../src/lib/hubs';
import type { Organization } from '../../src/types';

// Synthetic fixtures keep these tests independent of any external archive.
const organizations: Organization[] = ['Alpha', 'Beta', 'Gamma'].map(
  (name) => ({
    name,
    slug: name.toLowerCase(),
    logo: '',
    description: 'Synthetic test organization',
    website: 'https://example.com/' + name.toLowerCase(),
    category: 'Education',
    ideasUrl: '',
    contributionGuide: '',
    communityLinks: [],
    technologies: ['C++', 'TypeScript'],
    topics: ['Testing'],
    years: [2026, 2025],
    latestYear: 2026,
    totalProjects: 2,
    participationCount: 2,
    participations: [2026, 2025].map((year) => ({
      year,
      projectCount: 1,
      projects: [],
    })),
    repository: { repositories: [], source: 'search' },
  }),
);

describe('hub generation', () => {
  it('normalizes punctuation-heavy technology names into stable slugs', () => {
    expect(hubSlug('C++')).toBe('cpp');
    expect(hubSlug('C#')).toBe('c-sharp');
    expect(hubSlug('.NET')).toBe('dotnet');
    expect(hubSlug('F#')).toBe('f-sharp');
    expect(hubSlug('Node.js')).toBe('node-js');
  });

  it('excludes taxonomy pages that do not meet the configured threshold', () => {
    const hubs = buildTaxonomyHubs(organizations, 'technology');
    expect(hubs.find((hub) => hub.slug === 'cpp')?.label).toBe('C++');
    expect(
      hubs.every(
        (hub) => hub.organizationCount >= TAXONOMY_HUB_MIN_ORGANIZATIONS,
      ),
    ).toBe(true);
    expect(buildTaxonomyHubs(organizations.slice(0, 1), 'technology')).toEqual(
      [],
    );
  });

  it('builds year totals from the supplied fixture rather than a published snapshot', () => {
    const hubs = buildYearHubs(organizations);
    expect(hubs.map((hub) => hub.year)).toEqual([2026, 2025]);
    expect(hubs[0].organizationCount).toBe(3);
    expect(hubs[0].projectCount).toBe(3);
  });

  it('does not generate archive hubs when the dataset is absent', () => {
    expect(buildYearHubs([])).toEqual([]);
    expect(buildTaxonomyHubs([], 'technology')).toEqual([]);
  });
});
