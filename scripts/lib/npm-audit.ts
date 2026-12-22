import { execFileSync } from 'node:child_process';

export const blockingSeverities = new Set(['high', 'critical']);

export type Fix =
  boolean | { name: string; version: string; isSemVerMajor: boolean };

interface Advisory {
  url: string;
  severity: string;
  name: string;
  title: string;
}

export interface AuditReport {
  vulnerabilities?: Record<
    string,
    { via: (Advisory | string)[]; nodes?: string[]; fixAvailable?: Fix }
  >;
  error?: { summary?: string };
}

export interface Vulnerability {
  id: string;
  severity: string;
  packageName: string;
  title: string;
}

function vulnerabilityId(url: string): string {
  return url.split('/').pop() ?? url;
}

export function listVulnerabilities(report: AuditReport): Vulnerability[] {
  const vulnerabilities = new Map<string, Vulnerability>();
  for (const library of Object.values(report.vulnerabilities ?? {})) {
    for (const via of library.via) {
      // Reason: npm audit also lists every package that only pulls in a flagged package, as an entry that names a package, not a vulnerability, so it is skipped.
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
