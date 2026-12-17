import { defineConfig, devices } from '@playwright/test';

// Reason: the caller passes in the address of a built web app, as the dev server would show its seed panel in the pictures.
const baseURL = process.env.BASE_URL;
if (!baseURL) {
  throw new Error(
    'BASE_URL is not set. Set it to the address of a built web app, such as `npx vite preview` after `npm run build`.',
  );
}

export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    viewport: { width: 1280, height: 800 },
    video: { mode: 'on', size: { width: 1280, height: 800 } },
  },
});
