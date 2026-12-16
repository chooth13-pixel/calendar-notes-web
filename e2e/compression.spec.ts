import { expect, type Page, type Response, test } from '@playwright/test';

// openAppFiles: opens the app and gives back the responses for its script and its styles.
// Use it as: const [script, styles] = await openAppFiles(page);
async function openAppFiles(page: Page): Promise<Response[]> {
  const script = page.waitForResponse(
    (response) => response.request().resourceType() === 'script',
  );
  const styles = page.waitForResponse(
    (response) => response.request().resourceType() === 'stylesheet',
  );
  await page.goto('/');
  return Promise.all([script, styles]);
}

// Reason: a ready-made file is sent whole with its length, while nginx's on-the-fly gzip sends its output in pieces without one, so a length shows the file was sent as built.
const sentAsBuilt = (response: Response) =>
  response.headers()['content-length'] !== undefined;

test(`GIVEN a browser that accepts Brotli
  WHEN the app is opened
  THEN its script and styles arrive as the ready-made Brotli files`, async ({
  page,
}) => {
  // Arrange: the browser's own list of accepted encodings, which includes Brotli over https

  // Act
  const files = await openAppFiles(page);

  // Assert
  for (const file of files) {
    expect(file.headers()['content-encoding']).toBe('br');
    expect(sentAsBuilt(file)).toBe(true);
  }
});

test(`GIVEN a browser that accepts only gzip
  WHEN the app is opened
  THEN its script and styles arrive as the ready-made gzip files`, async ({
  page,
}) => {
  // Arrange
  await page.setExtraHTTPHeaders({ 'Accept-Encoding': 'gzip' });

  // Act
  const files = await openAppFiles(page);

  // Assert
  for (const file of files) {
    expect(file.headers()['content-encoding']).toBe('gzip');
    expect(sentAsBuilt(file)).toBe(true);
  }
});

test(`GIVEN a browser that accepts no compression
  WHEN the app is opened
  THEN its script and styles arrive as plain files`, async ({ page }) => {
  // Arrange
  await page.setExtraHTTPHeaders({ 'Accept-Encoding': 'identity' });

  // Act
  const files = await openAppFiles(page);

  // Assert
  for (const file of files) {
    expect(file.headers()['content-encoding']).toBeUndefined();
  }
});
