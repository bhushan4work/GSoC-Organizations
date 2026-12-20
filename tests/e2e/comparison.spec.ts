import { expect, test } from '@playwright/test';
import { DIRECTORY_AVAILABLE } from '../../src/lib/site-status.js';

test.skip(!DIRECTORY_AVAILABLE, 'The archive directory is unavailable.');

const pair = '/compare/?orgs=numfocus,python-software-foundation';
const three = `${pair},apache-software-foundation`;
const four = `${three},cern-hsf`;

test('selects from cards and profiles and shows a removable comparison tray', async ({
  page,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const cardToggle = page.getByRole('button', {
    name: 'Compare NumFOCUS',
    exact: true,
  });
  const comparisonCount = page
    .getByRole('link', { name: /^Compare organizations/ })
    .locator('.organization-count-badge');
  await expect(comparisonCount).toHaveCount(0);
  const compareGlyph = cardToggle.locator('svg rect');
  await expect(compareGlyph).toHaveCSS('fill', 'none');
  await cardToggle.focus();
  await cardToggle.press('Space');
  await expect(cardToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(compareGlyph).not.toHaveCSS('fill', 'none');
  await expect(comparisonCount).toHaveText('1');
  const tray = page.getByRole('region', { name: 'Comparison selection' });
  await expect(tray).toContainText('1 organization selected');
  await expect(tray).toContainText('Add one more to compare.');
  await page.locator('.load-more-row').scrollIntoViewIfNeeded();
  const directoryLeft = await page
    .locator(isMobile ? '.organization-grid' : '.desktop-filters')
    .boundingBox();
  const gridBounds = await page.locator('.organization-grid').boundingBox();
  const directoryTrayBounds = await tray.boundingBox();
  expect(directoryTrayBounds!.x).toBeCloseTo(directoryLeft!.x);
  expect(directoryTrayBounds!.x + directoryTrayBounds!.width).toBeCloseTo(
    gridBounds!.x + gridBounds!.width,
  );
  await expect(
    tray.getByRole('button', { name: 'Open comparison' }),
  ).toBeDisabled();
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'NumFOCUS added to comparison.' }),
  ).toHaveCount(1);

  await page.goto('/org/python-software-foundation/');
  await expect(tray).toContainText('NumFOCUS');
  await expect(comparisonCount).toHaveText('1');
  await page
    .getByRole('button', { name: 'Compare organization', exact: true })
    .click();
  await expect(tray).toContainText('2 organizations selected');
  await expect(comparisonCount).toHaveText('2');
  const profileBounds = await page.locator('.organization-hero').boundingBox();
  const trayBounds = await tray.boundingBox();
  expect(trayBounds?.x).toBeCloseTo(profileBounds!.x);
  expect(trayBounds?.width).toBeCloseTo(profileBounds!.width);
  await page.getByRole('link', { name: /^Compare organizations/ }).click();
  await expect(page).toHaveURL(pair);
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  const [tableBounds, footerBounds] = await Promise.all([
    page.locator('.comparison-table-scroll').boundingBox(),
    page.locator('.site-footer').boundingBox(),
  ]);
  expect(footerBounds!.y - (tableBounds!.y + tableBounds!.height)).toBeCloseTo(
    24,
  );
  const numfocusProfile = table.getByRole('link', {
    name: 'NumFOCUS',
    exact: true,
  });
  await expect(numfocusProfile).toHaveAttribute('href', '/org/numfocus/');
  const logo = numfocusProfile.locator('img');
  await expect(logo).toHaveAttribute('src', /^\/organization-logos\/numfocus-/);
  await expect(logo).toHaveAttribute('alt', '');
  await logo.scrollIntoViewIfNeeded();
  await expect
    .poll(() => logo.evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(
    table.getByRole('rowheader', { name: 'Participation years' }),
  ).toBeVisible();
  await expect(
    table.getByRole('rowheader', { name: 'Total projects' }),
  ).toBeVisible();
  await expect(
    table.getByRole('rowheader', { name: /^Projects in \d{4}$/ }),
  ).toHaveCount(0);
  const website = table.getByRole('link', {
    name: /Official website for NumFOCUS/,
  });
  const repository = table.getByRole('link', {
    name: /Repository for NumFOCUS/,
  });
  await expect(website).toHaveAttribute('href', 'https://numfocus.org');
  await expect(website).toContainClass('secondary-button');
  await expect(website.locator('svg')).toBeVisible();
  await expect(repository).toHaveAttribute(
    'href',
    'https://github.com/numfocus',
  );
  await expect(repository).toContainClass('primary-button');
  await expect(repository.locator('svg')).toBeVisible();

  await tray
    .getByRole('button', { name: 'Remove NumFOCUS from comparison' })
    .click();
  await expect(page).toHaveURL('/compare/?orgs=python-software-foundation');
  await expect(table).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Add organizations' }),
  ).toBeFocused();
  await tray.getByRole('button', { name: 'Clear all' }).click();
  await expect(page).toHaveURL('/compare/');
  await expect(tray).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Browse organizations' }),
  ).toBeFocused();
});

