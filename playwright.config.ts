import { defineConfig, devices } from '@playwright/test';

// Reason: the caller passes in the address of the web app under test, so the tests never pick a stack on their own and never start a server.
const baseURL = process.env.BASE_URL;
if (!baseURL) {
  throw new Error(
    'BASE_URL is not set. Set it to the address of the web app under test.',
  );
}

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
