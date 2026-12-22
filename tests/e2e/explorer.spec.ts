import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { directoryFilterOptions } from '../../src/lib/directory-data';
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

test('publishes canonical discovery metadata', async ({ page, request }) => {
  await page.goto('/?q=python');
  await ready(page);
  await expect(page).toHaveTitle(
    'GSoC Organizations: Projects & Tech Stacks (2016–2026)',
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'GSoC Organizations',
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://gsocorganizations.xyz/',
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

test('serves complete annual hubs and taxonomy filter indexes', async ({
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
  for (const path of ['/years/', '/technologies/', '/topics/', '/categories/'])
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
  let releaseRequest = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  await page.route(
    '**/data/organizations-*.json',
    async (route) => {
      await gate;
      await route.abort();
    },
    { times: 1 },
  );
  try {
    await page.getByRole('link', { name: 'Load more organizations' }).click();
    await expect(
      page.getByRole('button', { name: 'Loading more organizations…' }),
    ).toBeDisabled();
    await expect(page.locator('.org-card')).toHaveCount(48);
    await expect(
      page.getByText(`Showing 48 of ${organizations.length}`),
    ).toBeVisible();
  } finally {
    releaseRequest();
  }
  await expect(page.getByRole('alert')).toHaveText(
    "Couldn't load more organizations.",
  );
  await expect(page.locator('.org-card')).toHaveCount(48);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.org-card')).toHaveCount(96);
  await expect(
    page.getByText(`Showing 96 of ${organizations.length}`),
  ).toBeVisible();
});

test('restores a legacy C/C++ filter and searches for the normalized options', async ({
  page,
  isMobile,
}) => {
  const matchedCount = organizations.filter((organization) =>
    organization.technologies.some((tag) => tag === 'C' || tag === 'C++'),
  ).length;
  await page.goto('/?technology=c%2Fc%2B%2B');
  await ready(page);
  await expect(page).toHaveURL('/?technology=C&technology=C%2B%2B');
  const selected = new URL(page.url()).searchParams.getAll('technology');
  expect(selected).toEqual(['C', 'C++']);
  await expect(page.locator('.results-toolbar')).toContainText(
    `${matchedCount.toLocaleString()} organizations`,
  );
  const panel = await filters(page, isMobile);
  await panel
    .getByRole('searchbox', { name: 'Search technologies' })
    .fill('c/c++');
  await expect(
    panel.getByRole('checkbox', { name: 'C', exact: true }),
  ).toBeChecked();
  await expect(
    panel.getByRole('checkbox', { name: 'C++', exact: true }),
  ).toBeChecked();
  await expect(
    panel.getByRole('checkbox', { name: 'C#', exact: true }),
  ).toHaveCount(0);
});

test('updates GitHub stars without changing server markup before hydration', async ({
  page,
}) => {
  const hydrationErrors: string[] = [];
  page.on('console', (message) => {
    if (/hydration|hydrated/i.test(message.text()))
      hydrationErrors.push(message.text());
  });
  page.on('pageerror', (error) => {
    if (/hydration|hydrated/i.test(error.message))
      hydrationErrors.push(error.message);
  });
  await page.route(
    'https://api.github.com/repos/rohanmalhotracodes/GSoC-Organizations',
    (route) => route.fulfill({ json: { stargazers_count: 57 } }),
  );

  let releaseHydration = () => {};
  const hydrationGate = new Promise<void>((resolve) => {
    releaseHydration = resolve;
  });
  const holdExplorer = async (route: Route) => {
    await hydrationGate;
    await route.continue();
  };
  await page.route('**/src/components/Explorer.tsx*', holdExplorer);
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect
      .poll(() =>
        page.evaluate(() =>
          JSON.parse(
            localStorage.getItem('gsoc-organizations-github-stars') || 'null',
          ),
        ),
      )
      .toMatchObject({ count: 57 });
    await expect(page.getByTestId('explorer')).toHaveAttribute(
      'data-ready',
      'false',
    );
    await expect(page.getByTestId('github-star-count')).toHaveText('—');
    releaseHydration();
    await ready(page);
    await expect(page.getByTestId('github-star-count')).toHaveText('57');
    expect(hydrationErrors).toEqual([]);
  } finally {
    releaseHydration();
    await page.unrouteAll({ behavior: 'wait' });
  }

  await page.route(
    'https://api.github.com/repos/rohanmalhotracodes/GSoC-Organizations',
    (route) => route.fulfill({ json: { stargazers_count: 57 } }),
  );
  await page.goto('/org/numfocus/');
  await expect(page.getByTestId('github-star-count')).toHaveText('57');
  await expect(page.getByTestId('github-star-count')).not.toHaveAttribute(
    'aria-label',
    'GitHub star count unavailable',
  );
});

test('keeps an unavailable star count neutral when GitHub cannot be reached', async ({
  page,
}) => {
  await page.route(
    'https://api.github.com/repos/rohanmalhotracodes/GSoC-Organizations',
    (route) => route.fulfill({ status: 503, json: { message: 'Unavailable' } }),
  );
  for (const path of ['/', '/org/numfocus/']) {
    await page.goto(path);
    const count = page.getByTestId('github-star-count');
    await expect(count).toHaveText('—');
    await expect(count).toHaveAttribute(
      'aria-label',
      'GitHub star count unavailable',
    );
  }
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
  await expect(page.locator('.results-toolbar > div').first()).toHaveText(
    '1 organization',
  );
  await expect(
    page.getByRole('heading', { name: 'NumFOCUS', exact: true }),
  ).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(search).toHaveValue('NumFOCUS');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.org-card')).toHaveCount(48);
});

test('uses cached logos, shows years, and labels the three card filter groups', async ({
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
  await expect(
    card.getByRole('group', { name: 'Categories' }).locator('.category-label'),
  ).toHaveText(numfocus.categories);
  const technologies = card.getByRole('group', { name: 'Technologies' });
  await expect(technologies.locator('.tag')).toHaveText(
    numfocus.technologies.slice(0, 3),
  );
  const moreTechnologies = technologies.getByRole('link', {
    name: 'See all technologies for NumFOCUS',
  });
  await expect(moreTechnologies).toHaveText(
    `+${numfocus.technologies.length - 3} more`,
  );
  await expect(moreTechnologies).toHaveAttribute(
    'href',
    '/org/numfocus/#numfocus-technology',
  );
  const topics = card.getByRole('group', { name: 'Topics' });
  await expect(topics.locator('.tag')).toHaveText(numfocus.topics.slice(0, 3));
  await expect(
    topics.getByRole('link', { name: 'See all topics for NumFOCUS' }),
  ).toHaveAttribute('href', '/org/numfocus/#numfocus-topic');
  expect(await card.locator('.card-metrics dd').allTextContents()).toEqual([
    String(numfocus.totalProjects),
    String(numfocus.participationCount),
  ]);
  const [profile] = await Promise.all([
    page.waitForEvent('popup'),
    moreTechnologies.click(),
  ]);
  try {
    await expect(
      profile.getByRole('group', { name: 'Technologies' }).getByRole('link'),
    ).toHaveText(numfocus.technologies);
    await expect(
      profile.getByRole('group', { name: 'Topics' }).getByRole('link'),
    ).toHaveText(numfocus.topics);
  } finally {
    await profile.close();
  }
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
  await expect(popup).toHaveURL(/\/org\/numfocus\/$/);
  await expect(
    popup.getByRole('heading', { level: 1, name: 'NumFOCUS' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/q=NumFOCUS/);
  await popup.close();
});

test('saved organizations sync between the directory and profile and persist across reloads', async ({
  page,
}) => {
  await page.goto('/?q=NumFOCUS');
  await ready(page);
  const saveCard = page.getByRole('button', {
    name: 'Save NumFOCUS',
    exact: true,
  });
  const removeCard = page.getByRole('button', {
    name: 'Remove NumFOCUS from saved organizations',
  });
  await saveCard.click();
  const [profile] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('.org-card p').click(),
  ]);
  try {
    const save = profile.getByRole('button', {
      name: 'Save organization',
      exact: true,
    });
    const savedList = profile.getByRole('link', {
      name: /^Saved organizations/,
    });
    const savedCount = savedList.locator('.organization-count-badge');
    await expect(save).toHaveAttribute('aria-pressed', 'true');
    await expect(savedCount).toHaveText('1');

    const compare = profile.getByRole('button', {
      name: 'Compare organization',
      exact: true,
    });
    await expect(compare).toBeVisible();
    const [saveBox, compareBox] = await Promise.all([
      save.boundingBox(),
      compare.boundingBox(),
    ]);
    expect(saveBox!.y).toBeCloseTo(compareBox!.y);
    expect(saveBox!.width).toBeCloseTo(compareBox!.width);

    await save.click();
    await expect(save).toHaveAttribute('aria-pressed', 'false');
    await expect(savedCount).toHaveCount(0);
    await expect(saveCard).toBeVisible();

    await save.click();
    await expect(save).toHaveAttribute('aria-pressed', 'true');
    await expect(savedCount).toHaveText('1');
    await expect(removeCard).toBeVisible();

    await savedList.click();
    await expect(profile).toHaveURL('/shortlist/');
    await ready(profile);
    await expect(profile.locator('.org-card')).toHaveCount(1);
    await expect(profile.locator('.all-organizations-icon rect')).toHaveCount(
      4,
    );
    await profile.reload();
    await ready(profile);
    await expect(
      profile.getByRole('button', {
        name: 'Remove NumFOCUS from saved organizations',
      }),
    ).toBeVisible();
  } finally {
    await profile.close();
  }
});

test('shares the organization profile directly from its card', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(url: string) {
          document.documentElement.dataset.copiedLink = url;
        },
      },
    });
  });

  const path = '/org/numfocus/';
  await page.goto(`${path}?ref=directory`);
  const card = page.locator('.organization-hero');
  const actions = card.getByRole('group', { name: 'Organization actions' });
  const buttons = actions.getByRole('button');
  await expect(buttons).toHaveText(['', '', '']);
  await expect(buttons.nth(0)).toHaveAccessibleName('Copy share link');
  await expect(buttons.nth(1)).toHaveAccessibleName('Compare organization');
  await expect(buttons.nth(2)).toHaveAccessibleName('Save organization');
  await buttons.nth(0).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-link',
    new URL(path, baseURL).href,
  );
  await expect(card.getByRole('status')).toHaveText('Share link copied.');
});

