import { expect, test } from '@playwright/test';

test('documents primary sourcing and data limitations on the About page', async ({
  page,
}) => {
  await page.goto('/about/');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Data sources and limitations',
    }),
  ).toBeVisible();
  await expect(page.locator('a[href*="gsocorganizations.dev"]')).toHaveCount(0);
  await expect(
    page.locator('a[href*="github.com/nishantwrp/gsoc-organizations"]'),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      /Two contributor names and project links were incorrectly changed/,
    ),
  ).toBeVisible();
  await expect(
    page.getByText(/The replacement dataset is collected independently/),
  ).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: 'Manual review checklist and count discrepancies',
    }),
  ).toBeVisible();
});
