import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadDirectory,
  summarizeOrganization,
  directoryFilterOptions,
} from '../../src/lib/directory-data';
import organizations from '../../src/data/organizations.json';
import routes from '../../src/data/published-routes.json';
import { onRequest } from '../../functions/_middleware.js';
import type { Organization } from '../../src/types';

afterEach(() => vi.unstubAllGlobals());

describe('on-demand directory data', () => {
  it('omits historical projects and source receipts while keeping filter totals correct', () => {
    const summaries = (organizations as Organization[]).map(
      summarizeOrganization,
    );
    expect(
      summaries.every(
        (org) => !('participations' in org) && !('provenance' in org),
      ),
    ).toBe(true);
    const options = directoryFilterOptions(summaries);
    for (const { value, count } of options.years)
      expect(count).toBe(
        organizations.filter((org) => org.years.includes(value)).length,
      );
    const merged = summaries.find(
      (org) => org.slug === '52-north-spatial-information-research-gmbh',
    )!;
    expect(merged.years).toEqual(
      Array.from({ length: 11 }, (_, i) => 2026 - i),
    );
    expect(merged.historicalNames).toContain('52° North GmbH');
    expect(routes.profileAliases['52-north-gmbh-cba9bedacd']).toBe(merged.slug);
    expect(routes.profileAliases['52-north-gmbh-6946708b4d']).toBe(merged.slug);
  });

  it('shares a successful request but allows failed requests to be retried', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('[]', { status: 503 }))
      .mockResolvedValueOnce(new Response('[]'));
    vi.stubGlobal('fetch', fetch);
    const url = '/data/test-retry.json';
    await expect(loadDirectory(url)).rejects.toThrow(
      'Directory request failed',
    );
    const request = loadDirectory(url);
    expect(loadDirectory(url)).toBe(request);
    await expect(request).resolves.toEqual([]);
    await expect(loadDirectory(url)).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('serves only the current version and rejects retired JSON before stale assets', async () => {
    const next = vi.fn(async () => new Response('current directory'));
    expect(
      (
        await onRequest({
          request: new Request(
            `https://gsocorganizations.xyz${routes.directoryDataUrl}`,
          ),
          next,
        })
      ).status,
    ).toBe(200);
    next.mockClear();
    const response = await onRequest({
      request: new Request(
        'https://gsocorganizations.xyz/data/organizations-retired.json',
      ),
      next,
    });
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(next).not.toHaveBeenCalled();
  });
});
