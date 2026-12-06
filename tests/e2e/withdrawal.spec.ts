import { expect, test } from '@playwright/test';

test('retains explicit historical acknowledgment alongside new primary sourcing', async ({
  page,
}) => {
  await page.goto('/about/');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Data sources and acknowledgment',
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: 'Nishant Mittal’s gsoc-organizations repository',
    }),
  ).toHaveAttribute('href', 'https://github.com/nishantwrp/gsoc-organizations');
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
