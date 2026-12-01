import { describe, expect, it } from 'vitest';
import { vulnerabilityId, judge, listVulnerabilities } from '../audit-check.js';

const allowList = [
  { id: 'GHSA-aaaa-bbbb-cccc', reason: 'No fix yet.', until: '2026-12-18' },
];

function vulnerability(id, severity) {
  return { id, severity, packageName: 'some-lib', title: 'A problem' };
}

describe('vulnerabilityId', () => {
  it('given an advisory link, when its ID is read, then it is the end of the link', () => {
    // Arrange
    const link = 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc';

    // Act
    const id = vulnerabilityId(link);

    // Assert
    expect(id).toBe('GHSA-aaaa-bbbb-cccc');
  });
});

describe('listVulnerabilities', () => {
  it('given a report where other packages pull a vulnerable one in, when it is read, then each vulnerability is listed once', () => {
    // Arrange
    const advisory = {
      url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
      severity: 'high',
      name: 'some-lib',
      title: 'A problem',
    };
    const report = {
      vulnerabilities: {
        'some-lib': { via: [advisory] },
        'other-lib': { via: ['some-lib', advisory] },
        'top-lib': { via: ['other-lib'] },
      },
    };

    // Act
    const found = listVulnerabilities(report);

    // Assert
    expect(found).toEqual([vulnerability('GHSA-aaaa-bbbb-cccc', 'high')]);
  });

  it('given a clean report, when it is read, then it lists nothing', () => {
    // Arrange
    const report = { vulnerabilities: {} };

    // Act
    const found = listVulnerabilities(report);

    // Assert
    expect(found).toEqual([]);
  });
});

describe('judge', () => {
  it.each([
    {
      when: 'before',
      today: '2026-11-18',
      expected: 'allowed',
      then: 'is allowed',
    },
    {
      when: 'on',
      today: '2026-12-18',
      expected: 'allowed',
      then: 'is still allowed',
    },
    { when: 'after', today: '2026-12-19', expected: 'blocks', then: 'blocks' },
  ])(
    'given a high vulnerability on the allow list, when it is judged $when its end date, then it $then',
    ({ today, expected }) => {
      // Arrange
      const found = vulnerability('GHSA-aaaa-bbbb-cccc', 'high');

      // Act
      const { outcome } = judge(found, allowList, today);

      // Assert
      expect(outcome).toBe(expected);
    },
  );

  it.each(['high', 'critical'])(
    'given a %s vulnerability not on the allow list, when it is judged, then it blocks',
    (severity) => {
      // Arrange
      const found = vulnerability('GHSA-dddd-eeee-ffff', severity);

      // Act
      const { outcome } = judge(found, allowList, '2026-11-18');

      // Assert
      expect(outcome).toBe('blocks');
    },
  );

  it.each(['moderate', 'low'])(
    'given a %s vulnerability, when it is judged, then it is only shown',
    (severity) => {
      // Arrange
      const found = vulnerability('GHSA-dddd-eeee-ffff', severity);

      // Act
      const { outcome } = judge(found, [], '2026-11-18');

      // Assert
      expect(outcome).toBe('shown');
    },
  );
});
