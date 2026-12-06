import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Organization } from '../../src/types';
const organizations: Organization[] = JSON.parse(
  readFileSync(
    new URL('../../src/data/organizations.json', import.meta.url),
    'utf8',
  ),
);
const latest = Math.max(...organizations.map((org) => org.latestYear));
const annual = organizations.filter((org) => org.years.includes(latest));
const numfocus = organizations.find((org) => org.slug === 'numfocus')!;
const ready = async (page: Page) =>
  expect(page.getByTestId('explorer')).toHaveAttribute('data-ready', 'true');
async function filters(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole('button', { name: /^Filters/ }).click();
  return page.locator(isMobile ? '.filter-drawer' : '.desktop-filters');
}

test('publishes primary-source disclosure and canonical discovery metadata', async ({
  page,
  request,
}) => {
  await page.goto('/?q=python');
  await ready(page);
  await expect(page).toHaveTitle('GSoC Organizations');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://gsocorganizations.xyz/',
  );
  await expect(page.locator('.directory-introduction')).toContainText(
    `${organizations.length}`,
  );
  await expect(page.locator('.directory-introduction')).toContainText(
    'Historical names remain separate',
  );
  const graph = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  );
  expect(graph['@graph']).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ '@type': 'CollectionPage' }),
      expect.objectContaining({ '@type': 'WebSite' }),
    ]),
  );
  expect(await (await request.get('/robots.txt')).text()).toContain(
    'Sitemap: https://gsocorganizations.xyz/sitemap.xml',
  );
  expect(await (await request.get('/llms.txt')).text()).toContain(
    'Primary source',
  );
});

