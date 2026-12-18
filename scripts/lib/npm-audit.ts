// The npm audit steps shared by audit-check.ts and scan-review.ts: run npm audit, and list its vulnerabilities once each.

import { execFileSync } from 'node:child_process';

/** The severities that block a run: high and critical. */
export const blockingSeverities = new Set(['high', 'critical']);

/** The fix npm audit offers for a library: true when a plain update fixes it, or the library and version to upgrade to. */
export type Fix =
  boolean | { name: string; version: string; isSemVerMajor: boolean };

interface Advisory {
  url: string;
  severity: string;
  name: string;
  title: string;
}

/** The parts of an npm audit report the scripts read: each flagged library, by name. */
export interface AuditReport {
  vulnerabilities?: Record<
    string,
    { via: (Advisory | string)[]; nodes?: string[]; fixAvailable?: Fix }
  >;
  error?: { summary?: string };
}

/** One vulnerability: its advisory ID, such as "GHSA-xxxx-xxxx-xxxx", its severity, the library it is in, and its title. */
export interface Vulnerability {
  id: string;
  severity: string;
  packageName: string;
  title: string;
}

// The vulnerability ID is the last part of its link, such as "GHSA-xxxx-xxxx-xxxx".
function vulnerabilityId(url: string): string {
  return url.split('/').pop() ?? url;
}

/**
 * Lists each vulnerability in an npm audit report once for each library it is in.
 * Reason: npm audit also lists every package that only pulls in a flagged package; those entries name a package, not a vulnerability, so they are skipped.
 */
export function listVulnerabilities(report: AuditReport): Vulnerability[] {
  const vulnerabilities = new Map<string, Vulnerability>();
  for (const library of Object.values(report.vulnerabilities ?? {})) {
    for (const via of library.via) {
      if (typeof via === 'object') {
        const id = vulnerabilityId(via.url);
        vulnerabilities.set(`${via.name} ${id}`, {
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

// Runs npm audit and returns its output.
// Reason: npm audit exits with an error when it finds anything, so the report is read from the error as well.
function auditOutput(npm: string): string {
  try {
    return execFileSync(process.execPath, [npm, 'audit', '--json'], {
      encoding: 'utf8',
    });
  } catch (error) {
    const output = (error as { stdout?: string }).stdout;
    if (!output) throw error;
    return output;
  }
}

/**
 * Runs npm audit and returns its report. It fails when npm audit itself fails, or when the script was not run through npm, which tells it where npm is.
 * Use it as: auditReport('<npm script name>'), such as auditReport('audit').
 */
export function auditReport(script: string): AuditReport {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error(`Run this script with "npm run ${script}".`);
  const report = JSON.parse(auditOutput(npm)) as AuditReport;
  if (report.error) {
    throw new Error(
      `npm audit failed: ${report.error.summary ?? JSON.stringify(report.error)}`,
    );
  }
  return report;
}
