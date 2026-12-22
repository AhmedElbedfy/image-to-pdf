#!/usr/bin/env node
// Checks the one-file portable build (npm run build:portable): every inline script and
// style is allowed by its SHA-256 hash in the page's CSP, nothing loads from another file,
// and no build placeholder was left behind.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'dist-portable/index.html';
const html = readFileSync(file, 'utf8');
const errors = [];
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)?.[1] ?? '';
const sha = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

const scripts = [...html.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
if (scripts.length !== 2) errors.push(`expected 2 inline scripts, found ${scripts.length}`);
if (styles.length !== 1) errors.push(`expected 1 inline style, found ${styles.length}`);
for (const s of [...scripts, ...styles]) if (!csp.includes(sha(s))) errors.push(`a block's hash is missing from the CSP: ${sha(s)}`);
if (/<script[^>]+src=/.test(html)) errors.push('a script still loads from a file');
if (/<link[^>]+rel="(stylesheet|manifest|modulepreload)"/.test(html)) errors.push('a stylesheet, manifest or preload link is left');
if (/__VITE_|%[A-Z_]+%/.test(html)) errors.push('a build placeholder was left in the page');
if (!csp.startsWith("default-src 'none'")) errors.push('the CSP should start from default-src none');

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ Portable file is self-contained (${Math.round(html.length / 1024)} KB, ${scripts.length} scripts, CSP hashes match)`);
