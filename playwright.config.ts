import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:4331', trace: 'on-first-retry' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4331',
    // Playwright must own the server process, including in agent environments.
    env: {
      ASTRO_DEV_BACKGROUND: '0',
      CONTACT_FORM_ID: 'playwright-contact-form',
    },
    url: 'http://127.0.0.1:4331',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
