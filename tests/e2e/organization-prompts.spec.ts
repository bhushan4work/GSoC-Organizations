import { expect, test } from '@playwright/test';

test('copies personalized prompts and opens the generated organization links', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copiedPrompt = text;
        },
      },
    });
  });

  let apiRequests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/organizations.json')) apiRequests += 1;
  });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Find with AI' });
  await trigger.click();
  const dialog = page.getByRole('dialog', {
    name: 'Find organizations with AI',
  });
  const prompt = dialog.getByRole('textbox', { name: 'Prompt' });
  const copy = dialog.getByRole('button', { name: 'Copy prompt' });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('radio', { name: /Absolute beginner/ }),
  ).toBeChecked();
  await expect(prompt).toHaveValue(/I am an absolute beginner/);
  await expect(prompt).not.toHaveValue(
    /Languages, frameworks and tools I know:/,
  );
  await expect(
    dialog.getByRole('link', { name: 'download the directory data' }),
  ).toHaveAttribute('href', '/api/organizations.json');
  await copy.click();
  await expect(dialog.getByRole('status')).toHaveText(
    'Prompt copied. Paste it into your AI assistant.',
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-prompt',
    await prompt.inputValue(),
  );
  await dialog.getByRole('radio', { name: /Intermediate/ }).check();
  await expect(dialog.getByRole('status')).toHaveText('');
  await expect(prompt).toHaveValue(
    /Languages, frameworks and tools I know: \[/,
  );
  await copy.click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied-prompt',
    await prompt.inputValue(),
  );
  expect(apiRequests).toBe(0);

  const dialogBox = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(viewport.width);
  expect(dialogBox!.height).toBeLessThanOrEqual(viewport.height);

  const copied = await prompt.inputValue();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  const slugs = 'numfocus,python-software-foundation';
  for (const path of ['/compare/', '/shortlist/']) {
    const example = `https://gsocorganizations.xyz${path}?orgs=slug-one,slug-two`;
    expect(copied).toContain(example);
    await page.goto(`${path}?orgs=${slugs}`);
    if (path === '/compare/') {
      const table = page.getByRole('table');
      await expect(
        table.getByRole('link', { name: 'NumFOCUS', exact: true }),
      ).toBeVisible();
      await expect(
        table.getByRole('link', {
          name: 'Python Software Foundation',
          exact: true,
        }),
      ).toBeVisible();
    } else {
      await expect(page.locator('.org-card')).toHaveCount(2);
      await expect(page.locator('.org-card h2')).toHaveText([
        'NumFOCUS',
        'Python Software Foundation',
      ]);
    }
  }
});

test('selects the prompt for manual copying when clipboard access fails', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new Error('Clipboard unavailable');
        },
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Find with AI' }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Find organizations with AI',
  });
  const prompt = dialog.getByRole('textbox', { name: 'Prompt' });
  await dialog.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(dialog.getByRole('status')).toHaveText(
    'The prompt is selected. Copy it manually.',
  );
  await expect(prompt).toBeFocused();
  expect(
    await prompt.evaluate(
      (field: HTMLTextAreaElement) =>
        field.selectionEnd - field.selectionStart === field.value.length,
    ),
  ).toBe(true);
  await dialog.getByRole('button', { name: 'Close AI prompts' }).click();
  await expect(dialog).not.toBeVisible();
});
