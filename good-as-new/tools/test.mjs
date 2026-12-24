/**
 * Runs the tests.
 *
 *   npm test                          everything that could have changed since it last passed
 *   npm test -- --all                 everything
 *   npm test -- tests/audio           only what lies there (or one file)
 *
 * Several people build this game on one machine, and most of the tests are about things that most of
 * them never touch. A test that has passed, and whose text, imports and files are still the same to
 * the byte, isn't run again. What it depends on is worked out by lib/unchanged.mjs; tests that start
 * programs or open files without naming them always run. The memory is shared by all worktrees.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { constants, setPriority, tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { numberOf } from './lib/unchanged.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MEMORY = join(ROOT, 'node_modules', '.cache', 'tests');

// Pictures are what everybody waits for on this machine, so tests take what they leave. Children inherit it.
setPriority(constants.priority.PRIORITY_BELOW_NORMAL);

const words = process.argv.slice(2);
const all = words.includes('--all');
const only = words.filter((word) => !word.startsWith('--')).map((word) => resolve(word));

const files = readdirSync(join(ROOT, 'tests'), { recursive: true })
  .filter((name) => name.endsWith('.test.ts')).map((name) => join(ROOT, 'tests', name))
  .filter((file) => only.length === 0 || only.some((path) => file === path || file.startsWith(`${path}/`))).sort();
if (files.length === 0) {
  console.error('No tests there.');
  process.exit(1);
}

// Another Node, another three.js or another switch may give another result.
const around = [process.version, readFileSync(join(ROOT, 'package-lock.json'), 'utf8'),
  ...Object.entries(process.env).filter(([key]) => key.startsWith('GAN_')).sort().map((pair) => pair.join('='))].join('\n');
mkdirSync(MEMORY, { recursive: true });
const numbers = new Map(files.map((file) => [file, numberOf(file, ROOT, around)]));
const known = (file) => numbers.get(file) !== null && existsSync(join(MEMORY, numbers.get(file)));
const run = all ? files : files.filter((file) => !known(file));
const rested = files.length - run.length;

let code = 0;
if (run.length > 0) {
  const place = mkdtempSync(join(tmpdir(), 'gan-tests-'));
  const told = join(place, 'told.txt');
  const child = spawn(process.execPath, ['--test',
    '--test-reporter=spec', '--test-reporter-destination=stdout',
    `--test-reporter=${join(ROOT, 'tools/lib/tell.mjs')}`, `--test-reporter-destination=${told}`, ...run], { stdio: 'inherit', cwd: ROOT });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
  code = await new Promise((done) => child.on('close', (status) => done(status ?? 1)));
  const results = existsSync(told) ? readFileSync(told, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
  for (const file of run) {
    const own = results.filter((one) => one.file === file);
    const number = numbers.get(file);
    if (number === null || own.length === 0 || own.some(({ passed }) => !passed)) continue;
    // Somebody may have gone on working while it ran.
    if (numberOf(file, ROOT, around) !== number) continue;
    const draft = join(MEMORY, `.${number}.${process.pid}`);
    writeFileSync(draft, `${relative(ROOT, file)}\n`);
    renameSync(draft, join(MEMORY, number));
  }
  rmSync(place, { recursive: true, force: true });
}
if (rested > 0) console.log(`${rested} of ${files.length} test files passed before and nothing they depend on has changed since: not run again. Everything: npm test -- --all`);
if (code === 0) console.log(`All of ${files.length} test files pass.`);
process.exit(code);