test('saves individual organizations from the comparison table', async ({
  page,
}) => {
  await page.goto(pair);
  const save = page.getByRole('button', { name: 'Save NumFOCUS', exact: true });
  const otherSave = page.getByRole('button', {
    name: 'Save Python Software Foundation',
    exact: true,
  });
  const savedLink = page.getByRole('link', { name: /^Saved organizations/ });
  const savedCount = savedLink.locator('.organization-count-badge');
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(otherSave).toHaveAttribute('aria-pressed', 'false');
  await expect(savedCount).toHaveText('1');
  await expect(page).toHaveURL(pair);

  await savedLink.click();
  await expect(page).toHaveURL('/shortlist/');
  await expect(page.locator('.org-card h2')).toHaveText(['NumFOCUS']);
  await page.getByRole('link', { name: /^Compare organizations/ }).click();
  await expect(page).toHaveURL(pair);
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await save.press('Space');
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await expect(savedCount).toHaveCount(0);
});

test('adds organizations from the homepage and restores selections on back and forward navigation', async ({
  page,
}) => {
  await page.goto(
    '/compare/?orgs=missing,numfocus,numfocus,python-software-foundation&utm_source=test',
  );
  await expect(page).toHaveURL(pair);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex,follow',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://gsocorganizations.xyz/compare/',
  );
  await page.getByRole('link', { name: 'Add organizations' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const tray = page.getByRole('region', { name: 'Comparison selection' });
  await expect(tray).toContainText('2 organizations selected');
  await page
    .getByRole('button', {
      name: 'Compare Apache Software Foundation',
      exact: true,
    })
    .press('Space');
  await page
    .getByRole('button', { name: 'Compare CERN-HSF', exact: true })
    .press('Space');
  await expect(tray).toContainText('4 organizations selected');
  await tray.getByRole('link', { name: 'Open comparison' }).click();
  await expect(page).toHaveURL(four);

  await tray
    .getByRole('button', { name: 'Remove NumFOCUS from comparison' })
    .click();
  const reduced =
    '/compare/?orgs=python-software-foundation,apache-software-foundation,cern-hsf';
  await expect(page).toHaveURL(reduced);

  await page.goBack();
  await expect(page).toHaveURL(four);
  await expect(page.getByRole('columnheader')).toHaveCount(5);
  await page.goForward();
  await expect(page).toHaveURL(reduced);
  await expect(page.getByRole('columnheader')).toHaveCount(4);

  await page.goBack();
  await expect(page).toHaveURL(four);
  await expect(page.getByRole('columnheader')).toHaveCount(5);
  await page.getByRole('link', { name: 'Add organizations' }).click();
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const fifth = page.getByRole('button', {
    name: 'Compare LLVM Compiler Infrastructure',
    exact: true,
  });
  await fifth.focus();
  await fifth.press('Space');
  await expect(fifth).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('region', { name: 'Comparison selection' }),
  ).toContainText('5 organizations selected');
});