test('shares the full saved list without changing the recipient’s bookmarks', async ({
  browser,
  page,
  baseURL,
}) => {
  const sharedPath = '/shortlist/?orgs=numfocus,python-software-foundation';
  const sharedUrl = new URL(sharedPath, baseURL).href;
  await page.addInitScript(() => {
    localStorage.setItem(
      'gsoc-explorer-bookmarks-v1',
      JSON.stringify(['numfocus', 'python-software-foundation']),
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(url: string) {
          document.documentElement.dataset.copiedLink = url;
        },
      },
    });
  });

  await page.goto('/shortlist/?q=NumFOCUS');
  await ready(page);
  await expect(page.locator('.org-card')).toHaveCount(1);
  const toolbarButtons = page.locator(
    '.results-toolbar .toolbar-actions > .button',
  );
  await expect(toolbarButtons.nth(0)).toHaveText('Copy share link');
  await expect(toolbarButtons.nth(1)).toHaveText('Compare organizations');
  await expect(toolbarButtons.nth(2)).toHaveText('All organizations');
  await page.getByRole('button', { name: 'Copy share link' }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-link',
    sharedUrl,
  );
  await expect(page.getByRole('status').locator('.notice-banner')).toHaveText(
    'Share link copied.',
  );

  const recipient = await browser.newContext({ baseURL });
  try {
    await recipient.addInitScript(() => {
      if (!localStorage.getItem('gsoc-explorer-bookmarks-v1')) {
        localStorage.setItem(
          'gsoc-explorer-bookmarks-v1',
          JSON.stringify(['apache-software-foundation']),
        );
      }
    });
    const sharedPage = await recipient.newPage();
    await sharedPage.goto(sharedUrl);
    await ready(sharedPage);
    await expect(sharedPage.locator('.results-toolbar')).toContainText(
      '2 shared organizations',
    );
    await expect(sharedPage.locator('.org-card')).toHaveCount(2);
    await expect(sharedPage.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex,follow',
    );

    await sharedPage
      .getByRole('searchbox', { name: 'Search organizations' })
      .fill('NumFOCUS');
    await expect(sharedPage).toHaveURL(`${sharedUrl}&q=NumFOCUS`);
    await expect(sharedPage.locator('.org-card h2')).toHaveText('NumFOCUS');
    await sharedPage.reload();
    await ready(sharedPage);
    await expect(sharedPage.locator('.org-card h2')).toHaveText('NumFOCUS');

    await sharedPage
      .getByRole('link', { name: 'My saved organizations' })
      .click();
    await ready(sharedPage);
    await expect(sharedPage).toHaveURL(new URL('/shortlist/', baseURL).href);
    await expect(sharedPage.locator('.org-card h2')).toHaveText(
      'Apache Software Foundation',
    );

    await sharedPage.goto('/shortlist/?orgs=missing,%2Fbad');
    await expect(
      sharedPage.getByRole('heading', {
        name: 'No shared organizations found',
      }),
    ).toBeVisible();
    await expect(sharedPage.locator('.org-card')).toHaveCount(0);
  } finally {
    await recipient.close();
  }
});

