import type {
  ComparisonOrganization,
  DirectoryFilterOptions,
  Organization,
  OrganizationSummary,
} from '../types';

export function summarizeOrganization(org: Organization): OrganizationSummary {
  return {
    slug: org.slug,
    name: org.name,
    ...(org.historicalNames ? { historicalNames: org.historicalNames } : {}),
    logo: org.logo,
    description: org.description,
    category: org.category,
    categories: org.categories,
    technologies: org.technologies,
    topics: org.topics,
    years: org.years,
    latestYear: org.latestYear,
    totalProjects: org.totalProjects,
    participationCount: org.participationCount,
    repository: org.repository,
  };
}

export function directoryFilterOptions(
  organizations: OrganizationSummary[],
): DirectoryFilterOptions {
  const counts = (values: string[][]) => {
    const result = new Map<string, number>();
    for (const items of values)
      for (const value of items)
        result.set(value, (result.get(value) ?? 0) + 1);
    return [...result].map(([value, count]) => ({ value, count }));
  };
  const yearCounts = new Map<number, number>();
  for (const org of organizations)
    for (const year of org.years)
      yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1);
  const latestYear = Math.max(...yearCounts.keys());
  return {
    latestYear,
    firstTimeCount: organizations.filter(
      (org) => org.participationCount === 1 && org.latestYear === latestYear,
    ).length,
    years: [...yearCounts]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.value - a.value),
    categories: counts(
      organizations.map((org) =>
        org.categories?.length ? org.categories : [org.category],
      ),
    ),
    technologies: counts(organizations.map((org) => org.technologies)),
    topics: counts(organizations.map((org) => org.topics)),
  };
}

const requests = new Map<string, Promise<ComparisonOrganization[]>>();

export function loadDirectory(url: string): Promise<ComparisonOrganization[]> {
  let request = requests.get(url);
  if (!request) {
    request = fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error('Directory request failed');
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('Invalid directory response');
        return data as ComparisonOrganization[];
      })
      .catch((error) => {
        requests.delete(url);
        throw error;
      });
    requests.set(url, request);
  }
  return request;
}
