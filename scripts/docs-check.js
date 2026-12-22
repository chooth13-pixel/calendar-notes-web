/* eslint-disable security/detect-non-literal-fs-filename -- Reason: every path is the repo's own reference/ folder or a temporary folder this script makes. */

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const listFiles = (folder) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    : [];

export function changedPages(committed, fresh) {
  const committedFiles = new Set(listFiles(committed));
  const freshFiles = new Set(listFiles(fresh));
  const changes = [];
  for (const path of freshFiles) {
    if (!committedFiles.has(path)) changes.push({ path, change: 'missing' });
    else if (
      readFileSync(join(committed, path), 'utf8') !==
      readFileSync(join(fresh, path), 'utf8')
    )
      changes.push({ path, change: 'differs' });
  }
  for (const path of committedFiles) {
    if (!freshFiles.has(path)) changes.push({ path, change: 'left over' });
  }
  return changes.sort((a, b) => (a.path < b.path ? -1 : 1));
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const fresh = mkdtempSync(join(tmpdir(), 'code-reference-'));
  try {
    try {
      execFileSync(
        process.execPath,
        [join(root, 'node_modules/typedoc/bin/typedoc'), '--out', fresh],
        {
          cwd: root,
          stdio: 'inherit',
        },
      );
    } catch {
      console.error(
        'ERROR: the code reference build failed; fix the warnings above.',
      );
      process.exitCode = 1;
      return;
    }
    const changes = changedPages(join(root, 'reference'), fresh);
    if (changes.length > 0) {
      console.error('ERROR: the code reference is out of date:');
      for (const { path, change } of changes) {
        console.error(`  ${path} (${change})`);
      }
      console.error('Rebuild it with "npm run docs" and commit reference/.');
      process.exitCode = 1;
      return;
    }
    console.log('The code reference is up to date.');
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main();
}
