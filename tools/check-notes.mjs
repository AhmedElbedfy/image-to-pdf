#!/usr/bin/env node
// Checks that the hand-written notes keep up with the code.
// 1. Every feature folder (and src/core) has a NOTES.md with a "Version stamp" line.
// 2. With a base branch (pull requests): a folder whose code changed must also have its NOTES.md changed.
// 3. The package version appears in CHANGELOG.md and docs/changelog.html.
// Usage: node tools/check-notes.mjs [base-ref]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const errors = [];
const folders = ['src/core', ...readdirSync(join(root, 'src/features')).map((f) => `src/features/${f}`)];

for (const folder of folders) {
  const notes = join(root, folder, 'NOTES.md');
  if (!existsSync(notes)) errors.push(`${folder}: NOTES.md is missing`);
  else if (!/^Version stamp: \d+\.\d+\.\d+ \(\d{4}-\d{2}-\d{2}\)$/m.test(readFileSync(notes, 'utf8'))) {
    errors.push(`${folder}/NOTES.md: needs a line like "Version stamp: 2.0.0 (2026-12-22)"`);
  }
}

const base = process.argv[2];
if (base) {
  const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  for (const folder of folders) {
    const code = changed.filter((f) => f.startsWith(`${folder}/`) && !f.endsWith('NOTES.md'));
    if (code.length && !changed.includes(`${folder}/NOTES.md`)) {
      errors.push(`${folder}: code changed (${code.join(', ')}) but NOTES.md did not. Update the notes and their version stamp.`);
    }
  }
}

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (!readFileSync(join(root, 'CHANGELOG.md'), 'utf8').includes(`## ${version}`)) errors.push(`CHANGELOG.md has no "## ${version}" entry`);
if (!readFileSync(join(root, 'docs/changelog.html'), 'utf8').includes(`id="v${version}"`)) errors.push(`docs/changelog.html has no entry for ${version}`);

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ Notes and changelog are up to date (${folders.length} folders, version ${version})`);
