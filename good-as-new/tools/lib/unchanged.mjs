/**
 * What a test depends on, as one number: its own text, everything it imports, however far down, and
 * every file it names to read. Two runs with the same number can only end the same way.
 *
 * `packs/${name}.wasm` could be any pack, but the name has to come from somewhere: only packs whose name
 * is written in what the test imports count. Otherwise one new model would send every test of the hands
 * and the car round again, which takes this machine an hour.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*(['"])([^'"\n]+)\1/g;
/** `new URL('../docs/x.md', import.meta.url)`, also with a template that begins with a folder. */
const READS = /new URL\(\s*(['"`])((?:(?!\1).)*)\1\s*,\s*import\.meta\.url\s*\)/g;
/** `folder/${name}.ext` and nothing else that is put together. */
const ONE_NAME = /^[^$]*\/\$\{[^{}]*\}\.[^$]*$/;
/** Whoever lists a folder can come across everything in it. */
const LISTS = /^(?:readdir|opendir|glob)(?:Sync)?$/;
/** These put something down and take nothing from anywhere. */
const PUTS = /^(?:writeFile|appendFile|mkdir|mkdtemp|rm)(?:Sync)?$/;
/** What a file does when somebody runs it as a program. A test that imports it doesn't do that. */
const AS_A_PROGRAM = /^if \(process\.argv\[1\][^]*?^\}/m;
const FROM_FILES = /\bimport\s+(type\s)?([^;'"]*?)\s*from\s*(['"])node:fs(?:\/promises)?\3/g;
/** With one of these a test can depend on anything at all. */
const ANYTHING = new Set(['child_process', 'worker_threads', 'net', 'http', 'https', 'dgram', 'module', 'vm'].map((name) => `node:${name}`));

/** Every file below a folder, or the file itself. */
function below(path) {
  if (!existsSync(path)) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}

/** Which functions this text takes from node:fs to look at something with. A star if nobody can say. */
function looksWith(text) {
  const rest = text.replace(AS_A_PROGRAM, '').replace(FROM_FILES, '');
  return [...text.matchAll(FROM_FILES)].filter(([, type]) => type === undefined).flatMap(([, , what]) => {
    const [, names] = /^\{([^}]*)\}$/.exec(what) ?? [];
    if (names === undefined) return ['*'];
    return names.split(',').map((one) => one.trim()).filter((one) => one !== '' && !one.startsWith('type '))
      .map((one) => (/ as /.test(one) ? '*' : one)).filter((one) => one === '*' || (!PUTS.test(one) && new RegExp(`\\b${one}\\b`).test(rest)));
  });
}

/** Whether the name of a file is written out in these words, or in two halves: `${car}_bay`. */
function isNamed(file, words) {
  const [name] = basename(file).split('.');
  if (words.has(name)) return true;
  for (let i = 1; i < name.length; i++) {
    if (/[_-]/.test(name[i]) && (words.has(name.slice(i)) || words.has(name.slice(0, i + 1)))) return true;
  }
  return false;
}

/**
 * All files a test depends on, sorted. Null when nobody can say. `whole` is how this was counted before:
 * a folder with all that is in it, and whoever as much as names node:fs looks at files.
 */
export function dependsOn(test, whole = false) {
  const seen = new Set();
  const read = new Set();
  const maybe = new Set();
  const words = new Set();
  let lists = whole;
  const open = [resolve(test)];
  while (open.length > 0) {
    const file = open.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const [word] of text.matchAll(/[\w-]+/g)) words.add(word);
    if (!/\.(ts|mjs|js)$/.test(file)) continue;
    for (const [, , from] of text.matchAll(IMPORT)) {
      if (from.startsWith('.')) {
        const path = resolve(dirname(file), from.replace(/\?.*$/, ''));
        if (!existsSync(path)) return null;
        open.push(path);
      } else if (ANYTHING.has(from) || from === 'vite') return null;
    }
    const looks = looksWith(text);
    if (whole ? !/from\s*['"]node:fs/.test(text) : looks.length === 0) continue;
    lists ||= looks.some((one) => one === '*' || LISTS.test(one));
    const named = [...text.matchAll(READS)].map(([, , path]) => path);
    // It opens files and doesn't say which.
    if (named.length === 0) return null;
    for (const path of named) {
      const fixed = path.split('${')[0];
      const place = resolve(dirname(file), fixed === path || fixed.endsWith('/') ? fixed : dirname(fixed));
      // "Somewhere in the project" is as good as nothing.
      if (file.startsWith(`${place}/`)) return null;
      for (const one of below(place)) (ONE_NAME.test(path) ? maybe : read).add(one);
    }
  }
  for (const one of maybe) if (lists || isNamed(one, words)) read.add(one);
  return [...new Set([...seen, ...read])].sort();
}

/** The number, or null when the test has to run every time. `extra`: whatever else may change the result. */
export function numberOf(test, root, extra = '', whole = false) {
  const files = dependsOn(test, whole);
  if (files === null) return null;
  const sum = createHash('sha256').update(`${relative(root, test)}\n${extra}\n`);
  for (const file of files) sum.update(`${relative(root, file)}\n`).update(readFileSync(file)).update('\n');
  return sum.digest('hex');
}
