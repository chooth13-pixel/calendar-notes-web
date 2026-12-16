/* eslint-disable security/detect-non-literal-fs-filename -- Reason: every path is a temporary folder this test makes. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { changedPages } from '../docs-check.js';

const folders = [];

function folderWith(pages) {
  const folder = mkdtempSync(join(tmpdir(), 'docs-check-test-'));
  folders.push(folder);
  for (const [path, text] of Object.entries(pages)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  return folder;
}

afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

describe('changedPages', () => {
  it(`GIVEN a committed reference the same as a fresh build
    WHEN they are compared
    THEN no page is listed`, () => {
    // Arrange
    const pages = { 'README.md': 'index', 'dates/shift/README.md': 'shift' };
    const committed = folderWith(pages);
    const fresh = folderWith(pages);

    // Act
    const changes = changedPages(committed, fresh);

    // Assert
    expect(changes).toEqual([]);
  });

  it(`GIVEN a page whose text differs, a page only in the fresh build and a page only in the committed reference
    WHEN they are compared
    THEN each is listed with its change, sorted by path`, () => {
    // Arrange
    const committed = folderWith({
      'README.md': 'old index',
      'old/README.md': 'removed',
    });
    const fresh = folderWith({
      'README.md': 'new index',
      'dates/shift/README.md': 'shift',
    });

    // Act
    const changes = changedPages(committed, fresh);

    // Assert
    expect(changes).toEqual([
      { path: 'README.md', change: 'differs' },
      { path: 'dates/shift/README.md', change: 'missing' },
      { path: 'old/README.md', change: 'left over' },
    ]);
  });

  it(`GIVEN no committed reference
    WHEN it is compared with a fresh build
    THEN every fresh page is listed as missing`, () => {
    // Arrange
    const committed = join(tmpdir(), 'docs-check-test-no-such-folder');
    const fresh = folderWith({ 'README.md': 'index' });

    // Act
    const changes = changedPages(committed, fresh);

    // Assert
    expect(changes).toEqual([{ path: 'README.md', change: 'missing' }]);
  });
});
