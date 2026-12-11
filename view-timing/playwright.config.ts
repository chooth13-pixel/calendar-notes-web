import { defineConfig, devices } from '@playwright/test';

// The address of the web app to time. The caller passes it in, so the timing never picks a stack on its own and never starts a server.
const baseURL = process.env.BASE_URL;
if (!baseURL) {
  throw new Error(
    'BASE_URL is not set. Set it to the address of the web app to time.',
  );
}

export default defineConfig({
  testDir: '.',
  // One page at a time, so the timings never compete for the processor.
  workers: 1,
  timeout: 300_000,
  reporter: 'list',
  use: { baseURL },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
