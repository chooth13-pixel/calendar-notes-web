import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from './event-store';

describe('schema version', () => {
  it(`GIVEN the app's version in package.json
    WHEN it is compared with SCHEMA_VERSION
    THEN SCHEMA_VERSION is its major.minor`, () => {
    // Arrange
    // Reason: Vitest runs from the repo root, where package.json lives.
    const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as {
      version: string;
    };

    // Act
    const majorMinor = packageJson.version.split('.').slice(0, 2).join('.');

    // Assert
    expect(SCHEMA_VERSION).toBe(majorMinor);
  });
});
