import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { sortOrganizations } from '../../src/lib/filter';
import { buildTaxonomyHubs } from '../../src/lib/hubs';
import type { Organization } from '../../src/types';
import type { OrganizationSummary } from '../../src/types';

const organizations: OrganizationSummary[] = JSON.parse(
  readFileSync('src/data/organizations.json', 'utf8'),
);
const routes = JSON.parse(
  readFileSync('src/data/published-routes.json', 'utf8'),
);
const latestYear = Math.max(
  ...organizations.map(({ latestYear }) => latestYear),
);
const legacyYears = Array.from({ length: 8 }, (_, index) => latestYear - index);
const legacyUrl = `/?${legacyYears.map((year) => `year=${year}`).join('&')}`;

test('publishes the current directory at a stable public JSON endpoint', async ({
  request,
}) => {
  const [api, versioned, llms] = await Promise.all([
    request.get('/api/organizations.json', {
      headers: { Origin: 'https://example.com' },
    }),
    request.get(routes.directoryDataUrl),
    request.get('/llms.txt'),
  ]);
  expect(api.status()).toBe(200);
  expect(api.headers()['content-type']).toContain('application/json');
  expect(api.headers()['access-control-allow-origin']).toBe('*');
  expect(api.headers()['cache-control']).toContain('must-revalidate');
  expect(await api.text()).toBe(await versioned.text());
  expect(await api.json()).toHaveLength(organizations.length);
  expect(await llms.text()).toContain(
    'https://gsocorganizations.xyz/api/organizations.json',
  );
});

test('documents the public JSON endpoint with current examples and a matching OpenAPI specification', async ({
  page,
  request,
}) => {
  const [specResponse, apiResponse, llmsResponse] = await Promise.all([
    request.get('/api/openapi.json'),
    request.get('/api/organizations.json'),
    request.get('/llms.txt'),
  ]);
  expect(specResponse.ok()).toBe(true);
  expect(specResponse.headers()['content-type']).toContain('application/json');
  expect(await llmsResponse.text()).toContain(
    'https://gsocorganizations.xyz/api/openapi.json',
  );
  expect(await llmsResponse.text()).toContain(
    '[API documentation](https://gsocorganizations.xyz/api/)',
  );
  const spec = await specResponse.json();
  const records = await apiResponse.json();
  expect(spec.openapi).toBe('3.1.0');
  expect(spec.security).toEqual([]);
  expect(
    spec.paths['/api/organizations.json'].get.responses['200'].content[
      'application/json'
    ].schema.items.$ref,
  ).toBe('#/components/schemas/Organization');
  await page.goto('/api/');
  await expect(page).toHaveTitle('API Documentation | GSoC Organizations');
  await expect(page.getByRole('link', { name: 'View JSON' })).toHaveAttribute(
    'href',
    '/api/organizations.json',
  );
  await expect(
    page.getByRole('link', { name: 'OpenAPI specification' }),
  ).toHaveAttribute('href', '/api/openapi.json');
  const sample = JSON.parse(
    await page
      .getByRole('region', { name: 'Example JSON response' })
      .innerText(),
  );
  expect(records).toContainEqual(sample[0]);
  for (const [schemaName, tableName] of [
    ['Organization', 'Organization fields'],
    ['RepositoryEntry', 'Repository entry fields'],
    ['Repository', 'Repository fields'],
  ]) {
    const table = page
      .getByRole('region', { name: tableName, exact: true })
      .getByRole('table');
    const fields = Object.keys(spec.components.schemas[schemaName].properties);
    await expect(table.getByRole('rowheader')).toHaveCount(fields.length);
    for (const field of fields) {
      await expect(
        table.getByRole('rowheader', {
          name: new RegExp(`^${field}( Optional)?$`),
        }),
      ).toHaveCount(1);
    }
  }
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test('restores saved and compared organizations from former hashed slugs', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'gsoc-explorer-bookmarks-v1',
      JSON.stringify(['joomla-7ec7137644', 'joomla-cms']),
    );
    localStorage.setItem(
      'gsoc-organization-comparison-v1',
      JSON.stringify([
        { slug: 'joomla-7ec7137644', name: 'Joomla!' },
        { slug: 'joomla-cms', name: 'Joomla!' },
        { slug: 'numfocus', name: 'NumFOCUS' },
      ]),
    );
  });
  await page.goto('/shortlist/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(page.locator('.org-card h2 a')).toHaveAttribute(
    'href',
    '/org/joomla-cms/',
  );
  const tray = page.getByRole('region', { name: 'Comparison selection' });
  await expect(tray).toContainText('2 organizations selected');
  await expect(
    page
      .getByRole('button', {
        name: 'Remove Joomla! from comparison',
        exact: true,
      })
      .first(),
  ).toBeVisible();
  await tray.getByRole('link', { name: 'Open comparison' }).click();
  await expect(page).toHaveURL('/compare/?orgs=joomla-cms,numfocus');
  const profile = page
    .getByRole('table')
    .getByRole('link', { name: 'Joomla!', exact: true });
  await expect(profile).toHaveAttribute('href', '/org/joomla-cms/');
  await page.goto('/compare/?orgs=joomla-7ec7137644,numfocus');
  await expect(page).toHaveURL('/compare/?orgs=joomla-cms,numfocus');
  await expect(profile).toHaveAttribute('href', '/org/joomla-cms/');
});

