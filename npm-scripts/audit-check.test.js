import { describe, expect, it } from 'vitest';
import { vulnerabilityId, judge, listVulnerabilities } from './audit-check.js';

const allowList = [
  { id: 'GHSA-aaaa-bbbb-cccc', reason: 'No fix yet.', until: '2026-12-18' },
];

function vulnerability(id, severity) {
  return { id, severity, packageName: 'some-lib', title: 'A problem' };
}

describe('vulnerabilityId', () => {
  it('takes the ID from the end of the link', () => {
    expect(
      vulnerabilityId('https://github.com/advisories/GHSA-aaaa-bbbb-cccc'),
    ).toBe('GHSA-aaaa-bbbb-cccc');
  });
});

describe('listVulnerabilities', () => {
  it('lists each vulnerability once and skips packages that only pull one in', () => {
    const report = {
      vulnerabilities: {
        'some-lib': {
          via: [
            {
              url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
              severity: 'high',
              name: 'some-lib',
              title: 'A problem',
            },
          ],
        },
        'other-lib': {
          via: [
            'some-lib',
            {
              url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc',
              severity: 'high',
              name: 'some-lib',
              title: 'A problem',
            },
          ],
        },
        'top-lib': { via: ['other-lib'] },
      },
    };
    expect(listVulnerabilities(report)).toEqual([
      vulnerability('GHSA-aaaa-bbbb-cccc', 'high'),
    ]);
  });

  it('finds nothing in a clean report', () => {
    expect(listVulnerabilities({ vulnerabilities: {} })).toEqual([]);
  });
});

describe('judge', () => {
  it('allows a high vulnerability on the list before its end date', () => {
    expect(
      judge(
        vulnerability('GHSA-aaaa-bbbb-cccc', 'high'),
        allowList,
        '2026-11-18',
      ).outcome,
    ).toBe('allowed');
  });

  it('still allows it on its end date', () => {
    expect(
      judge(
        vulnerability('GHSA-aaaa-bbbb-cccc', 'high'),
        allowList,
        '2026-12-18',
      ).outcome,
    ).toBe('allowed');
  });

  it('blocks it after its end date', () => {
    expect(
      judge(
        vulnerability('GHSA-aaaa-bbbb-cccc', 'high'),
        allowList,
        '2026-12-19',
      ).outcome,
    ).toBe('blocks');
  });

  it('blocks a high vulnerability that is not on the list', () => {
    expect(
      judge(
        vulnerability('GHSA-dddd-eeee-ffff', 'high'),
        allowList,
        '2026-11-18',
      ).outcome,
    ).toBe('blocks');
  });

  it('blocks a critical vulnerability that is not on the list', () => {
    expect(
      judge(
        vulnerability('GHSA-dddd-eeee-ffff', 'critical'),
        allowList,
        '2026-11-18',
      ).outcome,
    ).toBe('blocks');
  });

  it('only shows a moderate or low vulnerability', () => {
    expect(
      judge(vulnerability('GHSA-dddd-eeee-ffff', 'moderate'), [], '2026-11-18')
        .outcome,
    ).toBe('shown');
    expect(
      judge(vulnerability('GHSA-dddd-eeee-ffff', 'low'), [], '2026-11-18')
        .outcome,
    ).toBe('shown');
  });
});