test('serves complete annual hubs and thresholded taxonomy pages', async ({
  page,
  request,
}) => {
  await page.goto(`/year/${latest}/`);
  await expect(page.locator('.hub-org-grid a')).toHaveCount(annual.length);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    String(latest),
  );
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }),
  ).toContainText('Years');
  for (const path of [
    '/years/',
    '/technologies/',
    '/topics/',
    '/categories/',
    '/technology/cpp/',
  ])
    expect((await request.get(path)).status()).toBe(200);
  await page.goto(`/new-in-${latest}/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    `Organization names first seen in ${latest}`,
  );
  await expect(
    page.getByText(/Renames and earlier participation have not been ruled out/),
  ).toBeVisible();
});

test('loads 48 cards and then 48 more without navigation', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.locator('.org-card')).toHaveCount(48);
  await expect(
    page.getByText(`Showing 48 of ${organizations.length}`),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Load more organizations' }).click();
  await expect(page.locator('.org-card')).toHaveCount(96);
  await expect(
    page.getByText(`Showing 96 of ${organizations.length}`),
  ).toBeVisible();
});

test('searches the complete directory, ranks names, and clears cleanly', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  const search = page.getByRole('searchbox', { name: 'Search organizations' });
  await search.fill('br');
  await expect(page.locator('.org-card h2').first()).toContainText(/br/i);
  await search.fill('NumFOCUS');
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: 'NumFOCUS', exact: true }),
  ).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(search).toHaveValue('NumFOCUS');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.org-card')).toHaveCount(48);
});

test('uses fresh cached logos and shows all years and technology labels', async ({
  page,
}) => {
  await page.goto('/?q=NumFOCUS');
  await ready(page);
  const card = page.locator('.org-card');
  await expect(card.locator('.org-logo img')).toHaveAttribute(
    'src',
    /numfocus-[a-f0-9]{16}\./,
  );
  await expect(card.locator('.org-logo')).toHaveClass(/is-loaded/);
  await expect(card.locator('.year-row span')).toHaveText(
    numfocus.years.map(String),
  );
  await expect(card.locator('[aria-label="Technologies"] .tag')).toHaveText(
    numfocus.technologies,
  );
  expect(await card.locator('.card-metrics dd').allTextContents()).toEqual([
    String(numfocus.totalProjects),
    String(numfocus.participationCount),
  ]);
});

test('opens profile in a new tab by clicking the card body', async ({
  page,
  context,
}) => {
  await page.goto('/?q=NumFOCUS');
  await ready(page);
  const popupPromise = context.waitForEvent('page');
  await page.locator('.org-card p').click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  await expect(popup).toHaveTitle('NumFOCUS');
  await expect(
    popup.getByRole('heading', { level: 1, name: 'NumFOCUS' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/q=NumFOCUS/);
  await popup.close();
});

test('saved organizations persist across reloads and use a separate all-organizations icon', async ({
  page,
}) => {
  await page.goto('/?q=NumFOCUS');
  await ready(page);
  await page
    .getByRole('button', { name: 'Save NumFOCUS', exact: true })
    .click();
  await page.getByRole('link', { name: /Saved organizations/ }).click();
  await ready(page);
  await expect(page.locator('.org-card')).toHaveCount(1);
  await expect(page.locator('.all-organizations-icon rect')).toHaveCount(4);
  await page.reload();
  await ready(page);
  await expect(
    page.getByRole('button', {
      name: 'Remove NumFOCUS from saved organizations',
    }),
  ).toBeVisible();
});

test('filters annual participation with source-derived counts and clears without leaving the page', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await ready(page);
  const panel = await filters(page, isMobile);
  await panel
    .getByRole('checkbox', {
      name: `Participation year ${latest}`,
      exact: true,
    })
    .check();
  if (isMobile)
    await page.getByRole('button', { name: 'Close filters' }).click();
  await expect(page).toHaveURL(new RegExp(`year=${latest}`));
  await expect(page.locator('.results-toolbar').first()).toContainText(
    String(annual.length),
  );
  const reopened = isMobile ? await filters(page, true) : panel;
  await reopened
    .getByRole('button', { name: 'Clear all', exact: true })
    .click();
  if (isMobile)
    await page.getByRole('button', { name: 'Close filters' }).click();
  await expect(page.locator('.org-card')).toHaveCount(48);
});

test('facet search ranks prefixes and retains selected options while filtering', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await ready(page);
  const panel = await filters(page, isMobile);
  const topics = panel
    .locator('.filter-group')
    .filter({ has: page.getByRole('heading', { name: /^Topics/ }) });
  await topics.getByRole('searchbox', { name: 'Search topics' }).fill('m');
  await expect(topics.locator('.check-row span').first()).toHaveText(/^m/i);
  const option = topics.getByRole('checkbox').first();
  const name = await option.getAttribute('aria-label');
  await option.check();
  await expect(option).toBeChecked();
  await expect(page).toHaveURL(/topic=/);
  expect(name).toBeTruthy();
});

test('sort menu anchors below its trigger and sorts names', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  const trigger = page.getByRole('button', {
    name: /Most recently participating/,
  });
  await trigger.click();
  const option = page.getByRole('menuitemradio', { name: 'Name A–Z' });
  await expect(option).toBeVisible();
  await option.click();
  await expect(page).toHaveURL(/sort=name/);
  const names = await page.locator('.org-card h2').allTextContents();
  expect(names[0]).toBe(
    [...organizations].sort((a, b) => a.name.localeCompare(b.name))[0].name,
  );
});

test('profile presents original contributors and both available project links across year tabs', async ({
  page,
}) => {
  await page.goto('/org/numfocus/');
  await expect(
    page.getByRole('heading', { name: 'Archived projects across years' }),
  ).toBeVisible();
  for (const year of [2026, 2025]) {
    await page.getByRole('tab', { name: String(year), exact: true }).click();
    const panel = page.locator(`[data-project-year-panel="${year}"]`);
    const participation = numfocus.participations.find((p) => p.year === year)!;
    await expect(panel).toBeVisible();
    await expect(panel.locator('.project-card')).toHaveCount(
      participation.projects.length,
    );
    await expect(panel.locator('.project-card h3').first()).toHaveText(
      participation.projects[0].title,
    );
    await expect(panel.locator('.project-contributor').first()).toHaveText(
      `Contributor: ${participation.projects[0].contributor}`,
    );
    await expect(
      panel.getByRole('link', { name: 'GSoC project page' }).first(),
    ).toHaveAttribute('href', participation.projects[0].projectUrl!);
    await expect(
      panel.getByRole('link', { name: 'Code submission' }).first(),
    ).toHaveAttribute(
      'href',
      participation.projects.find((p) => p.codeUrl)!.codeUrl!,
    );
  }
});

test('does not invent missing code URLs or successful-project status', async ({
  page,
}) => {
  await page.goto('/org/academy-software-foundation/');
  await expect(
    page.getByText(/no public project records are available/),
  ).toBeVisible();
  await page.goto('/org/google-deepmind/');
  await page.getByRole('tab', { name: '2025', exact: true }).click();
  const project = page
    .locator('[data-project-year-panel="2025"] .project-card')
    .filter({ hasText: 'Enhanced Benchmark for Evaluating Intuitive Physics' });
  await expect(
    project.getByRole('link', { name: 'GSoC project page' }),
  ).toBeVisible();
  await expect(
    project.getByRole('link', { name: 'Code submission' }),
  ).toHaveCount(0);
});

test('mobile has no horizontal overflow and metrics remain centered', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await ready(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (isMobile) {
    const metrics = page.locator('.card-metrics').first();
    const widths = await metrics
      .locator('div')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(Math.abs(widths[0] - widths[1])).toBeLessThan(1);
    await expect(metrics.locator('div').first()).toHaveCSS(
      'justify-content',
      'center',
    );
    await page.getByRole('button', { name: /^Filters/ }).click();
    await expect(
      page.getByRole('button', { name: 'Close filters' }).locator('svg'),
    ).toBeVisible();
  }
});
