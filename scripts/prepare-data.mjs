import fs from 'node:fs';
import { hash, buildRuntime } from './lib/runtime-data.mjs';
import {
  buildPublishedTaxonomyHubs,
  hubSlug,
  taxonomyPagePath,
} from '../src/lib/hubs.ts';
import { canonicalTechnologyLabel } from '../src/lib/taxonomy-labels.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
if (
  fs.existsSync('data/raw') &&
  fs.readdirSync('data/raw').some((file) => file.endsWith('.json'))
)
  throw new Error('Withdrawn snapshots cannot be used.');
const manualRepositories = {
  'Microkernel devroom': {
    repositories: [
      {
        label: 'GNU Hurd (Savannah Git)',
        url: 'https://git.savannah.gnu.org/git/hurd/hurd.git',
        host: 'Self-hosted Git',
        verified: true,
        lastChecked: '2026-12-13',
      },
      {
        label: 'MINIX 3 (Official Git)',
        url: 'http://git.minix3.org',
        host: 'Self-hosted Git',
        verified: true,
        lastChecked: '2026-12-13',
      },
      {
        label: 'Redox OS (Official GitLab group)',
        url: 'https://gitlab.redox-os.org/redox-os',
        host: 'GitLab',
        verified: true,
        lastChecked: '2026-12-13',
      },
    ],
    organizationProfile: 'http://gsoc.microkernel.info/',
    source: 'manual',
  },
};
const publication = read('data/official/publication.json');
if (publication.schemaVersion !== 1 || publication.file !== 'archive.ndjson')
  throw new Error('Unsupported publication manifest.');
const archive = fs.readFileSync('data/official/archive.ndjson');
if (
  hash(archive) !== publication.sha256 ||
  archive.length !== publication.bytes
)
  throw new Error('Published source archive checksum mismatch.');
const groups = archive.toString().trim().split('\n').map(JSON.parse);
if (groups.length !== publication.organizationNameGroups)
  throw new Error('Published organization count mismatch.');
const curated = {
  ...read('data/curated-repositories.json'),
  ...manualRepositories,
};
const organizations = buildRuntime(
  groups,
  curated,
  read('data/logo-assets.json'),
  read('data/project-corrections.json'),
  read('data/organization-identities.json'),
  read('data/contribution-guides.json'),
);
if (
  organizations.reduce((sum, org) => sum + org.totalProjects, 0) !==
  publication.projectRecords
)
  throw new Error('Published project count mismatch.');
const currentProfiles = new Map(
  organizations.map((organization) => [
    `/org/${organization.slug}/`,
    organization,
  ]),
);
const redirectSources = new Set();
for (const redirect of read('data/profile-redirects.json')) {
  const target = currentProfiles.get(redirect.to);
  if (
    !/^\/org\/[a-z0-9-]+\/$/.test(redirect.from) ||
    currentProfiles.has(redirect.from) ||
    redirectSources.has(redirect.from) ||
    !target ||
    target.name !== redirect.organizationName ||
    !target.participations.some(
      (participation) => participation.archiveUrl === redirect.evidenceUrl,
    ) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(redirect.lastChecked)
  )
    throw new Error(`Invalid profile redirect: ${redirect.from}`);
  redirectSources.add(redirect.from);
}
const taxonomyPages = new Set(
  buildPublishedTaxonomyHubs(organizations).map((hub) => hub.path),
);
const taxonomyRedirects = Object.fromEntries(
  Object.entries(read('data/taxonomy-page-redirects.json'))
    .filter(([from]) => !taxonomyPages.has(from))
    .map(([from, target]) => {
      const kind = from.split('/')[1];
      const labels = new URL(
        target,
        'https://gsocorganizations.xyz',
      ).searchParams.getAll(kind);
      const destinations = new Set(
        labels.map((label) =>
          taxonomyPagePath(
            kind,
            hubSlug(
              kind === 'category' ? label : canonicalTechnologyLabel(label),
            ),
          ),
        ),
      );
      const [destination] = destinations;
      return [
        from,
        destinations.size === 1 && taxonomyPages.has(destination)
          ? destination
          : target,
      ];
    }),
);
fs.mkdirSync('src/data', { recursive: true });
fs.mkdirSync('api', { recursive: true });
fs.writeFileSync(
  'src/data/organizations.json',
  JSON.stringify(organizations) + '\n',
);
// Edge routing must recognize this publication before consulting cached assets.
fs.writeFileSync(
  'src/data/published-routes.json',
  JSON.stringify({
    // Version the projection schema and every input to invalidate cached lists.
    directoryDataUrl: `/data/organizations-${hash('directory-v2\n' + JSON.stringify(organizations)).slice(0, 16)}.json`,
    profileAliases: Object.fromEntries(
      read('data/profile-redirects.json').map(({ from, to }) => [
        from.slice(5, -1),
        to.slice(5, -1),
      ]),
    ),
    profiles: organizations.map((organization) => `/org/${organization.slug}/`),
    taxonomyPages: [...taxonomyPages],
    taxonomyRedirects,
    logos: organizations
      .map((organization) => organization.logo)
      .filter(Boolean),
  }) + '\n',
);
fs.writeFileSync(
  'api/repository-links.json',
  JSON.stringify(curated, null, 2) + '\n',
);
console.log(
  `Prepared ${organizations.length} profiles from ${publication.organizationNameGroups} source name groups and ${publication.projectRecords} official project records.`,
);