test('keeps navigation visible and shows a local loader while the saved list initializes', async ({
  page,
}) => {
  await page.addInitScript((slug) => {
    localStorage.setItem('gsoc-explorer-bookmarks-v1', JSON.stringify([slug]));
  }, numfocus.slug);
  await page.goto('/');
  await ready(page);

  for (const view of ['saved', 'all'] as const) {
    const path = view === 'saved' ? '/shortlist/' : '/';
    let releaseHydration = () => {};
    let hydrationRequested = () => {};
    const hydrationGate = new Promise<void>((resolve) => {
      releaseHydration = resolve;
    });
    const waitingForHydration = new Promise<void>((resolve) => {
      hydrationRequested = resolve;
    });
    const handler = async (route: Route) => {
      if (route.request().url().includes('/src/components/Explorer.tsx')) {
        hydrationRequested();
        await hydrationGate;
      }
      await route.continue();
    };
    await page.route('**/*', handler);
    try {
      const link = page.getByRole('link', {
        name: view === 'saved' ? /Saved organizations/ : 'All organizations',
      });
      await expect(link).toHaveAttribute('href', path);
      await page.goto(path, { waitUntil: 'commit' });
      await waitingForHydration;
      await expect(page.getByTestId('explorer')).toHaveAttribute(
        'data-ready',
        'false',
      );
      await expect(page.locator('.site-loading')).toHaveCount(0);
      await expect(page.locator('.directory-brand-link')).toBeVisible();
      if (view === 'saved') {
        await expect(page.locator('.directory-loading')).toHaveText(
          'Loading saved organizations…',
        );
        await expect(
          page.getByRole('heading', { name: 'Your shortlist is empty' }),
        ).toHaveCount(0);
      } else {
        await expect(page.locator('.org-card')).toHaveCount(48);
        await expect(page.locator('.directory-loading')).toHaveCount(0);
      }
      releaseHydration();
      await ready(page);
      await expect(page.locator('.directory-loading')).toHaveCount(0);
      await expect(page.locator('.org-card')).toHaveCount(
        view === 'saved' ? 1 : 48,
      );
    } finally {
      releaseHydration();
      await page.unrouteAll({ behavior: 'wait' });
    }
  }
  await page.goBack();
  await ready(page);
  await expect(page.locator('.org-card')).toHaveCount(1);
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

test('expands filter lists and keeps selected options visible when collapsed', async ({
  page,
  isMobile,
}) => {
  await page.goto('/');
  await ready(page);
  const panel = await filters(page, isMobile);
  const categories = panel.getByRole('region', { name: 'Categories' });
  const categoryOptions = categories.getByRole('checkbox');
  const categoryToggle = categories.getByRole('button', {
    name: /Show all|Show fewer/,
  });
  await expect(categoryOptions).toHaveCount(6);
  await categoryToggle.click();
  await expect(categoryToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(categoryToggle).toBeInViewport();
  await expect(categoryOptions).toHaveCount(
    directoryFilterOptions(organizations).categories.length,
  );
  await categoryToggle.click();
  await expect(categoryOptions).toHaveCount(6);

  const technologies = panel.getByRole('region', { name: /^Technologies/ });
  const technologyOptions = technologies.getByRole('checkbox');
  const list = technologies.locator('.filter-options');
  const technologyToggle = technologies.getByRole('button', {
    name: /Show all|Show fewer/,
  });
  await expect(technologyOptions).toHaveCount(6);
  const previewHeight = await list.evaluate((element) => element.clientHeight);
  await technologyToggle.click();
  await expect(technologyToggle).toHaveText('Show fewer');
  await expect(technologyToggle).toBeInViewport();
  expect(
    await list.evaluate((element) => element.clientHeight),
  ).toBeGreaterThan(previewHeight);

  const extraOption = technologyOptions.nth(10);
  const name = (await extraOption.getAttribute('aria-label'))!;
  await extraOption.check();
  await technologyToggle.click();
  await expect(technologyToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(technologyOptions).toHaveCount(7);
  await expect(
    technologies.getByRole('checkbox', { name, exact: true }),
  ).toBeChecked();
  expect(await list.evaluate((element) => element.scrollTop)).toBe(0);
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
    page.getByRole('heading', { name: 'Projects by year' }),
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
    const closeButton = page.getByRole('button', { name: 'Close filters' });
    const closeIcon = closeButton.locator('svg');
    await expect(closeIcon).toBeVisible();
    const [buttonBox, iconBox] = await Promise.all([
      closeButton.boundingBox(),
      closeIcon.boundingBox(),
    ]);
    expect(iconBox!.x + iconBox!.width / 2).toBeCloseTo(
      buttonBox!.x + buttonBox!.width / 2,
    );
    expect(iconBox!.y + iconBox!.height / 2).toBeCloseTo(
      buttonBox!.y + buttonBox!.height / 2,
    );
  }
});