test('counts down to the scheduled 2027 organization announcement', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2027-02-18T17:58:00Z') });
  await page.goto('/');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    'width=device-width, initial-scale=1',
  );
  const countdown = page.getByRole('timer');
  await expect(countdown).toBeVisible();
  await page.clock.pauseAt(new Date('2027-02-18T17:59:58Z'));
  await expect(countdown).toHaveText('0d 00h 00m 02s');
  await page.clock.fastForward(1000);
  await expect(countdown).toHaveText('0d 00h 00m 01s');
  await page.clock.fastForward(1000);
  await expect(countdown).toHaveCount(0);
  await expect(page.locator('.program-countdown time')).toHaveAttribute(
    'datetime',
    '2027-02-18T18:00:00Z',
  );
  await page.goto('/org/numfocus/');
  await expect(page.locator('.program-announcement')).toHaveCount(0);
});

test('leaves a consistent gap between page content and the footer', async ({
  page,
}) => {
  const layouts = [
    ['/', '.explorer-layout'],
    ['/organizations/page/2/', '.explorer-layout'],
    ['/shortlist/', '.explorer-layout'],
    ['/org/numfocus/', '.detail-layout'],
    ['/year/2026/', '.hub-page > .hub-section:last-child'],
    ['/project/', '.about-sections'],
    ['/api/', '.api-sections'],
    ['/404.html', '.empty-page'],
  ];

  for (const [path, selector] of layouts) {
    await test.step(path, async () => {
      await page.goto(path);
      const [content, footer] = await Promise.all([
        page.locator(selector).boundingBox(),
        page.locator('.site-footer').boundingBox(),
      ]);
      expect(footer!.y - (content!.y + content!.height)).toBeCloseTo(24);
    });
  }
});

test('links to project pages, support, and the creator’s profiles from the footer', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  const project = footer.getByRole('navigation', {
    name: 'Project',
    exact: true,
  });
  const help = footer.getByRole('navigation', { name: 'Help' });
  const creator = footer.getByRole('navigation', { name: 'Created by' });
  const repository = 'https://github.com/rohanmalhotracodes/GSoC-Organizations';

  await expect(footer.getByRole('navigation', { name: 'Explore' })).toHaveCount(
    0,
  );
  await expect(project.getByRole('link')).toHaveText([
    'About',
    'Getting started',
    'API documentation',
    'Privacy policy',
    'Cookie settings',
    'GitHub',
  ]);
  await expect(
    project.getByRole('link', { name: 'GitHub', exact: true }),
  ).toHaveAttribute('href', repository);
  await expect(
    help.getByRole('link', { name: 'Report an issue' }),
  ).toHaveAttribute('href', `${repository}/issues`);
  await expect(help.getByRole('link', { name: 'Contact us' })).toHaveAttribute(
    'href',
    '/contact/',
  );
  await expect(creator.getByText('Rohan Malhotra')).toBeVisible();
  await expect(creator.getByRole('link')).toHaveCount(3);

  const destinations = [
    ['About', '/project/', 'About', 'About'],
    [
      'Getting started',
      '/getting-started/',
      'Getting started',
      'Getting Started',
    ],
    ['API documentation', '/api/', 'API documentation', 'API Documentation'],
    ['Privacy policy', '/privacy/', 'Privacy policy', 'Privacy Policy'],
  ];
  for (const [label, path, heading, title] of destinations) {
    await project.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(page).toHaveTitle(`${title} | GSoC Organizations`);
    await expect(
      page.getByRole('heading', { name: heading, level: 1 }),
    ).toBeVisible();
  }
  await help.getByRole('link', { name: 'Contact us' }).click();
  await expect(page).toHaveURL('/contact/');
  await expect(page).toHaveTitle('Contact Us | GSoC Organizations');
  await expect(
    page.getByRole('heading', { name: 'Contact us', level: 1 }),
  ).toBeVisible();

  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/project/', '/getting-started/', '/api/']) {
    expect(sitemap).toContain(
      `<loc>https://gsocorganizations.xyz${path}</loc>`,
    );
  }
  expect(sitemap).not.toContain(
    '<loc>https://gsocorganizations.xyz/about/</loc>',
  );
});

