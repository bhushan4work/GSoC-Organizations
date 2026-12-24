import { describe, expect, it } from 'vitest';
import {
  COMPARISON_LIMIT,
  parseComparisonSlugs,
} from '../../src/lib/comparison';
import {
  ORGANIZATION_API_URL,
  organizationPrompt,
  organizationPromptOptions,
} from '../../src/lib/organization-prompts';
import { readOrganizationSlugs } from '../../src/lib/organization-slugs';

describe('organization discovery prompts', () => {
  it('asks beginners about interests and learning goals and intermediates about their skills', () => {
    const beginner = organizationPrompt('beginner');
    const intermediate = organizationPrompt('intermediate');
    expect(beginner).toContain('absolute beginner');
    expect(beginner).toContain('My learning goals: [');
    expect(beginner).not.toContain('Languages, frameworks and tools I know:');
    expect(intermediate).toContain('Languages, frameworks and tools I know: [');
    expect(intermediate).toContain('current skills');
  });

  it.each(organizationPromptOptions)(
    'gives $label efficient data instructions and working link formats',
    ({ value }) => {
      const prompt = organizationPrompt(value);
      expect(prompt).toContain(ORGANIZATION_API_URL);
      expect(prompt).toContain('fetch the JSON once and filter it in code');
      expect(prompt).toContain('download and attach the JSON file');
      expect(prompt).toContain(`2–${COMPARISON_LIMIT} distinct valid slugs`);

      const slugs = ['numfocus', 'python-software-foundation'];
      const links = [
        ...prompt.matchAll(
          /https:\/\/gsocorganizations\.xyz\/(?:shortlist|compare)\/\?orgs=slug-one,slug-two/g,
        ),
      ].map(
        ([url]) => new URL(url.replace('slug-one,slug-two', slugs.join(','))),
      );
      expect(links).toHaveLength(2);
      const compare = links.find((url) => url.pathname === '/compare/')!;
      const shortlist = links.find((url) => url.pathname === '/shortlist/')!;
      expect(parseComparisonSlugs(compare.search, new Set(slugs))).toEqual(
        slugs,
      );
      expect(readOrganizationSlugs(shortlist.search)).toEqual(slugs);
    },
  );
});
