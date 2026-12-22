import { describe, expect, it } from 'vitest';
import {
  COMPARISON_LIMIT,
  comparisonPath,
  parseComparisonSlugs,
  toggleComparison,
} from '../../src/lib/comparison';

const known = new Set([
  'numfocus',
  'python-software-foundation',
  'apache-software-foundation',
  'cern-hsf',
]);

describe('comparison links', () => {
  it('restores all known slugs in their original order', () => {
    expect(
      parseComparisonSlugs(
        '?orgs=unknown,numfocus,numfocus,python-software-foundation%2Capache-software-foundation,cern-hsf&utm_source=test',
        known,
      ),
    ).toEqual([
      'numfocus',
      'python-software-foundation',
      'apache-software-foundation',
      'cern-hsf',
    ]);
  });

  it('resolves published profile aliases without adding duplicate organizations', () => {
    expect(
      parseComparisonSlugs(
        '?orgs=the-apache-software-foundation,apache-software-foundation&orgs=numfocus',
        known,
        { 'the-apache-software-foundation': 'apache-software-foundation' },
      ),
    ).toEqual(['apache-software-foundation', 'numfocus']);
  });

  it('ignores empty, unknown, and malformed values', () => {
    expect(parseComparisonSlugs('', known)).toEqual([]);
    expect(
      parseComparisonSlugs(
        '?orgs=,unknown,../numfocus,numfocus%26x%3D1,%ZZ,constructor',
        known,
      ),
    ).toEqual([]);
  });

  it('makes a stable, clean share URL and falls back to the bare comparison path', () => {
    expect(
      comparisonPath([
        'numfocus',
        'python-software-foundation',
        'numfocus',
        'bad&ref=1',
      ]),
    ).toBe('/compare/?orgs=numfocus,python-software-foundation');
    expect(comparisonPath([])).toBe('/compare/');
  });
});

it('adds a fourth organization and removes selections by slug', () => {
  const [one, two, three, four] = [...known].map((slug) => ({
    slug,
    name: slug,
  }));
  const selected = [one, two, three];
  expect(toggleComparison([one, two], three)).toEqual(selected);
  expect(toggleComparison(selected, four)).toEqual([...selected, four]);
  expect(
    toggleComparison(selected, { ...two, name: 'Different label' }),
  ).toEqual([one, three]);
});

it('caps restored and new comparisons at the same limit', () => {
  const entries = Array.from({ length: COMPARISON_LIMIT + 1 }, (_, index) => ({
    slug: `organization-${index + 1}`,
    name: `Organization ${index + 1}`,
  }));
  const slugs = entries.map(({ slug }) => slug);
  const atLimit = entries.slice(0, COMPARISON_LIMIT);
  expect(
    parseComparisonSlugs(`?orgs=${slugs.join(',')}`, new Set(slugs)),
  ).toEqual(slugs.slice(0, COMPARISON_LIMIT));
  expect(toggleComparison(atLimit, entries[COMPARISON_LIMIT])).toBe(atLimit);
  expect(toggleComparison(atLimit, entries[0])).toEqual(atLimit.slice(1));
});
