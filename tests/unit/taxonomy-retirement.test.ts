import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import legacyRedirects from '../../data/taxonomy-page-redirects.json';
import publishedRoutes from '../../src/data/published-routes.json';
import { onRequest } from '../../functions/_middleware.js';
import { buildTaxonomyHubs } from '../../src/lib/hubs';
import { filterOrganizations } from '../../src/lib/filter';
import { parseFilterState } from '../../src/lib/url-state';
import type { Organization } from '../../src/types';

const organizations: Organization[] = JSON.parse(
  readFileSync('src/data/organizations.json', 'utf8'),
);

describe('retired taxonomy URLs', () => {
  it('routes every legacy URL to its published page or equivalent filter', async () => {
    const hubs = new Map(
      (['technology', 'topic', 'category'] as const).flatMap((kind) =>
        buildTaxonomyHubs(organizations, kind).map(
          (hub) => [`/${kind}/${hub.slug}/`, hub] as const,
        ),
      ),
    );
    const staticPaths = new Set(publishedRoutes.taxonomyPages);
    expect(staticPaths).toContain('/technology/python/');
    for (const [path, target] of Object.entries(legacyRedirects)) {
      const next = vi.fn(async () => new Response('current taxonomy HTML'));
      const response = await onRequest({
        request: new Request(`https://gsocorganizations.xyz${path}`),
        next,
      });
      if (staticPaths.has(path)) {
        expect(response.status).toBe(200);
        expect(next).toHaveBeenCalledOnce();
        continue;
      }
      expect(response.status).toBe(301);
      expect(next).not.toHaveBeenCalled();
      const url = new URL(response.headers.get('Location')!);
      expect(url.origin).toBe('https://gsocorganizations.xyz');
      if (url.pathname !== '/') {
        expect(staticPaths).toContain(url.pathname);
        const matched = filterOrganizations(
          organizations,
          parseFilterState(new URL(target, url.origin).search),
        );
        expect(matched.map((org) => org.slug).sort()).toEqual(
          hubs
            .get(url.pathname)
            ?.organizations.map((org) => org.slug)
            .sort(),
        );
        continue;
      }
      expect(url.pathname + url.search).toBe(target);
      // Archive labels may change in later publications; retain old redirects.
      const hub = hubs.get(path);
      if (hub) {
        const results = filterOrganizations(
          organizations,
          parseFilterState(url.search),
        );
        expect(results.map((org) => org.slug).sort()).toEqual(
          hub.organizations.map((org) => org.slug).sort(),
        );
      }
    }
  });

  it('combines canonical-host and taxonomy redirects without trusting incoming filter parameters', async () => {
    const response = await onRequest({
      request: new Request(
        'https://gsoc-organizations-ael.pages.dev/technology/golang?technology=JavaScript',
      ),
      next: vi.fn(),
    });
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(
      'https://gsocorganizations.xyz/technology/go/',
    );
  });

  it('does not serve cached HTML for an unknown retired taxonomy URL', async () => {
    const next = vi.fn(async () => new Response('stale taxonomy HTML'));
    const response = await onRequest({
      request: new Request(
        'https://gsocorganizations.xyz/technology/no-such-label/',
      ),
      next,
    });
    expect(response.status).toBe(404);
    expect(next).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain('stale taxonomy HTML');
  });
});
