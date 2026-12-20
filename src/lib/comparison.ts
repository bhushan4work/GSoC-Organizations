import {
  normalizeOrganizationSlugs,
  pathWithOrganizationSlugs,
  readOrganizationSlugs,
} from './organization-slugs';

export const COMPARISON_PATH = '/compare/';
export const COMPARISON_LIMIT = 10;
export const COMPARISON_LIMIT_MESSAGE = `Compare up to ${COMPARISON_LIMIT} organizations. Remove one to add another.`;

export type ComparisonSelection = {
  slug: string;
  name: string;
};

export function parseComparisonSlugs(
  search: string,
  known: ReadonlySet<string>,
  aliases?: Readonly<Record<string, string>>,
): string[] {
  return normalizeOrganizationSlugs(
    readOrganizationSlugs(search) ?? [],
    known,
    aliases,
    COMPARISON_LIMIT,
  );
}

export function comparisonPath(slugs: Iterable<string>): string {
  const selected = normalizeOrganizationSlugs(
    slugs,
    undefined,
    {},
    COMPARISON_LIMIT,
  );
  return selected.length
    ? pathWithOrganizationSlugs(COMPARISON_PATH, selected)
    : COMPARISON_PATH;
}

export function toggleComparison<T extends ComparisonSelection>(
  selection: readonly T[],
  organization: T,
): readonly T[] {
  if (selection.some(({ slug }) => slug === organization.slug))
    return selection.filter(({ slug }) => slug !== organization.slug);
  if (selection.length >= COMPARISON_LIMIT) return selection;
  return [...selection, organization];
}
