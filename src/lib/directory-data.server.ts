import data from '../data/organizations.json';
import publishedRoutes from '../data/published-routes.json';
import type { ComparisonOrganization, Organization } from '../types';
import {
  directoryFilterOptions,
  summarizeOrganization,
} from './directory-data';
import { ORGANIZATIONS_PER_BATCH } from './directory-pagination';
import { sortOrganizations } from './filter';

const records = new Map((data as Organization[]).map((org) => [org.slug, org]));
const organizations = sortOrganizations(
  [...records.values()].map(summarizeOrganization),
  'recent',
);
const directoryRecords: ComparisonOrganization[] = organizations.map((org) => ({
  ...org,
  website: records.get(org.slug)!.website,
}));
export const directoryJson = JSON.stringify(directoryRecords);
export const directoryDataUrl = publishedRoutes.directoryDataUrl;
export const directoryDataFile = directoryDataUrl
  .split('/')
  .at(-1)!
  .replace(/\.json$/, '');
export const directoryOptions = directoryFilterOptions(organizations);
export const directoryTotal = organizations.length;
export const directoryAliases = publishedRoutes.profileAliases;
export const directoryPage = (page: number) =>
  organizations.slice(
    (page - 1) * ORGANIZATIONS_PER_BATCH,
    page * ORGANIZATIONS_PER_BATCH,
  );
