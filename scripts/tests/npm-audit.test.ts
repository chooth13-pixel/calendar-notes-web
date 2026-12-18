import { describe, expect, it } from 'vitest';
import { listVulnerabilities, type AuditReport } from '../lib/npm-audit.ts';

describe('listVulnerabilities', () => {
  it(`GIVEN a report where other packages pull a vulnerable one in
    WHEN it is read
    THEN each vulnerability is listed once
    AND its ID is the end of its advisory link`, () => {
    // Arrange
    const advisory = {
      url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      severity: 'high',
      name: 'some-lib',
      title: 'A problem',
    };
    const report: AuditReport = {
      vulnerabilities: {
        'some-lib': { via: [advisory] },
        'other-lib': { via: ['some-lib', advisory] },
        'top-lib': { via: ['other-lib'] },
      },
    };

    // Act
    const found = listVulnerabilities(report);

    // Assert
    expect(found).toEqual([
      {
        id: 'GHSA-aaaa-bbbb-cccc',
        severity: 'high',
        packageName: 'some-lib',
        title: 'A problem',
      },
    ]);
  });

  it(`GIVEN a clean report
    WHEN it is read
    THEN it lists nothing`, () => {
    // Arrange
    const report: AuditReport = { vulnerabilities: {} };

    // Act
    const found = listVulnerabilities(report);

    // Assert
    expect(found).toEqual([]);
  });
});