test('limits comparisons to ten and collapses extra names in the tray', async ({
  page,
}) => {
  const atLimit = `${four},kde-community,incf,owasp-foundation,videolan,zulip,the-honeynet-project`;
  await page.goto(`${atLimit},llvm-compiler-infrastructure`);
  await expect(page).toHaveURL(atLimit);
  await expect(
    page.getByRole('link', { name: 'Browse organizations' }),
  ).toHaveAttribute('href', '/');
  await expect(page.getByRole('columnheader')).toHaveCount(11);

  await page
    .getByRole('link', { name: 'All organizations', exact: true })
    .click();
  await expect(page).toHaveURL('/');
  await expect(page.getByTestId('explorer')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const tray = page.getByRole('region', { name: 'Comparison selection' });
  const visibleRemovals = tray.getByRole('button', {
    name: /^Remove .+ from comparison$/,
  });
  await expect(tray).toContainText('10 organizations selected');
  await expect(tray).toContainText('Limit reached. Remove one to add another.');
  await expect(visibleRemovals).toHaveCount(3);
  const extraOrganization = page.getByRole('button', {
    name: 'Compare LLVM Compiler Infrastructure',
    exact: true,
  });
  await expect(extraOrganization).toBeDisabled();
  await extraOrganization.press('Space');
  await expect(extraOrganization).toHaveAttribute('aria-pressed', 'false');

  const more = tray.getByText('+7 more', { exact: true });
  await more.click();
  await expect(visibleRemovals).toHaveCount(10);
  await tray.getByText('Show fewer', { exact: true }).click();
  await expect(visibleRemovals).toHaveCount(3);
  await more.click();
  await tray
    .getByRole('button', {
      name: 'Remove The Honeynet Project from comparison',
    })
    .click();
  await expect(tray).toContainText('9 organizations selected');
  await expect(tray.getByText('Limit reached.', { exact: false })).toHaveCount(
    0,
  );
  await extraOrganization.press('Space');
  await expect(extraOrganization).toHaveAttribute('aria-pressed', 'true');
  await expect(tray).toContainText('10 organizations selected');
});

test('shows matching empty states for comparison and saved organizations', async ({
  page,
}) => {
  await page.goto('/compare/?orgs=missing,%2Fbad&ref=test');
  await expect(page).toHaveURL('/compare/');
  await expect(
    page.getByRole('heading', { name: 'Your comparison is empty' }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Select at least two organizations from the directory to compare.',
    ),
  ).toBeVisible();
  const emptyState = page.locator('.empty-state');
  const browse = emptyState.getByRole('link', { name: 'Browse organizations' });
  await expect(browse).toHaveAttribute('href', '/');
  await expect(browse).toHaveClass('button primary-button');
  await expect(emptyState.locator('.empty-state-icon svg rect')).toHaveCount(1);
  await expect(page.getByRole('table')).toHaveCount(0);
  const actions = page.getByRole('navigation', { name: 'Organization lists' });
  await expect(actions.getByRole('link')).toHaveText([
    'All organizations',
    'Saved organizations',
  ]);
  await expect(
    actions.getByRole('button', { name: 'Copy share link' }),
  ).toHaveCount(0);

  await page.goto('/shortlist/');
  await expect(
    page.getByRole('heading', { name: 'Your shortlist is empty' }),
  ).toBeVisible();
  await expect(browse).toHaveAttribute('href', '/');
  await expect(browse).toHaveClass('button primary-button');
  await expect(emptyState.locator('.empty-state-icon svg path')).toHaveCount(1);
});

test('shows a temporary share link confirmation and offers a keyboard-accessible fallback', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    let attempts = 0;
    localStorage.setItem(
      'gsoc-explorer-bookmarks-v1',
      JSON.stringify(['numfocus', 'python-software-foundation']),
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(url: string) {
          attempts += 1;
          if (attempts > 3) throw new Error('Clipboard unavailable');
          document.documentElement.dataset.copiedLink = url;
        },
      },
    });
  });
  await page.clock.install();
  await page.goto(four);
  const actions = page.getByRole('navigation', { name: 'Organization lists' });
  const controls = actions.locator('.button');
  const copy = actions.getByRole('button', { name: 'Copy share link' });
  await expect(controls.nth(0)).toHaveText('Copy share link');
  await expect(controls.nth(1)).toHaveText('All organizations');
  await expect(controls.nth(1)).toHaveAttribute(
    'data-organization-view',
    'all',
  );
  const saved = actions.getByRole('link', { name: /^Saved organizations/ });
  await expect(controls.nth(2)).toHaveAttribute('href', '/shortlist/');
  await expect(saved.locator('.organization-count-badge')).toHaveText('2');
  const copyNotice = page.getByRole('status').locator('.notice-banner');
  await expect(copy.locator('svg')).toBeVisible();
  await expect(copyNotice).toHaveCount(0);
  await copy.click();
  await expect(copyNotice).toBeVisible();
  await expect(copyNotice).toHaveText('Share link copied.');
  const shareUrl = new URL(four, baseURL).href;
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-link',
    shareUrl,
  );

  await page.clock.fastForward(2000);
  await copy.click();
  await page.clock.fastForward(1500);
  await expect(copyNotice).toHaveText('Share link copied.');
  await page.clock.fastForward(2000);
  await expect(copyNotice).toHaveCount(0);

  await copy.click();
  await expect(copyNotice).toHaveText('Share link copied.');

  await copy.click();
  const fallback = page.getByRole('textbox', { name: 'Share link' });
  await expect(fallback).toHaveValue(shareUrl);
  await expect(fallback).toBeFocused();
  await expect(copyNotice).toHaveText(
    'Copy the address from the share link field.',
  );
  await page.clock.fastForward(4000);
  await expect(fallback).toBeVisible();

  await saved.click();
  await expect(page).toHaveURL('/shortlist/');
  await expect(page.locator('.org-card')).toHaveCount(2);
});

