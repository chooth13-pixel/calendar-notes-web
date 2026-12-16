// Library security scan with an allow list.
//
// Runs "npm audit", then lists each vulnerability once, with its severity and package. A high or critical vulnerability fails the run, unless audit-allow.json lists its ID with an end date ("until") that hasn't passed. Lower vulnerabilities are only shown. Allow list entries that no longer show up in the audit are ignored.
//
// Run it with "npm run audit", so npm tells it where npm itself is.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const blockingSeverities = new Set(['high', 'critical']);

// The vulnerability ID is the last part of its link, such as "GHSA-xxxx-xxxx-xxxx".
export function vulnerabilityId(url) {
  return url.split('/').pop();
}

// One entry per vulnerability.
// Reason: npm audit also lists every package that only pulls in a flagged package; those entries name a package, not a vulnerability, so they are skipped.
export function listVulnerabilities(report) {
  const vulnerabilities = new Map();
  for (const vulnerability of Object.values(report.vulnerabilities ?? {})) {
    for (const via of vulnerability.via) {
      if (typeof via === 'object') {
        const id = vulnerabilityId(via.url);
        vulnerabilities.set(id, {
          id,
          severity: via.severity,
          packageName: via.name,
          title: via.title,
        });
      }
    }
  }
  return [...vulnerabilities.values()];
}

// Decides what a vulnerability does to the run: "blocks", "allowed" or "shown".
// Reason: "today" and "until" are dates written as YYYY-MM-DD, so they compare as text.
export function judge(vulnerability, allowList, today) {
  if (!blockingSeverities.has(vulnerability.severity)) {
    return { outcome: 'shown', note: 'shown only' };
  }
  const entry = allowList.find((item) => item.id === vulnerability.id);
  if (!entry) {
    return { outcome: 'blocks', note: 'blocks the run: not on the allow list' };
  }
  if (today > entry.until) {
    return {
      outcome: 'blocks',
      note: `blocks the run: allow list entry ended ${entry.until}`,
    };
  }
  return {
    outcome: 'allowed',
    note: `allowed until ${entry.until}: ${entry.reason}`,
  };
}

// Runs npm audit and returns its report.
// Reason: npm audit exits with an error when it finds anything, so the report is read from the error as well.
function getAuditReport() {
  const npm = process.env.npm_execpath;
  if (!npm) {
    throw new Error('Run this script with "npm run audit".');
  }
  try {
    return JSON.parse(
      execFileSync(process.execPath, [npm, 'audit', '--json'], {
        encoding: 'utf8',
      }),
    );
  } catch (error) {
    if (!error.stdout) throw error;
    return JSON.parse(error.stdout);
  }
}

function main() {
  const report = getAuditReport();
  if (report.error) {
    throw new Error(
      `npm audit failed: ${report.error.summary ?? JSON.stringify(report.error)}`,
    );
  }
  const allowList = JSON.parse(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Reason: the path is fixed, the allow list next to this repo's package.json.
    readFileSync(new URL('../audit-allow.json', import.meta.url), 'utf8'),
  );
  const today = new Date().toISOString().slice(0, 10);
  const results = listVulnerabilities(report).map((vulnerability) => ({
    vulnerability,
    ...judge(vulnerability, allowList, today),
  }));
  for (const { vulnerability, note } of results) {
    console.log(
      `${vulnerability.severity} ${vulnerability.packageName} ${vulnerability.id} ${vulnerability.title}\n  ${note}`,
    );
  }
  const blocking = results.filter(
    (result) => result.outcome === 'blocks',
  ).length;
  console.log(
    `${results.length} vulnerabilities found, ${blocking} block the run.`,
  );
  process.exitCode = blocking > 0 ? 1 : 0;
}

// Reason: the check starts only when this file is run, not when the unit tests import its functions.
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main();
}
