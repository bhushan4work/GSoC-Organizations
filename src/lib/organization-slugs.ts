export function isOrganizationSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function normalizeOrganizationSlugs(
  slugs: Iterable<string>,
  known?: ReadonlySet<string>,
  aliases: Readonly<Record<string, string>> = {},
  limit = Infinity,
): string[] {
  const selection = new Set<string>();
  for (const value of slugs) {
    const slug = value.trim();
    if (!isOrganizationSlug(slug)) continue;
    const canonical = Object.hasOwn(aliases, slug) ? aliases[slug] : slug;
    if (known && !known.has(canonical)) continue;
    selection.add(canonical);
    if (selection.size >= limit) break;
  }
  return [...selection];
}

export function readOrganizationSlugs(search: string): string[] | null {
  const selections = new URLSearchParams(search).getAll('orgs');
  return selections.length
    ? selections.flatMap((value) => value.split(','))
    : null;
}

export function pathWithOrganizationSlugs(
  path: string,
  slugs: readonly string[],
): string {
  return `${path}?orgs=${slugs.join(',')}`;
}
