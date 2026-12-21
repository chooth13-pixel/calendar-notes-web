// Scan review of the npm libraries.
//
// Finds the high and critical vulnerabilities with npm audit, which never reads audit-allow.json, and updates the decisions file, security/exceptions.yaml, for a person to decide on each one:
// - upgrade
// - fix
// - replace
// - mitigate
// - mark it not affected
// - accept it for now
//
//   Decisions file: security/exceptions.yaml, grouped by dependency (an npm library), one entry per finding. A new finding is added as an undecided draft. A decided one keeps its decision, unless its packages changed, which makes it undecided again, keeping its reason. A finding that is gone is dropped.
//   Summary:        the entries added, reopened and dropped, and how many are kept and still undecided.
//
// Run it with "npm run scan-review", so npm tells it where npm itself is. It commits nothing.

/* eslint-disable security/detect-non-literal-fs-filename -- Reason: every path is this repo's own package-lock.json or a file in its security/ folder. */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, parse } from 'yaml';
import {
  auditReport,
  blockingSeverities,
  listVulnerabilities,
  type AuditReport,
  type Fix,
} from './lib/npm-audit.ts';

/** The parts of package-lock.json the review reads: each installed library's version, by where it is installed. */
export interface Lock {
  packages?: Record<string, { version?: string }>;
}

interface Finding {
  finding: string;
  title: string;
  severity: string;
  packages: string[];
  files: string[];
  fixed_in: string[];
}

interface Decision {
  impact: string;
  risk: string;
  action: string;
  reason: string;
  justification: string;
  until: string;
  reviewed: string;
}

type Entry = Finding & Decision;

interface Dependency<T> {
  dependency: string;
  version: string;
  findings: T[];
}

type Status = 'added' | 'kept' | 'reopened' | 'dropped';

interface Merged {
  dependencies: Dependency<Entry>[];
  changes: { status: Status; name: string }[];
  kept: number;
  undecided: number;
}

const draft: Decision = {
  impact: '',
  risk: '',
  action: 'undecided',
  reason: '',
  justification: '',
  until: '',
  reviewed: '',
};

const decisionsGuide = [
  ' The scan review decisions: one entry per high or critical finding, grouped by dependency. npm run scan-review adds and drops entries and fills in the scan fields; a person fills in the decision fields; npm run exceptions then writes audit-allow.json from the decided entries.',
  '',
  ' Scan fields:',
  ' dependency: the npm library. version: its installed versions.',
  ' finding: the ID of the advisory, such as GHSA-fc5q-39xc-vjpf.',
  ' title: what the advisory is, as npm audit names it.',
  ' severity: HIGH or CRITICAL, as npm audit rates it.',
  ' packages: the library at each installed version, such as picomatch@4.0.2. When these change, a decided entry becomes undecided again.',
  ' files: where the library is installed, such as node_modules/picomatch.',
  ' fixed_in: the fix npm audit offers: a library version to upgrade to, marked (major) for a breaking one, or npm audit fix; empty when none exists yet.',
  '',
  ' Decision fields:',
  ' impact: what the finding could do here, such as a build hanging.',
  ' risk: how likely and how bad that is here, such as reached only by build tools.',
  ' action: undecided, upgrade, fix, replace, mitigate, not-affected or accept. accept writes an entry in audit-allow.json; the others, not-affected included, write no exception, as npm audit has no "not affected" file, so the audit still stops on the finding.',
  ' reason: why the action fits. It becomes the reason of the allow list entry.',
  ' justification: for not-affected only, an OpenVEX justification, such as vulnerable_code_not_in_execute_path.',
  ' until: for accept only, the date the allow list entry ends, after which the audit stops on the finding again.',
  ' reviewed: the date the decision was last reviewed.',
].join('\n');

const unique = (values: string[]) => [...new Set(values)].sort();

// The fix npm audit offers for a library, as a list: "<library>@<version>" to upgrade to, marked "(major)" for a breaking upgrade, "npm audit fix" when a plain update fixes it, or nothing.
function fixedIn(fixAvailable: Fix | undefined): string[] {
  if (fixAvailable === true) return ['npm audit fix'];
  if (!fixAvailable) return [];
  const major = fixAvailable.isSemVerMajor ? ' (major)' : '';
  return [`${fixAvailable.name}@${fixAvailable.version}${major}`];
}

// Today's high and critical findings from an npm audit report, in the decisions file's layout: one dependency per vulnerable library, one entry per finding, each with:
// - its title
// - the library's installed versions from the lock file
// - where they are installed
// - the severity
// - the fix npm audit offers
// - no decisions yet
function currentFindings(
  report: AuditReport,
  lock: Lock,
): Dependency<Finding>[] {
  const byLibrary = new Map<string, Finding[]>();
  const libraries = new Map(Object.entries(report.vulnerabilities ?? {}));
  const installed = new Map(Object.entries(lock.packages ?? {}));
  for (const vulnerability of listVulnerabilities(report)) {
    if (!blockingSeverities.has(vulnerability.severity)) continue;
    const library = libraries.get(vulnerability.packageName);
    const nodes = unique(library?.nodes ?? []);
    const packages = unique(
      nodes.flatMap((node) => {
        const version = installed.get(node)?.version;
        return version ? [`${vulnerability.packageName}@${version}`] : [];
      }),
    );
    const findings = byLibrary.get(vulnerability.packageName) ?? [];
    findings.push({
      finding: vulnerability.id,
      title: vulnerability.title,
      severity: vulnerability.severity.toUpperCase(),
      packages,
      files: nodes,
      fixed_in: fixedIn(library?.fixAvailable),
    });
    byLibrary.set(vulnerability.packageName, findings);
  }
  return [...byLibrary.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dependency, findings]) => ({
      dependency,
      version: unique(
        findings.flatMap((entry) =>
          entry.packages.map((name) => name.split('@').pop() ?? ''),
        ),
      ).join(', '),
      findings: findings.sort((a, b) => a.finding.localeCompare(b.finding)),
    }));
}

