import { expect, test } from '@playwright/test';

test('documents primary sourcing and data limitations on the About page', async ({
  page,
}) => {
  await page.goto('/project/');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'About',
    }),
  ).toBeVisible();
  const dataSourcing = page.getByRole('region', { name: 'Data sourcing' });
  await expect(dataSourcing).toBeVisible();
  const bodyTypography = await page
    .locator('.about-sections p')
    .evaluateAll((paragraphs) =>
      paragraphs.map((paragraph) => {
        const { fontSize, lineHeight } = getComputedStyle(paragraph);
        return `${fontSize}/${lineHeight}`;
      }),
    );
  expect([...new Set(bodyTypography)]).toEqual(['16px/26.4px']);
  await expect(page.locator('a[href*="gsocorganizations.dev"]')).toHaveCount(0);
  await expect(
    page.locator('a[href*="github.com/nishantwrp/gsoc-organizations"]'),
  ).toHaveCount(0);
  await expect(
    dataSourcing.getByText(/The directory’s data is collected independently/),
  ).toBeVisible();
  await expect(
    dataSourcing.getByRole('link', {
      name: 'Manual review checklist and count discrepancies',
    }),
  ).toBeVisible();
  await page.goto('/about/');
  await expect(page).toHaveURL('/project/#data-sourcing');
  await expect(dataSourcing).toBeVisible();
});
