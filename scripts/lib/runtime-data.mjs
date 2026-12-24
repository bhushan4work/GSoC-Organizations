import { createHash } from 'node:crypto';
import { identityName, sourceUrl } from './official-records.mjs';
import { applyIdentityReviews } from './identity-reviews.mjs';
import { applyContributionGuides } from './contribution-guides.mjs';
import { canonicalTechnologyLabels } from '../../src/lib/taxonomy-labels.mjs';

export const hash = (value) => createHash('sha256').update(value).digest('hex');
const baseSlug = (name) =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'organization';

export function runtimeSlugs(groups) {
  const counts = new Map();
  for (const group of groups) {
    const slug = baseSlug(group.name);
    counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  return new Map(
    groups.map((group) => {
      const base = baseSlug(group.name);
      return [
        group.identityKey,
        counts.get(base) > 1
          ? `${base}-${hash(group.identityKey).slice(0, 10)}`
          : base,
      ];
    }),
  );
}

function displayFacetLabels(field, label) {
  return field === 'technologies' || field === 'topics'
    ? canonicalTechnologyLabels(label)
    : [label];
}

function facetLabels(groups, field) {
  const labels = new Map();
  for (const group of groups)
    for (const label of group[field].flatMap((rawLabel) =>
      displayFacetLabels(field, rawLabel),
    )) {
      const key = identityName(label);
      const variants = labels.get(key) ?? new Map();
      variants.set(label, (variants.get(label) ?? 0) + 1);
      labels.set(key, variants);
    }
  return new Map(
    [...labels].map(([key, variants]) => [
      key,
      [...variants].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      )[0][0],
    ]),
  );
}

export function buildRuntime(
  groups,
  curated,
  logos,
  corrections = {},
  identityReviews = [],
  contributionGuides = {},
) {
  const slugs = runtimeSlugs(groups);
  const known = new Set(
    groups.flatMap((g) =>
      g.participations.flatMap((p) =>
        p.projects.map((project) => `${p.year}/${project.sourceId}`),
      ),
    ),
  );
  for (const [id, correction] of Object.entries(corrections)) {
    if (
      !known.has(id) ||
      !correction ||
      Object.keys(correction).some(
        (key) => !['codeUrl', 'evidenceUrl', 'lastChecked'].includes(key),
      ) ||
      !sourceUrl(correction.codeUrl) ||
      !sourceUrl(correction.evidenceUrl) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(correction.lastChecked ?? '')
    )
      throw new Error(`Invalid project correction: ${id}`);
  }
  const repositories = new Map(
    Object.entries(curated).map(([name, entry]) => [identityName(name), entry]),
  );
  const facets = Object.fromEntries(
    ['technologies', 'topics', 'categories'].map((key) => [
      key,
      facetLabels(groups, key),
    ]),
  );
  const organizations = groups.map((group) => {
    const slug = slugs.get(group.identityKey);
    const participations = group.participations.map((p) => ({
      year: p.year,
      projectCount: p.projects.length,
      archiveUrl: p.provenance.pageUrl,
      organizationName: p.name ?? group.name,
      projects: p.projects.map((project) => ({
        title: project.title,
        contributor: project.contributor,
        description: project.description,
        shortDescription: project.shortDescription,
        projectUrl: project.provenance.pageUrl,
        codeUrl:
          corrections[`${p.year}/${project.sourceId}`]?.codeUrl ??
          project.codeUrl,
        inferredTechnologies: [],
      })),
    }));
    const tags = (field) => [
      ...new Set(
        group[field]
          .flatMap((label) => displayFacetLabels(field, label))
          .map((label) => facets[field].get(identityName(label))),
      ),
    ];
    const categories = tags('categories');
    return {
      slug,
      name: group.name,
      sourceLogo: group.logo,
      sourceUrl: group.participations[0].provenance.pageUrl,
      description: group.description,
      website: group.website,
      categories,
      category: categories[0] ?? 'Uncategorized',
      ideasUrl: group.ideasUrl,
      contributionGuide: '',
      communityLinks: [],
      technologies: tags('technologies'),
      topics: tags('topics'),
      years: participations.map((p) => p.year),
      latestYear: participations[0].year,
      totalProjects: participations.reduce((sum, p) => sum + p.projectCount, 0),
      participationCount: participations.length,
      participations,
      repository: repositories.get(group.identityKey) ?? {
        repositories: [],
        source: 'search',
      },
    };
  });
  return applyContributionGuides(
    applyIdentityReviews(organizations, identityReviews).map((organization) => {
      const logo = logos[organization.slug];
      return {
        ...organization,
        logo: logo?.source === organization.sourceLogo ? logo.path : '',
      };
    }),
    contributionGuides,
  );
}
