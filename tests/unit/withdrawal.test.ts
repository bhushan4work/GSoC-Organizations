import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  DIRECTORY_AVAILABLE,
  isDirectoryPath,
} from '../../src/lib/site-status.js';
import { onRequest } from '../../functions/_middleware.js';
import { hash } from '../../scripts/lib/runtime-data.mjs';

describe('independent archive publication', () => {
  it('uses the checksummed published primary-source archive without withdrawn inputs', () => {
    expect(DIRECTORY_AVAILABLE).toBe(true);
    const publication = JSON.parse(
      readFileSync('data/official/publication.json', 'utf8'),
    );
    const archive = readFileSync('data/official/archive.ndjson');
    expect(hash(archive)).toBe(publication.sha256);
    const groups = archive.toString().trim().split('\n').map(JSON.parse);
    expect(groups).toHaveLength(publication.organizationNameGroups);
    expect(groups.reduce((sum, g) => sum + g.totalProjects, 0)).toBe(
      publication.projectRecords,
    );
    for (const g of groups)
      for (const p of g.participations) {
        expect(p.provenance.url).toMatch(
          /^https:\/\/summerofcode\.withgoogle\.com\/api\/archive\/programs\/\d{4}\/organizations\/$/,
        );
        for (const project of p.projects)
          expect(project.provenance.url).toMatch(
            /^https:\/\/summerofcode\.withgoogle\.com\/api\/archive\/programs\/\d{4}\/projects\/$/,
          );
      }
    expect(
      readdirSync('data/raw').filter((file) => file.endsWith('.json')),
    ).toEqual([]);
    expect(existsSync('scripts/tag-normalization.mjs')).toBe(false);
    expect(existsSync('scripts/refresh-project-code-urls.mjs')).toBe(false);
  });
  it('recognizes the stable directory API for the archive withdrawal guard', () => {
    expect(isDirectoryPath('/api/organizations.json')).toBe(true);
    expect(isDirectoryPath('/api/contact')).toBe(false);
  });
  it.each([
    '/',
    '/org/numfocus/',
    '/year/2026/',
    '/project/',
    '/api/organizations.json',
  ])('passes %s to current deployment assets', async (path) => {
    const original = new Response('current deployment', { status: 200 });
    const next = vi.fn(async () => original);
    const response = await onRequest({
      request: new Request('https://gsocorganizations.xyz' + path),
      next,
    });
    expect(response).toBe(original);
    expect(next).toHaveBeenCalledOnce();
  });
  it('preserves real 404 responses for absent profiles and withdrawn image URLs', async () => {
    const next = vi.fn(async () => new Response('stale body', { status: 200 }));
    const response = await onRequest({
      request: new Request('https://gsocorganizations.xyz/org/removed/'),
      next,
    });
    expect(response.status).toBe(404);
    expect(next).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain('stale body');
  });
  it.each(['www.gsocorganizations.xyz', 'gsoc-organizations-ael.pages.dev'])(
    'redirects %s to the canonical domain',
    async (host) => {
      const next = vi.fn();
      const response = await onRequest({
        request: new Request(`https://${host}/org/example/?q=x`),
        next,
      });
      expect(response.status).toBe(301);
      expect(response.headers.get('Location')).toBe(
        'https://gsocorganizations.xyz/org/example/?q=x',
      );
      expect(next).not.toHaveBeenCalled();
    },
  );
});
