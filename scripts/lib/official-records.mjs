import { parseFragment } from 'parse5';
import { OFFICIAL_ORIGIN } from './official-client.mjs';

const clean = (value) =>
  typeof value === 'string'
    ? value.normalize('NFC').replace(/\s+/g, ' ').trim()
    : '';
export const identityName = (value) => clean(value).toLowerCase();
const compare = (left, right) => (left === right ? 0 : left < right ? -1 : 1);

export function htmlText(value) {
  const blockTags = new Set([
    'p',
    'div',
    'br',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'pre',
    'tr',
  ]);
  function visit(node) {
    if (['script', 'style', 'template'].includes(node.tagName)) return '';
    if (node.nodeName === '#text') return node.value;
    const text = (node.childNodes ?? []).map(visit).join('');
    return blockTags.has(node.tagName) ? ` ${text} ` : text;
  }
  return clean(visit(parseFragment(typeof value === 'string' ? value : '')));
}

function string(value, field) {
  if (typeof value !== 'string' || !value.trim())
    throw new Error(`Missing or invalid ${field}`);
  return value;
}

export function sourceUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? value
      : '';
  } catch {
    return '';
  }
}

export function sourceTags(values) {
  if (values == null) return [];
  if (
    !Array.isArray(values) ||
    values.some((value) => typeof value !== 'string')
  )
    throw new Error('Invalid source tag array');
  const tags = new Map();
  for (const value of values) {
    const label = clean(value);
    if (label && !tags.has(label.toLowerCase()))
      tags.set(label.toLowerCase(), label);
  }
  return [...tags.values()];
}

function provenance(source, index, pageUrl) {
  return {
    url: source.receipt.url,
    jsonPointer: `/${index}`,
    sha256: source.receipt.sha256,
    retrievedAt: source.receipt.retrievedAt,
    pageUrl,
  };
}

export function validateProgramIndex(data) {
  if (!Array.isArray(data) || !data.length)
    throw new Error('The official program index is not a nonempty array.');
  const years = new Set();
  return data
    .map((record) => {
      const year = Number(record.year);
      if (
        !Number.isInteger(year) ||
        year < 2005 ||
        year > 2100 ||
        record.slug !== String(year) ||
        years.has(year)
      )
        throw new Error('Invalid or duplicate program year in official index.');
      years.add(year);
      if (
        !Number.isInteger(record.organization_count) ||
        record.organization_count <= 0 ||
        !Number.isInteger(record.project_count) ||
        record.project_count < 0
      )
        throw new Error(`Invalid official program counts for ${year}`);
      return {
        year,
        reportedOrganizations: record.organization_count,
        reportedCompletedProjects: record.project_count,
      };
    })
    .sort((a, b) => a.year - b.year);
}