test('keeps more than three columns readable on narrow screens with keyboard scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${four},machine-learning-for-science-ml4sci,kde-community`);
  const scrollRegion = page.getByRole('region', {
    name: 'Side-by-side organization comparison',
  });
  await expect(scrollRegion).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await expect(
    page.getByText('Scroll horizontally to see all columns.'),
  ).toBeVisible();
  await scrollRegion.focus();
  await scrollRegion.press('ArrowRight');
  await expect
    .poll(() => scrollRegion.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await expect(page.getByRole('columnheader')).toHaveCount(7);
  await expect(
    page.getByRole('rowheader', { name: 'Total projects' }),
  ).toBeVisible();

  for (const name of [
    'Machine Learning for Science (ML4SCI)',
    'KDE Community',
  ]) {
    const logo = page
      .getByRole('columnheader', { name, exact: true })
      .locator('img');
    await logo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => logo.evaluate((image) => image.naturalWidth))
      .toBeGreaterThan(0);
    const bounds = await logo.evaluate((image) => {
      const frame = image.parentElement!;
      return {
        imageBottom: image.getBoundingClientRect().bottom,
        frameBottom: frame.getBoundingClientRect().bottom,
        nameTop: frame.nextElementSibling!.getBoundingClientRect().top,
      };
    });
    expect(bounds.imageBottom).toBeLessThanOrEqual(bounds.frameBottom);
    expect(bounds.frameBottom).toBeLessThan(bounds.nameTop);
  }
});
