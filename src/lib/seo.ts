import type { Organization } from '../types';

export function yearRange(years: readonly number[]) {
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? String(first) : `${first}–${last}`;
}

export function organizationTitle(
  organization: Pick<Organization, 'name' | 'years'>,
) {
  const period = organization.years.length
    ? ` (${yearRange(organization.years)})`
    : '';
  return `${organization.name} GSoC Projects${period} | GSoC Organizations`;
}

export function organizationMetaDescription(
  organization: Pick<Organization, 'name' | 'years' | 'totalProjects'>,
) {
  const years = [...organization.years].sort((left, right) => left - right);
  const period =
    years.length === 1
      ? `in ${years[0]}`
      : `across ${years.length} program years (${years[0]}–${years.at(-1)})`;
  const records = organization.totalProjects === 1 ? 'record' : 'records';
  return `${organization.name}: ${organization.totalProjects.toLocaleString('en-US')} GSoC project ${records} ${period}. Explore technologies, topics and official links.`;
}

export function archiveModifiedDate(publishedAt: string) {
  // Source publication is a verifiable content update, not the build time.
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime()))
    throw new Error('Invalid archive publication date.');
  return date.toISOString().slice(0, 10);
}