export function normalizeProgram(program, organizationSource, projectSource) {
  if (
    !Array.isArray(organizationSource.data) ||
    !organizationSource.data.length ||
    !Array.isArray(projectSource.data)
  )
    throw new Error(`Invalid or empty archive response for ${program.year}`);
  const ids = new Set();
  const names = new Set();
  const year = program.year;
  const organizations = organizationSource.data.map((row, index) => {
    if (row.program_slug !== String(year))
      throw new Error(`Organization is assigned to the wrong year: ${year}`);
    const id = string(row.slug, 'organization slug');
    const name = string(row.name, 'organization name');
    if (ids.has(id) || names.has(identityName(name)))
      throw new Error(`Duplicate organization in ${year}: ${name}`);
    ids.add(id);
    names.add(identityName(name));
    return {
      sourceId: id,
      name,
      website: sourceUrl(row.website_url),
      logo: sourceUrl(row.logo_url),
      description: htmlText(row.tagline) || htmlText(row.description_html),
      fullDescription: htmlText(row.description_html),
      technologies: sourceTags(row.tech_tags),
      topics: sourceTags(row.topic_tags),
      categories: sourceTags(row.categories),
      ideasUrl: sourceUrl(row.ideas_list_url),
      provenance: provenance(
        organizationSource,
        index,
        `${OFFICIAL_ORIGIN}/archive/${year}/organizations/${encodeURIComponent(id)}/`,
      ),
      projects: [],
    };
  });
  const byId = new Map(organizations.map((org) => [org.sourceId, org]));
  const projectIds = new Set();
  const orphanProjects = [];
  const nameDisagreements = [];
  const missing = {
    contributor: 0,
    codeUrl: 0,
    description: 0,
    technologyTags: 0,
    topicTags: 0,
    status: 0,
  };
  const statuses = {};
  for (const [index, row] of projectSource.data.entries()) {
    const id = string(row.id, 'project ID');
    if (projectIds.has(id))
      throw new Error(`Duplicate project ID in ${year}: ${id}`);
    projectIds.add(id);
    if (row.program_slug !== String(year))
      throw new Error(`Project is assigned to the wrong year: ${id}`);
    const organization = byId.get(row.organization_slug);
    const codeUrl = sourceUrl(row.project_code_url);
    if (row.project_code_url && !codeUrl)
      throw new Error(`Invalid code submission URL in ${year}: ${id}`);
    const project = {
      sourceId: id,
      title: string(row.title, 'project title'),
      contributor:
        typeof row.contributor_display_name === 'string'
          ? row.contributor_display_name
          : '',
      description: htmlText(row.abstract_html),
      shortDescription: htmlText(row.abstract_short),
      codeUrl,
      status: typeof row.status === 'string' ? row.status : null,
      technologies: sourceTags(row.tech_tags),
      topics: sourceTags(row.topic_tags),
      provenance: provenance(
        projectSource,
        index,
        `${OFFICIAL_ORIGIN}/archive/${year}/projects/${encodeURIComponent(id)}/`,
      ),
    };
    const status = project.status ?? 'not-reported';
    statuses[status] = (statuses[status] ?? 0) + 1;
    for (const [key, present] of Object.entries({
      contributor: project.contributor,
      codeUrl,
      description: project.description,
      technologyTags: project.technologies.length,
      topicTags: project.topics.length,
      status: project.status,
    }))
      if (!present) missing[key] += 1;
    if (!organization) {
      orphanProjects.push({
        sourceId: id,
        organizationSourceId: row.organization_slug,
      });
      continue;
    }
    if (identityName(row.organization_name) !== identityName(organization.name))
      nameDisagreements.push({
        projectSourceId: id,
        projectOrganizationName: row.organization_name,
        listedOrganizationName: organization.name,
      });
    organization.projects.push(project);
  }
  for (const organization of organizations)
    organization.projects.sort((a, b) => compare(a.sourceId, b.sourceId));
  return {
    year,
    organizations,
    quality: {
      year,
      reportedOrganizations: program.reportedOrganizations,
      publicOrganizations: organizations.length,
      reportedCompletedProjects: program.reportedCompletedProjects,
      publicProjectRecords: projectSource.data.length,
      organizationCountDifference:
        organizations.length - program.reportedOrganizations,
      projectCountDifference:
        projectSource.data.length - program.reportedCompletedProjects,
      orphanProjects,
      nameDisagreements,
      statuses,
      missingProjectFields: missing,
      missingOrganizationFields: Object.fromEntries(
        [
          'website',
          'logo',
          'description',
          'technologies',
          'topics',
          'categories',
        ].map((key) => [
          key,
          organizations.filter((org) => !org[key]?.length).length,
        ]),
      ),
      zeroProjectOrganizations: organizations
        .filter((org) => !org.projects.length)
        .map((org) => ({ sourceId: org.sourceId, name: org.name })),
    },
  };
}

function websiteIdentity(value) {
  if (!value) return '';
  const url = new URL(value);
  return (
    url.hostname.toLowerCase().replace(/^www\./, '') +
    (url.pathname.replace(/\/+$/, '') || '/')
  );
}

export function assembleCandidate(programs, curated = {}) {
  const groups = new Map();
  for (const program of [...programs].sort((a, b) => b.year - a.year)) {
    for (const source of program.organizations) {
      const key = identityName(source.name);
      const group = groups.get(key) ?? {
        identityKey: key,
        name: source.name,
        website: source.website,
        logo: source.logo,
        description: source.description,
        technologies: source.technologies,
        topics: source.topics,
        categories: source.categories,
        ideasUrl: source.ideasUrl,
        participations: [],
      };
      group.participations.push({ year: program.year, ...source });
      groups.set(key, group);
    }
  }
  const curatedNames = new Map();
  for (const [name, entry] of Object.entries(curated)) {
    const key = identityName(name);
    if (curatedNames.has(key))
      throw new Error(`Ambiguous curated repository name: ${name}`);
    curatedNames.set(key, { name, entry });
  }
  const matched = [];
  const organizations = [...groups.values()].sort((a, b) =>
    compare(a.identityKey, b.identityKey),
  );
  const websites = new Map();
  for (const org of organizations) {
    const record = curatedNames.get(org.identityKey);
    org.repository = record?.entry ?? { repositories: [], source: 'search' };
    if (record) matched.push(record.name);
    org.latestYear = org.participations[0].year;
    org.years = org.participations.map((participation) => participation.year);
    org.totalProjects = org.participations.reduce(
      (sum, participation) => sum + participation.projects.length,
      0,
    );
    const website = websiteIdentity(org.website);
    if (website)
      websites.set(website, [...(websites.get(website) ?? []), org.name]);
  }
  return {
    organizations,
    identityReview: {
      policy:
        'Only exact organization names after Unicode, whitespace, and case normalization are grouped. No rename aliases or website-based automatic merges.',
      possibleRenamesOrSharedWebsites: [...websites.entries()]
        .filter(([, names]) => names.length > 1)
        .map(([website, names]) => ({ website, names })),
      manuallyCuratedRepositoryMatches: matched.sort(),
      unmatchedCuratedRepositoryNames: [...curatedNames.values()]
        .map(({ name }) => name)
        .filter((name) => !matched.includes(name))
        .sort(),
    },
  };
}
