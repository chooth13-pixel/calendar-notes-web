import { describe, expect, it } from 'vitest';
import { judge, type AllowEntry } from '../audit-check.ts';
import type { Vulnerability } from '../lib/npm-audit.ts';

const allowList: AllowEntry[] = [
  { id: 'GHSA-aaaa-bbbb-cccc', reason: 'No fix yet.', until: '2026-12-18' },
];

function vulnerability(id: string, severity: string): Vulnerability {
  return { id, severity, packageName: 'some-lib', title: 'A problem' };
}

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
    `GIVEN a high vulnerability on the allow list
      WHEN it is judged $when its end date
      THEN it $then`,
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
    `GIVEN a %s vulnerability not on the allow list
      WHEN it is judged
      THEN it blocks`,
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
    `GIVEN a %s vulnerability
      WHEN it is judged
      THEN it is only shown`,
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
