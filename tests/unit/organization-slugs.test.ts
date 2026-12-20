import { expect, it } from 'vitest';
import {
  normalizeOrganizationSlugs,
  pathWithOrganizationSlugs,
  readOrganizationSlugs,
} from '../../src/lib/organization-slugs';

it('round-trips a shortlist with more than ten organizations', () => {
  const slugs = Array.from(
    { length: 12 },
    (_, index) => `organization-${index}`,
  );
  const path = pathWithOrganizationSlugs('/shortlist/', slugs);
  const search = new URL(path, 'https://gsocorganizations.xyz').search;

  expect(
    normalizeOrganizationSlugs(
      readOrganizationSlugs(search) ?? [],
      new Set(slugs),
    ),
  ).toEqual(slugs);
});

it('distinguishes an empty shared shortlist from a personal shortlist', () => {
  expect(readOrganizationSlugs('?sort=name')).toBeNull();
  expect(pathWithOrganizationSlugs('/shortlist/', [])).toBe(
    '/shortlist/?orgs=',
  );
  expect(readOrganizationSlugs('?orgs=')).not.toBeNull();
});
