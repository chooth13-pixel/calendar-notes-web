import { describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';
import type { AuditReport } from '../lib/npm-audit.ts';
import { review, type Lock } from '../scan-review.ts';

function advisory(id: string) {
  return {
    url: `https://github.com/advisories/${id}`,
    severity: 'high',
    name: 'some-lib',
    title: 'A problem',
  };
}

function auditReport(
  ids: string[],
  nodes = ['node_modules/some-lib'],
): AuditReport {
  return {
    vulnerabilities: {
      'some-lib': {
        via: ids.map(advisory),
        nodes,
        fixAvailable: {
          name: 'top-lib',
          version: '2.0.0',
          isSemVerMajor: true,
        },
      },
    },
  };
}

const lock: Lock = {
  packages: {
    'node_modules/some-lib': { version: '1.0.0' },
    'node_modules/other-lib/node_modules/some-lib': { version: '1.2.0' },
  },
};

const accepted = {
  impact: 'Crash',
  risk: 'Local only',
  action: 'accept',
  reason: 'Only build tools reach it.',
  justification: '',
  until: '2027-01-17',
  reviewed: '2026-12-18',
};

function decided(id: string, version = '1.0.0') {
  return {
    finding: id,
    severity: 'HIGH',
    packages: [`some-lib@${version}`],
    files: ['node_modules/some-lib'],
    fixed_in: [],
    ...accepted,
  };
}

function decisionsFile(...findings: ReturnType<typeof decided>[]) {
  return stringify({
    dependencies: [{ dependency: 'some-lib', version: '1.0.0', findings }],
  });
}

function entries(text: string): Record<string, unknown>[] {
  return parse(text).dependencies[0].findings;
}

describe('review', () => {
  describe('decisions file entries', () => {
    it(`GIVEN a high finding in a library installed in two places
      WHEN the review runs
      THEN the library has one entry for the finding
      AND it names both installed versions
      AND where they are installed
      AND the severity
      AND the fix npm audit offers`, () => {
      // Arrange
      const report = auditReport(
        ['GHSA-aaaa-bbbb-cccc'],
        [
          'node_modules/some-lib',
          'node_modules/other-lib/node_modules/some-lib',
        ],
      );

      // Act
      const { text } = review(report, lock, '');

      // Assert
      expect(parse(text).dependencies).toMatchObject([
        {
          dependency: 'some-lib',
          version: '1.0.0, 1.2.0',
          findings: [
            {
              finding: 'GHSA-aaaa-bbbb-cccc',
              severity: 'HIGH',
              packages: ['some-lib@1.0.0', 'some-lib@1.2.0'],
              files: [
                'node_modules/other-lib/node_modules/some-lib',
                'node_modules/some-lib',
              ],
              fixed_in: ['top-lib@2.0.0 (major)'],
            },
          ],
        },
      ]);
    });

    it(`GIVEN a high finding with a title
      WHEN the review runs
      THEN the finding's entry has its title, right after its ID`, () => {
      // Arrange
      const report = auditReport(['GHSA-1']);

      // Act
      const { text } = review(report, lock, '');

      // Assert
      const [finding, title] = Object.entries(entries(text)[0]);
      expect([finding, title]).toEqual([
        ['finding', 'GHSA-1'],
        ['title', 'A problem'],
      ]);
    });

    it(`GIVEN no decisions file yet
      WHEN the review runs
      AND finds a finding
      THEN its entry is undecided
      AND its impact, risk and reason are empty`, () => {
      // Arrange
      const report = auditReport(['GHSA-1']);

      // Act
      const { text } = review(report, lock, '');

      // Assert
      expect(entries(text)[0]).toMatchObject({
        action: 'undecided',
        impact: '',
        risk: '',
        reason: '',
      });
    });

    it(`GIVEN a decisions file with one decided entry
      WHEN the review runs
      AND the finding is still found in the same package
      THEN the entry keeps its impact, risk, action, reason, end date and review date`, () => {
      // Arrange
      const previous = decisionsFile(decided('GHSA-1'));

      // Act
      const { text } = review(auditReport(['GHSA-1']), lock, previous);

      // Assert
      expect(entries(text)[0]).toMatchObject(accepted);
    });

    it(`GIVEN a decisions file with one decided entry
      WHEN the review runs
      AND finds a new finding too
      THEN the new finding is added as an undecided entry`, () => {
      // Arrange
      const previous = decisionsFile(decided('GHSA-1'));

      // Act
      const { text } = review(
        auditReport(['GHSA-1', 'GHSA-2']),
        lock,
        previous,
      );

      // Assert
      expect(entries(text)[1]).toMatchObject({
        finding: 'GHSA-2',
        action: 'undecided',
      });
    });

    it(`GIVEN a decisions file with one decided entry
      WHEN the review runs
      AND the decided entry's finding is gone
      THEN the entry is dropped`, () => {
      // Arrange
      const previous = decisionsFile(decided('GHSA-1'));

      // Act
      const { text } = review(auditReport(['GHSA-2']), lock, previous);

      // Assert
      expect(entries(text).map((entry) => entry.finding)).toEqual(['GHSA-2']);
    });

    it(`GIVEN a decisions file with one decided entry
      WHEN the review runs
      AND the finding's package has a new version
      THEN the entry is undecided again
      AND it keeps its earlier reason`, () => {
      // Arrange
      const previous = decisionsFile(decided('GHSA-1', '0.9.0'));

      // Act
      const { text } = review(auditReport(['GHSA-1']), lock, previous);

      // Assert
      expect(entries(text)[0]).toMatchObject({
        action: 'undecided',
        reason: 'Only build tools reach it.',
      });
    });

    it(`GIVEN no decisions file yet
      WHEN the review runs
      THEN the decisions file opens with the guide`, () => {
      // Arrange
      const report = auditReport(['GHSA-1']);

      // Act
      const { text } = review(report, lock, '');

      // Assert
      expect(text.startsWith('# The scan review decisions:')).toBe(true);
    });
  });

  describe('summary', () => {
    it(`GIVEN a decisions file with three decided entries
      WHEN the review runs
      AND finds one in the same package, one in a new version, a new one, and not the third
      THEN the summary names the dropped, added and reopened entries
      AND how many are kept and still undecided`, () => {
      // Arrange
      const previous = decisionsFile(
        decided('GHSA-1'),
        decided('GHSA-2', '0.9.0'),
        decided('GHSA-3'),
      );
      const report = auditReport(['GHSA-1', 'GHSA-2', 'GHSA-4']);

      // Act
      const { lines } = review(report, lock, previous);

      // Assert
      expect(lines).toEqual([
        'dropped some-lib GHSA-3',
        'added some-lib GHSA-4',
        'reopened some-lib GHSA-2',
        '1 kept, 2 undecided',
      ]);
    });
  });
});
