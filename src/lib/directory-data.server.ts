import data from '../data/organizations.json';
import publishedRoutes from '../data/published-routes.json';
import type { Organization } from '../types';
import {
  directoryFilterOptions,
  summarizeOrganization,
} from './directory-data';
import { ORGANIZATIONS_PER_BATCH } from './directory-pagination';
import { sortOrganizations } from './filter';

const organizations = sortOrganizations(
  (data as Organization[]).map(summarizeOrganization),
  'recent',
);
export const directoryJson = JSON.stringify(organizations);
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
