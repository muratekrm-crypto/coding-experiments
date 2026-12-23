/**
 * What a test depends on, as one number: its own text, everything it imports, however far down, and
 * every file it names to read. Two runs with the same number can only end the same way.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*(['"])([^'"\n]+)\1/g;
/** `new URL('../docs/x.md', import.meta.url)`, also with a template that begins with a folder. */
const READS = /new URL\(\s*(['"`])((?:(?!\1).)*)\1\s*,\s*import\.meta\.url\s*\)/g;
/** With one of these a test can depend on anything at all. */
const ANYTHING = new Set(['child_process', 'worker_threads', 'net', 'http', 'https', 'dgram', 'module', 'vm'].map((name) => `node:${name}`));

/** Every file below a folder, or the file itself. */
function below(path) {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

/** All files a test depends on, sorted. Null when nobody can say. */
export function dependsOn(test) {
  const seen = new Set();
  const read = new Set();
  const open = [resolve(test)];
  while (open.length > 0) {
    const file = open.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.(ts|mjs|js)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    let files = false;
    for (const [, , from] of text.matchAll(IMPORT)) {
      if (from.startsWith('.')) {
        const path = resolve(dirname(file), from.replace(/\?.*$/, ''));
        if (!existsSync(path)) return null;
        open.push(path);
      } else if (ANYTHING.has(from) || from === 'vite') return null;
      else if (from === 'node:fs' || from === 'node:fs/promises') files = true;
    }
    if (!files) continue;
    const named = [...text.matchAll(READS)].map(([, , path]) => path);
    // It opens files and doesn't say which.
    if (named.length === 0) return null;
    for (const path of named) {
      const fixed = path.split('${')[0];
      const place = resolve(dirname(file), fixed === path || fixed.endsWith('/') ? fixed : dirname(fixed));
      // "Somewhere in the project" is as good as nothing.
      if (file.startsWith(`${place}/`)) return null;
      for (const one of below(place)) read.add(one);
    }
  }
  return [...new Set([...seen, ...read])].sort();
}

/** The number, or null when the test has to run every time. `extra`: whatever else may change the result. */
export function numberOf(test, root, extra = '') {
  const files = dependsOn(test);
  if (files === null) return null;
  const sum = createHash('sha256').update(`${relative(root, test)}\n${extra}\n`);
  for (const file of files) sum.update(`${relative(root, file)}\n`).update(readFileSync(file)).update('\n');
  return sum.digest('hex');
}