test('links to Google’s announcement without JavaScript and sends only 48 records', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(
      page.getByRole('link', { name: 'Read Google’s announcement' }),
    ).toHaveAttribute(
      'href',
      'https://opensource.googleblog.com/2026/12/collaborate-code-create-gsoc-2027-is-here.html',
    );
    await expect(
      page.getByRole('navigation', { name: 'Browse GSoC archives' }),
    ).toHaveCount(0);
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
  } finally {
    await context.close();
  }
});

test('shows legacy organizations that participated in all eight consecutive years', async ({
  page,
  isMobile,
}) => {
  const legacyOrganizations = sortOrganizations(
    organizations.filter((organization) =>
      legacyYears.every((year) => organization.years.includes(year)),
    ),
    'recent',
  );
  await page.goto(legacyUrl);
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  await expect(page.locator('.results-toolbar')).toContainText(
    `${legacyOrganizations.length.toLocaleString()} organizations`,
  );
  await expect(page.locator('.org-card h2 a')).toHaveText(
    legacyOrganizations.slice(0, 48).map(({ name }) => name),
  );
  if (isMobile) await page.getByRole('button', { name: 'Filters (8)' }).click();
  const filters = page.locator(
    isMobile ? '.filter-drawer' : '.desktop-filters',
  );
  for (const year of legacyYears) {
    await expect(
      filters.getByRole('checkbox', { name: `Participation year ${year}` }),
    ).toBeChecked();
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

test('shows repositories and historical names on consolidated profiles', async ({
  page,
}) => {
  await page.goto('/org/llvm-compiler-infrastructure/');
  const repository = page.getByRole('link', {
    name: 'Repository',
    exact: true,
  });
  await expect(repository).toHaveAttribute(
    'href',
    'https://github.com/llvm/llvm-project',
  );
  await expect(repository.locator('svg')).toBeVisible();
  await expect(
    page
      .getByRole('link', { name: 'Official website', exact: true })
      .locator('svg'),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Start contributing' }),
  ).toHaveCount(0);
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
    await profile.waitForLoadState('domcontentloaded');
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

test('taxonomy indexes link to canonical static pages and keep other labels filterable', async ({
  page,
}) => {
  const cases = [
    ['/technologies/', 'Python', '/technology/python/'],
    ['/topics/', 'machine learning', '/topic/machine-learning/'],
    ['/categories/', 'Science and medicine', '/category/science-and-medicine/'],
  ];
  for (const [index, label, path] of cases) {
    await page.goto(index);
    await page
      .locator('.hub-index-grid a')
      .filter({ has: page.getByText(label, { exact: true }) })
      .click();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://gsocorganizations.xyz${path}`,
    );
    await expect(page.getByRole('heading', { level: 1 })).toContainText(label);
    await expect(page.locator('.hub-org-grid a').first()).toHaveAttribute(
      'href',
      /^\/org\//,
    );
  }

  await page.goto('/org/numfocus/');
  await expect(page).toHaveTitle(
    'NumFOCUS GSoC Projects (2016–2026) | GSoC Organizations',
  );
  await expect(
    page
      .getByRole('group', { name: 'Technologies' })
      .getByRole('link', { name: 'Python', exact: true }),
  ).toHaveAttribute('href', '/technology/python/');

  const hub = buildTaxonomyHubs(organizations as Organization[], 'topic').find(
    (entry) => entry.slug === 'ai',
  )!;
  await page.goto('/topics/');
  await page
    .locator('.hub-index-grid a')
    .filter({ has: page.getByText(hub.label, { exact: true }) })
    .click();
  await expect(page).toHaveURL(new URL(hub.filterUrl, page.url()).href);
  await expect(page.locator('.org-card')).toHaveCount(
    Math.min(48, hub.organizationCount),
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://gsocorganizations.xyz/',
  );
});
