import { describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/_middleware.js';
import routes from '../../src/data/published-routes.json';
import organizations from '../../src/data/organizations.json';
import redirects from '../../data/profile-redirects.json';
import publication from '../../data/official/publication.json';
import { GET } from '../../src/pages/sitemap.xml';
import {
  archiveModifiedDate,
  organizationMetaDescription,
} from '../../src/lib/seo';

describe('published URL continuity', () => {
  it('maps former profile addresses directly to evidenced current records', async () => {
    const targets = new Map(
      organizations.map((org) => [`/org/${org.slug}/`, org]),
    );
    const sources = new Set(redirects.map((redirect) => redirect.from));
    expect(sources.size).toBe(redirects.length);
    for (const redirect of redirects) {
      const target = targets.get(redirect.to);
      expect(target?.name).toBe(redirect.organizationName);
      expect(
        target?.participations.some(
          (p) => p.archiveUrl === redirect.evidenceUrl,
        ),
      ).toBe(true);
      expect(sources.has(redirect.to)).toBe(false);
      const next = vi.fn();
      const response = await onRequest({
        request: new Request(
          `https://gsocorganizations.xyz${redirect.from}?year=2021`,
        ),
        next,
      });
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(
        `https://gsocorganizations.xyz${redirect.to}?year=2021`,
      );
      expect(next).not.toHaveBeenCalled();
    }
  });

  it.each([
    [
      'osgeo-open-source-geospatial-foundation-cf32d44349',
      'open-source-geospatial-foundation',
    ],
    ['metabrainz-foundation-inc-89025f997f', 'metabrainz'],
    ['joomla-7ec7137644', 'joomla-cms'],
    ['apertus-association-7aa098b7b0', 'apertus'],
    [
      'stony-brook-university-biomedical-informatics-5d4f3a45c1',
      'stony-brook-biomedical-informatics',
    ],
  ])('publishes a readable replacement for %s', (former, current) => {
    expect(routes.profiles).toContain(`/org/${current}/`);
    expect(routes.profiles).not.toContain(`/org/${former}/`);
    expect(routes.profileAliases[former]).toBe(current);
  });

  it('combines hostname and former-profile redirects without a chain', async () => {
    const next = vi.fn();
    const response = await onRequest({
      request: new Request(
        'https://www.gsocorganizations.xyz/org/osgeo-open-source-geospatial-foundation?year=2025',
      ),
      next,
    });
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe(
      'https://gsocorganizations.xyz/org/open-source-geospatial-foundation/?year=2025',
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('preserves the local preview origin when redirecting a former path', async () => {
    const response = await onRequest({
      request: new Request('http://127.0.0.1:4332/org/joomla/'),
      next: vi.fn(),
    });
    expect(response.headers.get('location')).toBe(
      'http://127.0.0.1:4332/org/joomla-cms/',
    );
  });

  it.each(['/about', '/about/', '/about/index.html'])(
    'redirects the former data page %s to the About page section',
    async (path) => {
      const next = vi.fn();
      const response = await onRequest({
        request: new Request(
          `https://www.gsocorganizations.xyz${path}?ref=test`,
        ),
        next,
      });
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(
        'https://gsocorganizations.xyz/project/?ref=test#data-sourcing',
      );
      expect(next).not.toHaveBeenCalled();
    },
  );

  it.each([
    '/org/semi-technologies/',
    '/org/missing/index.html',
    '/organization-logos/retired.png',
  ])(
    'rejects retired route %s before stale assets can be consulted',
    async (path) => {
      const next = vi.fn(async () => new Response('withdrawn cached body'));
      const response = await onRequest({
        request: new Request(`https://gsocorganizations.xyz${path}`),
        next,
      });
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(next).not.toHaveBeenCalled();
    },
  );

  it('passes current profiles and logos to the deployment assets', async () => {
    for (const path of [routes.profiles[0], routes.logos[0]]) {
      const asset = new Response('current deployment');
      const next = vi.fn(async () => asset);
      expect(
        await onRequest({
          request: new Request(`https://gsocorganizations.xyz${path}`),
          next,
        }),
      ).toBe(asset);
      expect(next).toHaveBeenCalledOnce();
    }
  });
});

describe('search metadata and sitemap', () => {
  it('distinguishes separate annual records with the same source description', () => {
    const first = { name: 'Example', totalProjects: 0, years: [2020] };
    const second = { name: 'Example', totalProjects: 0, years: [2021] };
    expect(organizationMetaDescription(first)).toContain(
      '0 GSoC project records in 2020',
    );
    expect(organizationMetaDescription(second)).not.toBe(
      organizationMetaDescription(first),
    );
    expect(
      organizationMetaDescription({ ...first, totalProjects: 1 }),
    ).toContain('1 GSoC project record in 2020');
  });

  it('gives each current organization record a distinct description', () => {
    expect(new Set(organizations.map(organizationMetaDescription)).size).toBe(
      organizations.length,
    );
  });

  it('uses the source publication date rather than the current clock', () => {
    expect(archiveModifiedDate('2026-12-03T18:55:54.879Z')).toBe('2026-12-03');
    expect(() => archiveModifiedDate('invalid')).toThrow(
      'Invalid archive publication date',
    );
  });

  it('lists current canonical URLs and truthful dates while omitting retired and noindex routes', async () => {
    const response = await GET({
      site: new URL('https://gsocorganizations.xyz'),
    } as Parameters<typeof GET>[0]);
    const xml = await response.text();
    const entries = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)];
    expect(entries.length).toBeGreaterThan(organizations.length);
    const urls = entries.map((entry) => entry[1]);
    expect(new Set(urls).size).toBe(urls.length);
    for (const redirect of redirects)
      expect(urls).not.toContain(
        `https://gsocorganizations.xyz${redirect.from}`,
      );
    for (const path of [
      '/technology/python/',
      '/topic/machine-learning/',
      '/category/science-and-medicine/',
    ])
      expect(urls).toContain(`https://gsocorganizations.xyz${path}`);
    expect(urls).not.toContain(
      'https://gsocorganizations.xyz/technology/golang/',
    );
    expect(urls).not.toContain('https://gsocorganizations.xyz/shortlist/');
    expect(urls).not.toContain('https://gsocorganizations.xyz/privacy/');
    expect(urls).not.toContain('https://gsocorganizations.xyz/about/');
    expect(urls).toContain('https://gsocorganizations.xyz/project/');
    expect(urls).toContain('https://gsocorganizations.xyz/api/');
    expect(urls).not.toContain(
      'https://gsocorganizations.xyz/api/organizations.json',
    );
    expect(urls).not.toContain(
      'https://gsocorganizations.xyz/api/openapi.json',
    );
    const year = entries.find(
      (entry) => entry[1] === 'https://gsocorganizations.xyz/year/2026/',
    );
    expect(year?.[2]).toBe(
      `<lastmod>${archiveModifiedDate(publication.publishedAt)}</lastmod>`,
    );
    const profile = entries.find(
      (entry) => entry[1] === 'https://gsocorganizations.xyz/org/numfocus/',
    );
    expect(profile?.[2]).toBe('');
  });
});
