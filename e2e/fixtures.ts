import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

// Playwright's test, with a stand-in for the browser's id maker on every page: each new event gets the next running number as its id, "1", "2" and so on, starting again at 1 on each page load.
// The test stack's plain-http address is not a secure page, so browsers leave out crypto.randomUUID there, and Save would fail without the stand-in.
// Use it as: import { expect, test } from './fixtures';
// The fixture's hand-over function is named provide, not Playwright's usual use, because the React lint rules read a call to use as a React hook.
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      let lastId = 0;
      Object.defineProperty(crypto, 'randomUUID', {
        configurable: true,
        value: () => String(++lastId),
      });
    });
    await provide(page);
  },
});
