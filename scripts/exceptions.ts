// Scan exceptions from the decisions file.
//
// Writes the npm audit allow list, audit-allow.json, from the decisions file, security/exceptions.yaml, which "npm run scan-review" updates and a person fills in. Each entry decided accept becomes an allow list entry, with its reason and end date. Every other entry writes no exception, so the audit still stops on its finding: npm audit has no "not affected" file.
//
//   --check: writes nothing, and fails, naming how to fix it, when audit-allow.json doesn't match the decisions file. The pipeline and "npm run check" run it.
//
// Run it with "npm run exceptions", or "npm run exceptions -- --check".

/* eslint-disable security/detect-non-literal-fs-filename -- Reason: every path is this repo's own audit-allow.json or its security/exceptions.yaml. */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import type { AllowEntry } from './audit-check.ts';

/** The parts of a decisions file entry the allow list is written from. */
interface Decided {
  finding: string;
  action: string;
  reason: string;
  until: string;
}

interface Decisions {
  dependencies?: { findings?: Decided[] }[];
}

/**
 * Writes or checks the allow list of the repo in the given folder, from its decisions file.
 * Use it as: exceptions(['--check'], root) to check, or exceptions([], root) to write.
 * Returns whether it passed, and the message to print.
 */
export function exceptions(
  args: string[],
  root: URL,
): { passed: boolean; message: string } {
  const allowFile = new URL('audit-allow.json', root);
  const decisions = parse(
    readFileSync(new URL('security/exceptions.yaml', root), 'utf8'),
  ) as Decisions | null;
  const allowList: AllowEntry[] = (decisions?.dependencies ?? [])
    .flatMap((dependency) => dependency.findings ?? [])
    .filter((entry) => entry.action === 'accept')
    .map(({ finding, reason, until }) => ({ id: finding, reason, until }));
  const text = `${JSON.stringify(allowList, null, 2)}\n`;
  if (args.includes('--check')) {
    return readFileSync(allowFile, 'utf8') === text
      ? {
          passed: true,
          message: 'The scan exceptions match security/exceptions.yaml.',
        }
      : {
          passed: false,
          message: `audit-allow.json doesn't match security/exceptions.yaml, which gives:\n${text}Run "npm run exceptions", and commit the file it writes.`,
        };
  }
  writeFileSync(allowFile, text);
  return {
    passed: true,
    message: 'Wrote audit-allow.json from security/exceptions.yaml.',
  };
}

function main() {
  const { passed, message } = exceptions(
    process.argv.slice(2),
    new URL('../', import.meta.url),
  );
  if (passed) console.log(message);
  else console.error(message);
  process.exitCode = passed ? 0 : 1;
}

// Reason: the script starts only when this file is run, not when the unit tests import its function.
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main();
}
