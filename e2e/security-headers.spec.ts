import { type Response } from '@playwright/test';
import { expect, test } from '@playwright/test';

const expectSecurityHeaders = (response: Response) => {
  const headers = response.headers();
  expect(headers['content-security-policy']).toBe(
    "default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  );
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
};

test(`GIVEN the web server
  WHEN the app's page is opened
  THEN the page arrives with the security headers
  AND keeps its no-cache header`, async ({ page }) => {
  // Act
  const response = await page.goto('/');

  // Assert
  expect(response).not.toBeNull();
  expectSecurityHeaders(response!);
  expect(response!.headers()['cache-control']).toBe('no-cache');
});

test(`GIVEN the web server
  WHEN the app's script is loaded
  THEN the script arrives with the security headers
  AND keeps its long cache header`, async ({ page }) => {
  // Arrange
  const scriptResponse = page.waitForResponse(
    (response) => response.request().resourceType() === 'script',
  );

  // Act
  await page.goto('/');

  // Assert
  const script = await scriptResponse;
  expectSecurityHeaders(script);
  expect(script.headers()['cache-control']).toBe(
    'public, max-age=31536000, immutable',
  );
});

test(`GIVEN the app under its content security policy
  WHEN the user adds an event with a color
  THEN the browser blocks nothing, the service worker included`, async ({
  page,
}) => {
  // Arrange
  // Reason: the browser fires securitypolicyviolation for each thing the policy blocks, so the page keeps a list of them for the test to read.
  await page.addInitScript(() => {
    const blocked: string[] = [];
    Object.assign(window, { blocked });
    document.addEventListener('securitypolicyviolation', (event) => {
      blocked.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  // Reason: noon keeps the day the same whatever the browser's time zone.
  await page.clock.setFixedTime(new Date('2026-12-09T12:00:00'));
  await page.goto('/week/2026-12-09');
  const wednesday = page.getByRole('region', { name: 'Wed 9 Dec' });

  // Act
  await wednesday.click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Title').fill('Dentist');
  await form.getByLabel('Blue').check();
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();

  // Assert
  await expect(
    wednesday.getByRole('article', { name: 'Dentist' }),
  ).toBeVisible();
  // Reason: the app registers its service worker on load, so waiting for it covers the worker under the same policy.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const blocked = await page.evaluate(
    () => (window as unknown as { blocked: string[] }).blocked,
  );
  expect(blocked).toEqual([]);
});

test(`GIVEN the web server
  WHEN the browser fetches the service worker file
  THEN the file arrives with the security headers
  AND a no-cache header, so a new version is found at once`, async ({
  page,
}) => {
  // Act
  // Reason: only the browser trusts the test stack's certificate, so the browser fetches the file, not Playwright's own request client.
  const response = await page.goto('/sw.js');

  // Assert
  expect(response).not.toBeNull();
  expectSecurityHeaders(response!);
  expect(response!.headers()['cache-control']).toBe('no-cache');
});
