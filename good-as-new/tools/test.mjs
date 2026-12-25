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
 *
 * There are as many places for a test as the machine has processors, whoever's test it is
 * (lib/lock.mjs). Whether a file has to run is asked again at the moment its turn comes: by then
 * somebody else may have seen it pass, or be at it. `TEST_FIRST=1` goes in front of everybody who waits,
 * at full speed: for the one check others are waiting for, and the lead says whose that is.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism, constants, setPriority } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claim, takeSlot } from './lib/lock.mjs';
import { numberOf } from './lib/unchanged.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MEMORY = process.env.TEST_MEMORY || join(ROOT, 'node_modules', '.cache', 'tests');
const PLACES = process.env.TEST_LOCK_DIR || '/tmp/gan-test-lock';
const TOGETHER = availableParallelism();

// Pictures are what everybody waits for on this machine, so tests take what they leave. Children inherit it.
const first = process.env.TEST_FIRST === '1';
if (!first) setPriority(constants.priority.PRIORITY_BELOW_NORMAL);

const words = process.argv.slice(2);
const all = words.includes('--all');
const only = words.filter((word) => !word.startsWith('--')).map((word) => resolve(word));
const tests = process.env.TEST_FOLDER ? resolve(process.env.TEST_FOLDER) : join(ROOT, 'tests');
const nameOf = (file) => relative(ROOT, file);

const files = readdirSync(tests, { recursive: true })
  .filter((name) => name.endsWith('.test.ts')).map((name) => join(tests, name))
  .filter((file) => only.length === 0 || only.some((path) => file === path || file.startsWith(`${path}/`))).sort();
if (files.length === 0) {
  console.error('No tests there.');
  process.exit(1);
}

// Another Node, another three.js or another switch may give another result.
const around = [process.version, readFileSync(join(ROOT, 'package-lock.json'), 'utf8'),
  ...Object.entries(process.env).filter(([key]) => key.startsWith('GAN_')).sort().map((pair) => pair.join('='))].join('\n');
const [NOW, TIMES] = [join(MEMORY, 'now'), join(MEMORY, 'times')];
for (const folder of [MEMORY, NOW, TIMES]) mkdirSync(folder, { recursive: true });

const isKnown = (number) => number !== null && existsSync(join(MEMORY, number));
/** Also a pass that was noted when more counted than does now: worktrees that began earlier still do that. */
function passed(file, number = numberOf(file, ROOT, around)) {
  if (isKnown(number)) return true;
  if (!isKnown(numberOf(file, ROOT, around, true))) return false;
  if (number !== null) writeFileSync(join(MEMORY, number), `${nameOf(file)}\n`);
  return true;
}
const timeOf = (file) => join(TIMES, nameOf(file).replaceAll('/', '__'));
const lasted = (file) => (existsSync(timeOf(file)) ? Number(readFileSync(timeOf(file), 'utf8')) : 0);
/** What failed here last time. Every worktree has its own list. */
const FAILED = join(MEMORY, `failed-${createHash('sha256').update(ROOT).digest('hex').slice(0, 12)}`);
const failedBefore = new Set(existsSync(FAILED) ? readFileSync(FAILED, 'utf8').split('\n') : []);

// First what failed last time, then the quick ones: whoever waits for this wants to hear bad news early.
const open = files.filter((file) => all || !passed(file))
  .map((file) => ({ file, before: failedBefore.has(nameOf(file)) ? 0 : 1, time: lasted(file) }))
  .sort((a, b) => a.before - b.before || a.time - b.time).map(({ file }) => file);
const failed = [];
let ran = 0;

/** The next file that nobody has seen pass and nobody is at. Null when others are at all that is left. */
function next() {
  for (const file of [...open]) {
    // Somebody may have gone on working since this began, so the number is taken afresh.
    const number = numberOf(file, ROOT, around);
    if (!all && passed(file, number)) {
      open.splice(open.indexOf(file), 1);
      continue;
    }
    const done = all || number === null ? () => {} : claim(join(NOW, number));
    if (done === null) continue;
    open.splice(open.indexOf(file), 1);
    return { file, number, done };
  }
  return null;
}

const children = new Set();
process.on('exit', () => { for (const child of children) child.kill(); });

/** One file in a process of its own. One line when it passes, everything it said when it doesn't. */
async function runOne({ file, number, done }) {
  const began = Date.now();
  const child = spawn(process.execPath, ['--test-reporter=spec', file], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  children.add(child);
  let said = '';
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text) => { said += text; });
  const code = await new Promise((end) => {
    child.on('error', (error) => { said += error.stack; end(1); });
    child.on('close', (status) => end(status ?? 1));
  });
  children.delete(child);
  ran += 1;
  const seconds = (Date.now() - began) / 1000;
  const count = Number(/^ℹ tests (\d+)/m.exec(said)?.[1] ?? 0);
  if (code === 0) {
    writeFileSync(timeOf(file), String(Math.round(seconds * 1000)));
    // Somebody may have gone on working while it ran.
    if (number !== null && numberOf(file, ROOT, around) === number) writeFileSync(join(MEMORY, number), `${nameOf(file)}\n`);
    console.log(`✔ ${nameOf(file)} (${count} ${count === 1 ? 'test' : 'tests'}, ${seconds.toFixed(1)} s)`);
  } else {
    failed.push(nameOf(file));
    console.log(`✖ ${nameOf(file)} (${seconds.toFixed(1)} s)\n${said.trimEnd()}\n`);
  }
  done();
}

const under = new Set();
while (open.length > 0) {
  const release = await takeSlot(`tests of ${ROOT}`, PLACES, TOGETHER, { first, sayEvery: Infinity });
  const one = next();
  if (one === null) {
    release();
    // Everything that is left is being run by others: their result counts for us as well.
    if (open.length > 0) await new Promise((soon) => setTimeout(soon, 1000));
    continue;
  }
  const running = runOne(one).finally(() => { release(); under.delete(running); });
  under.add(running);
}
await Promise.all(under);

writeFileSync(FAILED, failed.join('\n'));
if (ran < files.length) console.log(`${files.length - ran} of ${files.length} test files passed before and nothing they depend on has changed since: not run again. Everything: npm test -- --all`);
if (failed.length > 0) console.log(`✖ ${failed.length} of ${files.length} test files fail: ${failed.join(' ')}`);
else console.log(`All of ${files.length} test files pass.`);
process.exit(failed.length > 0 ? 1 : 0);
