export type Project = {
  title: string;
  description: string;
  shortDescription: string;
  contributor?: string;
  codeUrl?: string;
  projectUrl?: string;
  inferredTechnologies: string[];
};

export type Participation = {
  year: number;
  organizationName?: string;
  projectCount: number;
  projects: Project[];
  archiveUrl?: string;
};

export type Repository = {
  label: string;
  url: string;
  host: string;
  verified: boolean;
  lastChecked?: string;
};

export type RepositoryEntry = {
  repositories: Repository[];
  organizationProfile?: string;
  source: 'manual' | 'derived' | 'search';
};

export type Organization = {
  slug: string;
  name: string;
  historicalNames?: string[];
  identityEvidence?: string[];
  logo: string;
  description: string;
  website: string;
  category: string;
  categories?: string[];
  sourceLogo?: string;
  sourceUrl?: string;
  ideasUrl: string;
  contributionGuide: string;
  contributionHint?: string;
  communityLinks: { label: string; url: string }[];
  technologies: string[];
  topics: string[];
  years: number[];
  latestYear: number;
  totalProjects: number;
  participationCount: number;
  participations: Participation[];
  repository: RepositoryEntry;
};

export type OrganizationSummary = Pick<
  Organization,
  | 'slug'
  | 'name'
  | 'historicalNames'
  | 'logo'
  | 'description'
  | 'category'
  | 'categories'
  | 'technologies'
  | 'topics'
  | 'years'
  | 'latestYear'
  | 'totalProjects'
  | 'participationCount'
  | 'repository'
>;

export type DirectoryFilterOptions = {
  latestYear: number;
  firstTimeCount: number;
  years: { value: number; count: number }[];
  categories: { value: string; count: number }[];
  technologies: { value: string; count: number }[];
  topics: { value: string; count: number }[];
};

export type ComparisonOrganization = OrganizationSummary &
  Pick<Organization, 'website'>;

export type SortKey = 'recent' | 'projects' | 'years' | 'name';

export type FilterState = {
  query: string;
  firstTime: boolean;
  years: number[];
  categories: string[];
  technologies: string[];
  topics: string[];
  sort: SortKey;
};
