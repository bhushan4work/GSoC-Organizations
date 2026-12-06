import type { APIRoute } from 'astro';
import data from '../data/organizations.json';
import publication from '../../data/official/publication.json';
import {
  buildYearHubs,
  buildTaxonomyHubs,
  buildFirstTimeHub,
} from '../lib/hubs';
import { ORGANIZATIONS_PER_BATCH } from '../lib/directory-pagination';
import type { Organization } from '../types';
import { archiveModifiedDate } from '../lib/seo';
export const prerender = true;
export const GET: APIRoute = ({ site }) => {
  const organizations = data as Organization[];
  const modifiedDate = archiveModifiedDate(publication.publishedAt);
  const paths = [
    '/',
    '/about/',
    '/years/',
    '/technologies/',
    '/topics/',
    '/categories/',
    ...organizations.map((org) => `/org/${org.slug}/`),
    ...buildYearHubs(organizations).map((hub) => `/year/${hub.year}/`),
    ...(['technology', 'topic', 'category'] as const).flatMap((kind) =>
      buildTaxonomyHubs(organizations, kind).map(
        (hub) => `/${kind}/${hub.slug}/`,
      ),
    ),
    `/new-in-${buildFirstTimeHub(organizations).year}/`,
    ...Array.from(
      {
        length: Math.max(
          0,
          Math.ceil(organizations.length / ORGANIZATIONS_PER_BATCH) - 1,
        ),
      },
      (_, index) => `/organizations/page/${index + 2}/`,
    ),
  ];
  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const entries = [...new Set(paths)].map((path) => {
    // Profile links have separate manual curation dates that the archive
    // publication cannot describe. Do not invent lastmod values for them.
    const lastmod =
      path === '/about/' || path.startsWith('/org/')
        ? ''
        : `<lastmod>${modifiedDate}</lastmod>`;
    return `<url><loc>${escape(new URL(path, site ?? 'https://gsocorganizations.xyz').href)}</loc>${lastmod}</url>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
