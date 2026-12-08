import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { sortOrganizations } from '../../src/lib/filter';
import type { OrganizationSummary } from '../../src/types';

const organizations: OrganizationSummary[] = JSON.parse(
  readFileSync('src/data/organizations.json', 'utf8'),
);
const routes = JSON.parse(
  readFileSync('src/data/published-routes.json', 'utf8'),
);

test('exposes the current year before filters without JavaScript and sends only 48 records', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    const response = await page.goto('/');
    const html = await response!.text();
    await expect(
      page.getByRole('link', { name: 'GSoC 2026 organizations', exact: true }),
    ).toHaveAttribute('href', '/year/2026/');
    expect(html.indexOf('class="directory-discovery"')).toBeLessThan(
      html.indexOf('class="desktop-filters"'),
    );
    await expect(page.locator('.org-card')).toHaveCount(48);
    // The initial document must not carry the complete directory in island props.
    const props = JSON.parse(
      (await page
        .locator('astro-island[component-export="default"]')
        .first()
        .getAttribute('props'))!,
    );
    expect(props.initialOrganizations[1]).toHaveLength(48);
    expect(props).not.toHaveProperty('organizations');
    await page
      .getByRole('link', { name: 'GSoC 2026 organizations', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('2026');
  } finally {
    await context.close();
  }
});

test('defers directory requests until needed, recovers from failure, and searches beyond page one', async ({
  page,
}) => {
  let requests = 0;
  await page.route(`**${routes.directoryDataUrl}`, async (route) => {
    requests++;
    if (requests === 1)
      await route.fulfill({ status: 503, body: 'Temporarily unavailable' });
    else await route.continue();
  });
  await page.goto('/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  expect(requests).toBe(0);
  const target = sortOrganizations(organizations, 'recent').at(-1)!;
  await page
    .getByRole('searchbox', { name: 'Search organizations' })
    .fill(target.name);
  await expect(page.getByRole('alert')).toContainText(
    "Couldn't load organizations",
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { name: target.name, exact: true }),
  ).toBeVisible();
  expect(requests).toBe(2);
  await page
    .getByRole('searchbox', { name: 'Search organizations' })
    .fill('NumFOCUS');
  await expect(page.locator('.org-card')).toHaveCount(1);
  expect(requests).toBe(2);
});

test('preserves saved profiles after a reviewed identity merge', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'gsoc-explorer-bookmarks-v1',
      JSON.stringify(['52-north-gmbh-cba9bedacd', '52-north-gmbh-6946708b4d']),
    ),
  );
  await page.goto('/shortlist/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(page.locator('.org-card h2 a')).toHaveAttribute(
    'href',
    '/org/52-north-spatial-information-research-gmbh/',
  );
});

test('offers verified language starting points and keeps historical names on the consolidated profile', async ({
  page,
}) => {
  for (const [slug, label] of [
    ['python', 'Python'],
    ['javascript', 'JavaScript'],
  ]) {
    await page.goto(`/technology/${slug}/`);
    await expect(page).toHaveTitle(`GSoC Organizations Using ${label}`);
    const starts = page.locator('.starting-points-grid');
    await expect(starts.locator('li')).toHaveCount(3);
    await expect(
      starts.getByRole('link', { name: 'Repository ↗' }),
    ).toHaveCount(3);
    await expect(
      starts.getByRole('link', { name: 'Contribution guide ↗' }),
    ).toHaveCount(3);
    expect(
      await page
        .locator('body')
        .evaluate(
          (body) =>
            body.innerHTML.indexOf('starting-points-heading') <
            body.innerHTML.indexOf('hub-list-heading'),
        ),
    ).toBe(true);
  }
  await page.goto('/org/llvm-compiler-infrastructure/');
  await expect(
    page.getByRole('link', { name: 'Repository', exact: true }),
  ).toHaveAttribute('href', 'https://github.com/llvm/llvm-project');
  await expect(
    page.getByRole('link', { name: 'Read the contribution guide ↗' }),
  ).toHaveAttribute('href', 'https://llvm.org/docs/Contributing.html');
  await page.goto('/org/52-north-spatial-information-research-gmbh/');
  await expect(page.getByRole('tab')).toHaveCount(11);
  await page.getByRole('tab', { name: '2020', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toContainText(
    "Listed in Google's archive as 52° North GmbH.",
  );
});

test('finds a reviewed organization by its earlier name and deduplicates its saved profiles', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'gsoc-explorer-bookmarks-v1',
      JSON.stringify(['cloud-native-computing-foundation-cncf', 'cncf']),
    ),
  );
  await page.goto('/shortlist/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(page.locator('.org-card h2 a')).toHaveAttribute(
    'href',
    '/org/cncf/',
  );
  await page.goto('/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  await page
    .getByRole('searchbox', { name: 'Search organizations' })
    .fill('Cloud Native Computing Foundation');
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(page.locator('.org-card h2 a')).toHaveAttribute(
    'href',
    '/org/cncf/',
  );
  const [profile] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('.org-card h2 a').click(),
  ]);
  try {
    await expect(
      profile.getByRole('tab', { name: '2020', exact: true }),
    ).toBeVisible();
    await profile.getByRole('tab', { name: '2020', exact: true }).click();
    await expect(profile.getByRole('tabpanel')).toContainText(
      "Listed in Google's archive as Cloud Native Computing Foundation (CNCF).",
    );
  } finally {
    await profile.close();
  }
});