const sameList = (a: string[] = [], b: string[] = []) =>
  [...a].sort().join(',') === [...b].sort().join(',');

// The decision fields of an entry from the previous decisions file, with any missing one empty.
function decisionOf(previous: Partial<Entry>): Decision {
  const { impact, risk, action, reason, justification, until, reviewed } = {
    ...draft,
    ...previous,
  };
  return { impact, risk, action, reason, justification, until, reviewed };
}

// One entry with its decision from the previous decisions file, and its status: "added" (a new undecided entry), "kept", or "reopened" (undecided again, as its packages changed, keeping its reason).
function decide(
  entry: Finding,
  previous: Partial<Entry> | undefined,
): { entry: Entry; status: Status } {
  if (!previous) return { entry: { ...entry, ...draft }, status: 'added' };
  const decision = decisionOf(previous);
  if (
    previous.action !== 'undecided' &&
    !sameList(previous.packages, entry.packages)
  ) {
    return {
      entry: { ...entry, ...decision, action: 'undecided' },
      status: 'reopened',
    };
  }
  return { entry: { ...entry, ...decision }, status: 'kept' };
}

// Gives today's findings their decisions from the previous decisions file's dependencies. Returns the merged dependencies, and the changes: each entry added, reopened or dropped, as { status, name }, and how many are kept and still undecided.
function mergeDecisions(
  today: Dependency<Finding>[],
  previous: Dependency<Partial<Entry>>[],
): Merged {
  const earlier = new Map<string, Partial<Entry>>(
    previous.flatMap((dependency) =>
      (dependency.findings ?? []).map((entry): [string, Partial<Entry>] => [
        `${dependency.dependency} ${entry.finding}`,
        entry,
      ]),
    ),
  );
  const changes: Merged['changes'] = [];
  let kept = 0;
  const dependencies = today.map((dependency) => ({
    ...dependency,
    findings: dependency.findings.map((entry) => {
      const name = `${dependency.dependency} ${entry.finding}`;
      const { entry: merged, status } = decide(entry, earlier.get(name));
      earlier.delete(name);
      if (status === 'kept') kept += 1;
      else changes.push({ status, name });
      return merged;
    }),
  }));
  for (const name of earlier.keys()) changes.push({ status: 'dropped', name });
  const undecided = dependencies
    .flatMap((dependency) => dependency.findings)
    .filter((entry) => entry.action === 'undecided').length;
  return { dependencies, changes, kept, undecided };
}

// The summary lines a review prints: each entry dropped, added or reopened, as "<status> <dependency> <finding>", then "<n> kept, <m> undecided".
function summary({ changes, kept, undecided }: Merged): string[] {
  const order: Status[] = ['dropped', 'added', 'reopened'];
  return [
    ...order.flatMap((status) =>
      changes
        .filter((change) => change.status === status)
        .map((change) => `${change.status} ${change.name}`),
    ),
    `${kept} kept, ${undecided} undecided`,
  ];
}

// The decisions file's text, with its guide as the head comment.
function decisionsText(dependencies: Dependency<Entry>[]): string {
  const document = new Document({ dependencies });
  document.commentBefore = decisionsGuide;
  return document.toString();
}

/**
 * A scan review: gives today's high and critical findings, from an npm audit report and the lock file, their decisions from the previous decisions file's text, which is empty before the first review.
 * Returns the new decisions file's text, and the summary lines to print.
 */
export function review(
  report: AuditReport,
  lock: Lock,
  previousText: string,
): { text: string; lines: string[] } {
  const previous: Dependency<Partial<Entry>>[] =
    parse(previousText)?.dependencies ?? [];
  const merged = mergeDecisions(currentFindings(report, lock), previous);
  return { text: decisionsText(merged.dependencies), lines: summary(merged) };
}

function main() {
  const root = new URL('../', import.meta.url);
  const decisionsFile = new URL('security/exceptions.yaml', root);
  const report = auditReport('scan-review');
  mkdirSync(new URL('security/', root), { recursive: true });
  const lock = JSON.parse(
    readFileSync(new URL('package-lock.json', root), 'utf8'),
  ) as Lock;
  const previousText = existsSync(decisionsFile)
    ? readFileSync(decisionsFile, 'utf8')
    : '';
  const { text, lines } = review(report, lock, previousText);
  for (const line of lines) console.log(line);
  writeFileSync(decisionsFile, text);
  console.log('Updated security/exceptions.yaml.');
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main();
}
