/**
 * Fetches the free material that the workshops in art/ start from into art/.sources/<name>/, which git ignores:
 *
 *   node tools/fetch-sources.mjs                 everything in art/sources.json and art/sources.sound.json
 *   node tools/fetch-sources.mjs ual1 ual2       only these
 *   node tools/fetch-sources.mjs --list          what there is, and what is here already
 *
 * A file whose length or checksum differs from the list is thrown away before anything opens it. What is here is not
 * fetched again. Needs curl, and Python for unpacking, like the workshops themselves.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ROOT } from './lib/paths.mjs';
import { findPython } from './lib/python.mjs';

const FOLDER = join(ROOT, 'art/.sources');

const read = (file) => JSON.parse(readFileSync(join(ROOT, 'art', file), 'utf8'));

/** Name to { title, files: [{ url, bytes, sha256 }], file }, from both lists. */
function sources() {
  const { about: _, ...kinds } = read('sources.json');
  const single = Object.values(kinds).flatMap((kind) => Object.entries(kind));
  return new Map([
    ...single.map(([name, { title, file, url, bytes, sha256 }]) => [name, { title, file, files: [{ url, bytes, sha256 }] }]),
    ...Object.entries(read('sources.sound.json').packs).map(([name, { title, files }]) => [name, { title, files }]),
  ]);
}

function run(command, args) {
  const { status, error, stderr } = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8' });
  if (error || status !== 0) throw new Error(`${command}: ${error?.message ?? stderr.trim()}`);
}

/** What says that a source is here, complete, and the one that the list means. */
const mark = (name) => join(FOLDER, `${name}.sum`);
const sums = ({ files }) => files.map(({ sha256 }) => `${sha256}\n`).join('');
const isHere = (name, source) => existsSync(join(FOLDER, name)) && existsSync(mark(name)) && readFileSync(mark(name), 'utf8') === sums(source);

function download({ url, bytes, sha256 }, target) {
  run('curl', ['--fail', '--silent', '--show-error', '--location', '--proto', '=https', '--retry', '3', '--max-filesize', String(bytes), '--output', target, url]);
  const data = readFileSync(target);
  const sum = createHash('sha256').update(data).digest('hex');
  if (data.length !== bytes || sum !== sha256) throw new Error(`${url} has changed: ${data.length} bytes, sha256 ${sum}`);
}

function fetchSource(name, source) {
  const fresh = join(FOLDER, `${name}.new`);
  const parcel = join(FOLDER, `${name}.download`);
  for (const old of [fresh, parcel, mark(name)]) rmSync(old, { recursive: true, force: true });
  mkdirSync(fresh, { recursive: true });
  mkdirSync(parcel);
  try {
    for (const file of source.files) {
      const target = join(parcel, basename(new URL(file.url).pathname));
      download(file, target);
      if (target.endsWith('.zip')) run(findPython() ?? 'python3', ['-I', '-m', 'zipfile', '-e', target, fresh]);
      else renameSync(target, join(fresh, basename(target)));
    }
    if (source.file && !existsSync(join(fresh, source.file))) throw new Error(`${name}: there is no "${source.file}" in it`);
    rmSync(join(FOLDER, name), { recursive: true, force: true });
    renameSync(fresh, join(FOLDER, name));
    writeFileSync(mark(name), sums(source));
  } finally {
    for (const rest of [fresh, parcel]) rmSync(rest, { recursive: true, force: true });
  }
}

const all = sources();
const words = process.argv.slice(2);
const list = words.includes('--list');
const names = words.filter((word) => word !== '--list');
const unknown = names.filter((name) => !all.has(name));
if (unknown.length > 0) {
  console.error(`Not in the lists: ${unknown.join(', ')}. There are ${[...all.keys()].join(', ')}.`);
  process.exit(2);
}

let failed = 0;
for (const name of names.length > 0 ? names : all.keys()) {
  const source = all.get(name);
  if (isHere(name, source)) console.log(`${name}: here (${source.title})`);
  else if (list) console.log(`${name}: not here (${source.title}, ${(source.files.reduce((sum, { bytes }) => sum + bytes, 0) / 1e6).toFixed(1)} MB)`);
  else {
    try {
      fetchSource(name, source);
      console.log(`${name}: fetched, checked and unpacked`);
    } catch (error) {
      failed++;
      console.error(`${name}: ${error.message}`);
    }
  }
}
process.exit(failed > 0 ? 1 : 0);
