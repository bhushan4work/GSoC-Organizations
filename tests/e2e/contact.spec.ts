import { expect, test } from '@playwright/test';

test('shows contact submission progress and confirms the provider redirect', async ({
  page,
  baseURL,
}) => {
  await page.clock.install();
  await page.route(
    'https://formsubmit.co/playwright-contact-form',
    async (route) => {
      const fields = new URLSearchParams(route.request().postData() ?? '');
      const confirmationUrl = new URL(fields.get('_next') ?? '');
      expect(confirmationUrl.href).toBe(
        'https://gsocorganizations.xyz/contact/#message-sent',
      );
      await route.fulfill({
        status: 303,
        headers: {
          location: new URL('/contact/#message-sent', baseURL).href,
        },
      });
    },
  );

  await page.goto('/contact/');
  const sendButton = page.getByRole('button', { name: 'Send message' });
  const feedback = page.locator('#contact-feedback');
  const confirmation = page.getByText('Thanks, your message was submitted.');
  await expect(confirmation).toBeHidden();
  await page.getByRole('textbox', { name: 'Email' }).fill('test@example.com');
  await page
    .getByRole('textbox', { name: 'Message' })
    .fill('Testing the contact form.');

  // Keep the document available while testing the in-progress state.
  await page.evaluate(() => {
    document.addEventListener('submit', (event) => event.preventDefault(), {
      once: true,
    });
  });
  await sendButton.click();
  await expect(sendButton).toBeDisabled();
  await expect(feedback).toHaveText('Sending your message…');
  await page.clock.fastForward(10_000);
  await expect(feedback).toContainText('This is taking longer than usual.');

  await page.locator<HTMLFormElement>('#contact-form').evaluate((form) => {
    form.submit();
  });
  await expect(page).toHaveURL('/contact/#message-sent');
  await expect(confirmation).toBeVisible();
  await expect(sendButton).toBeEnabled();
});
