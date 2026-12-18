/* eslint-disable security/detect-non-literal-fs-filename -- Reason: every path is inside the test's own temporary folder. */

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { exceptions } from '../exceptions.ts';

function entry(finding: string, action: string) {
  return {
    finding,
    severity: 'HIGH',
    packages: ['some-lib@1.0.0'],
    files: ['node_modules/some-lib'],
    fixed_in: [],
    impact: 'Crash',
    risk: 'Local only',
    action,
    reason: `Reason for ${finding}.`,
    justification: '',
    until: '2027-01-17',
    reviewed: '2026-12-18',
  };
}

function repoWith(
  findings: ReturnType<typeof entry>[],
  allowListText = '[]\n',
): string {
  const folder = mkdtempSync(join(tmpdir(), 'exceptions-'));
  mkdirSync(join(folder, 'security'));
  writeFileSync(
    join(folder, 'security', 'exceptions.yaml'),
    stringify({
      dependencies: [{ dependency: 'some-lib', version: '1.0.0', findings }],
    }),
  );
  writeFileSync(join(folder, 'audit-allow.json'), allowListText);
  return folder;
}

const rootOf = (folder: string) => pathToFileURL(`${folder}/`);

const allowListOf = (folder: string) =>
  JSON.parse(readFileSync(join(folder, 'audit-allow.json'), 'utf8'));

describe('exceptions', () => {
  it(`GIVEN an accepted entry in the decisions file
      WHEN the generator runs
      THEN the allow list has an entry for its finding
      AND its reason and end date`, () => {
    // Arrange
    const folder = repoWith([entry('GHSA-1', 'accept')]);

    // Act
    exceptions([], rootOf(folder));

    // Assert
    expect(allowListOf(folder)).toEqual([
      { id: 'GHSA-1', reason: 'Reason for GHSA-1.', until: '2027-01-17' },
    ]);
  });

  it(`GIVEN entries decided upgrade, fix, replace and mitigate
      WHEN the generator runs
      THEN the allow list is empty`, () => {
    // Arrange
    const folder = repoWith([
      entry('GHSA-1', 'upgrade'),
      entry('GHSA-2', 'fix'),
      entry('GHSA-3', 'replace'),
      entry('GHSA-4', 'mitigate'),
    ]);

    // Act
    exceptions([], rootOf(folder));

    // Assert
    expect(allowListOf(folder)).toEqual([]);
  });

  it(`GIVEN an allow list that doesn't match the decisions file
      WHEN the check runs
      THEN it fails
      AND saying how to write the allow list
      AND the allow list is left as it was`, () => {
    // Arrange
    const folder = repoWith([entry('GHSA-1', 'accept')], '[]\n');

    // Act
    const result = exceptions(['--check'], rootOf(folder));

    // Assert
    expect(result.passed).toBe(false);
    expect(result.message).toContain(
      'Run "npm run exceptions", and commit the file it writes.',
    );
    expect(readFileSync(join(folder, 'audit-allow.json'), 'utf8')).toBe('[]\n');
  });
});
