// Reason: run it through "npm run audit", so npm tells it where npm itself is.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditReport,
  blockingSeverities,
  listVulnerabilities,
  type Vulnerability,
} from './lib/npm-audit.ts';

export interface AllowEntry {
  id: string;
  reason: string;
  until: string;
}

export interface Judgement {
  outcome: 'blocks' | 'allowed' | 'shown';
  note: string;
}

export function judge(
  vulnerability: Vulnerability,
  allowList: AllowEntry[],
  today: string,
): Judgement {
  if (!blockingSeverities.has(vulnerability.severity)) {
    return { outcome: 'shown', note: 'shown only' };
  }
  const entry = allowList.find((item) => item.id === vulnerability.id);
  if (!entry) {
    return { outcome: 'blocks', note: 'blocks the run: not on the allow list' };
  }
  // Reason: "today" and "until" are dates written as YYYY-MM-DD, so they compare as text.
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

function main() {
  const report = auditReport('audit');
  const allowList = JSON.parse(
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- Reason: the path is fixed, the allow list next to this repo's package.json.
    readFileSync(new URL('../audit-allow.json', import.meta.url), 'utf8'),
  ) as AllowEntry[];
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
