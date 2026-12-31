import { expect, test } from '@playwright/test';

test('keeps analytics off before a choice, clears old cookies and remembers rejection', async ({
  page,
  context,
  baseURL,
}) => {
  const requests: string[] = [];
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await context.addCookies(
    ['_ga', '_ga_BEQX6JXJP9'].map((name) => ({
      name,
      value: 'old',
      url: baseURL!,
    })),
  );
  await page.goto('/');
  const banner = page.getByRole('region', { name: 'Analytics cookies' });
  await expect(banner).toBeVisible();
  await expect(
    banner.getByRole('button', { name: 'Accept analytics' }),
  ).toBeVisible();
  expect(
    (await context.cookies()).filter(({ name }) => name.startsWith('_ga')),
  ).toEqual([]);
  await banner.getByRole('button', { name: 'Reject analytics' }).click();
  await expect(banner).toBeHidden();
  await page.goto('/org/numfocus/');
  await expect(banner).toBeHidden();
  expect(requests).toEqual([]);
});

test('offers cookie settings from the footer and lets visitors withdraw consent', async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Accept analytics' }).click();
  await page.goto('/shortlist/');
  await expect(
    page.getByRole('region', { name: 'Analytics cookies' }),
  ).toBeHidden();
  await page.getByRole('link', { name: 'Cookie settings' }).click();
  await expect(page).toHaveURL('/privacy/#analytics-cookies');
  const settings = page.getByRole('region', { name: 'Analytics cookies' });
  await expect(settings).toContainText('_ga_BEQX6JXJP9');
  await expect(settings.getByRole('status')).toHaveText('Analytics is on.');
  await context.addCookies(
    ['_ga', '_ga_BEQX6JXJP9'].map((name) => ({
      name,
      value: 'active',
      url: baseURL!,
    })),
  );
  await settings.getByRole('button', { name: 'Reject analytics' }).click();
  await expect(settings.getByRole('status')).toHaveText('Analytics is off.');
  expect(
    (await context.cookies()).filter(({ name }) => name.startsWith('_ga')),
  ).toEqual([]);
  await page.reload();
  await expect(settings.getByRole('status')).toHaveText('Analytics is off.');
});
