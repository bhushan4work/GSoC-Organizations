import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(
    'https://challenges.cloudflare.com/turnstile/v0/api.js',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `
        const widget = document.querySelector('.cf-turnstile');
        const token = document.createElement('input');
        token.type = 'hidden';
        token.name = 'cf-turnstile-response';
        token.value = 'test-token';
        widget.append(token);
        window.turnstile = { reset: () => { token.value = 'test-token'; } };
      `,
      }),
  );
  await page.goto('/contact/');
  await page.getByRole('textbox', { name: 'Email' }).fill('test@example.com');
  await page
    .getByRole('textbox', { name: 'Message' })
    .fill('Testing the contact form.');
  await expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue(
    'test-token',
  );
});

test('shows progress and confirms submission in place', async ({ page }) => {
  await page.clock.install();
  let finishSubmission!: () => void;
  const pending = new Promise<void>((resolve) => {
    finishSubmission = resolve;
  });
  await page.route('**/api/contact', async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({
      email: 'test@example.com',
      message: 'Testing the contact form.',
      'cf-turnstile-response': 'test-token',
    });
    await pending;
    await route.fulfill({ json: { success: true } });
  });

  const sendButton = page.getByRole('button', { name: 'Send message' });
  const feedback = page.locator('#contact-feedback');

  await sendButton.click();
  await expect(sendButton).toBeDisabled();
  await expect(feedback).toHaveText('Sending your message…');
  await page.clock.fastForward(10_000);
  await expect(feedback).toContainText('This is taking longer than usual.');

  finishSubmission();
  await expect(feedback).toHaveText('Thanks, your message was submitted.');
  await expect(page).toHaveURL('/contact/');
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('');
  await expect(sendButton).toBeEnabled();
});

test('keeps the message available for retry after a failed submission', async ({
  page,
}) => {
  await page.route('**/api/contact', (route) =>
    route.fulfill({
      status: 502,
      json: {
        success: false,
        message:
          'We could not confirm your submission. Please try again later.',
      },
    }),
  );
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('#contact-feedback')).toContainText(
    'We could not confirm your submission.',
  );
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
    'Testing the contact form.',
  );
  await expect(
    page.getByRole('button', { name: 'Send message' }),
  ).toBeEnabled();
});
