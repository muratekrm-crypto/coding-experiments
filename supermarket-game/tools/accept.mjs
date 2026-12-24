/**
 * Everything that has to pass before a piece of work is taken in, with a summary of about ten lines:
 *
 *   node tools/accept.mjs                  what fits the files that differ from the working branch
 *   node tools/accept.mjs --base HEAD~3    … from another state
 *   node tools/accept.mjs --all            every check there is
 *   node tools/accept.mjs --only types,build
 *   node tools/accept.mjs --detach         comes back at once; the summary is in .cache/accept/summary.txt when it is done
 *
 * Always: the parts of `npm run check`, one after the other so that one failure does not hide the next, and the build
 * as it would be published. Besides, by the files that changed: tests/render/browser.mjs, tests/goods/browser.mjs,
 * a day in the page on the first morning and one in the second week, days of the bots. Two things run at once, no more.
 *
 * What fails is tried once more by itself. If it passes then, the summary says so, with how busy the machine was the
 * first time: that is a hint, no proof, and tests that fail now and then deserve a look. Whole outputs are kept in
 * .cache/accept. Looks at no picture: that remains for eyes. Ends with 1 if anything failed twice.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, existsSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { cacheFolder, ROOT } from './lib/paths.mjs';
import { failedTests, fitting, stepsOf } from './lib/accept.mjs';

const { values } = parseArgs({
  options: { base: { type: 'string' }, all: { type: 'boolean', default: false }, only: { type: 'string' }, detach: { type: 'boolean', default: false } },
});
const folder = cacheFolder('accept');
const summary = join(folder, 'summary.txt');

if (values.detach) {
  rmSync(summary, { force: true });
  const out = openSync(join(folder, 'output.txt'), 'w');
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2).filter((word) => word !== '--detach')], { cwd: ROOT, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  console.log(`Runs as process ${child.pid}. When it is done: ${summary}`);
  process.exit(0);
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const base = values.base ?? git('merge-base', 'HEAD', mainBranch());
const changed = [...new Set([...git('diff', '--name-only', '--relative', base).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')])].filter(Boolean);
const report = join(folder, 'tests.json');
let steps = fitting(stepsOf(scripts.check, report), values.all ? null : changed);
if (values.only) steps = steps.filter(({ name }) => values.only.split(',').includes(name));
const left = values.only ? [] : fitting(stepsOf(scripts.check, report), null).filter(({ name }) => !steps.some((step) => step.name === name)).map(({ name }) => name);

/** The branch the work is taken into: checked out in the main folder of the repository. */
function mainBranch() {
  const [first] = git('worktree', 'list', '--porcelain').split('\n\n');
  return /^HEAD (\w+)$/m.exec(first)[1];
}

const begin = performance.now();
const minutes = (from) => { const s = Math.round((performance.now() - from) / 1000); return s < 100 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
const busy = () => `load ${loadavg()[0].toFixed(0)} on ${cpus().length} cores`;

function run(name, command) {
  const file = join(folder, `${name}.txt`);
  return new Promise((done) => {
    const out = createWriteStream(file);
    const child = spawn(command, { cwd: ROOT, shell: true });
    child.stdout.pipe(out, { end: false });
    child.stderr.pipe(out, { end: false });
    child.on('close', (code) => out.end(() => done({ code, file, text: readFileSync(file, 'utf8') })));
  });
}

/** The lines that say most: the first that sound like a fault, else the last ones. */
function gist(text) {
  // oxlint-disable-next-line no-control-regex -- colours of a terminal
  const lines = text.replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
  const loud = lines.filter((line) => /error|wrong|fail|✗|^- |not /i.test(line) && !/^(npm|>)/.test(line));
  return (loud.length > 0 ? loud : lines.slice(-3)).slice(0, 2).map((line) => line.slice(0, 200));
}

async function perform({ name, command, again }) {
  const start = performance.now();
  if (name === 'tests') rmSync(report, { force: true });
  const first = await run(name, command);
  const took = minutes(start);
  if (first.code === 0) return { name, isFine: true, words: took };
  const load = busy();
  const tests = name === 'tests' ? failedTests(existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : null, ROOT) : null;
  const words = tests?.names.length > 0 ? tests.names : gist(first.text);
  const second = await run(`${name}-again`, tests?.files.length > 0 ? `npx vitest run ${tests.files.join(' ')}` : again ?? command);
  if (second.code === 0) return { name, isFine: true, isShaky: true, words: `${took}; failed at first (${load}), passed by itself: ${words[0]}${words.length > 1 ? ` and ${words.length - 1} more` : ''}` };
  return { name, isFine: false, words: `${words.slice(0, 3).join(' | ')}${words.length > 3 ? ` | and ${words.length - 3} more` : ''}; all of it: ${relative(ROOT, first.file)}` };
}

const lanes = [steps.filter(({ lane }) => lane === 0), steps.filter(({ lane }) => lane === 1)];
const results = (await Promise.all(lanes.map(async (lane) => {
  const done = [];
  for (const step of lane) done.push(await perform(step));
  return done;
}))).flat();

const failed = results.filter(({ isFine }) => !isFine);
const shaky = results.filter(({ isShaky }) => isShaky);
const lines = [
  `${failed.length === 0 ? 'PASSED' : `FAILED: ${failed.map(({ name }) => name).join(', ')}`}${shaky.length > 0 ? `, only at the second try: ${shaky.map(({ name }) => name).join(', ')}` : ''} · ${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain', '--', '.') ? ' with changes that are not committed' : ''} · ${changed.length} files differ from ${base.slice(0, 7)} · ${minutes(begin)}`,
  ...results.map(({ name, isFine, isShaky, words }) => `${isFine ? (isShaky ? '~' : '✓') : '✗'} ${name.padEnd(8)} ${words}`),
  ...(left.length > 0 ? [`not run, nothing it reads has changed: ${left.join(', ')}`] : []),
];
writeFileSync(summary, `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
process.exitCode = failed.length > 0 ? 1 : 0;
