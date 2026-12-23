/** The slots of the machine, wanted by real processes at the same time. */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';
import { tryLock } from '../../tools/lib/lock.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const folder = mkdtempSync(join(tmpdir(), 'slots-'));
afterAll(() => rmSync(folder, { recursive: true }));

// Slots of our own, also when these tests run inside a real one.
const env = { ...process.env, SC_SLOT: '', SC_SLOT_FOLDER: folder };
const SLOT = [process.execPath, join(ROOT, 'tools/slot.mjs'), '--'];

/** Starts a command inside a slot. `done` gives its exit code and what it wrote. */
const start = (...command) => run([...SLOT, ...command]);
/** The same inside a slot of this kind. */
const startIn = (kind, ...command) => run([...SLOT.slice(0, 2), kind, '--', ...command]);

function run([node, ...args]) {
  const tool = spawn(node, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  tool.stdout.on('data', (data) => (output += data));
  tool.stderr.on('data', (data) => (output += data));
  return { tool, output: () => output, done: new Promise((resolve) => tool.on('close', (code) => resolve({ code, output }))) };
}

const script = (code) => [process.execPath, '-e', code];
const isFree = (slot) => {
  const lock = tryLock(join(folder, `slot-${slot}`));
  lock?.release();
  return lock !== null;
};

it('are never used by more than two of four parallel calls', async () => {
  const diary = join(folder, 'diary');
  // Nobody leaves before two have been there at once: how busy the machine is makes no difference then.
  const work = `
    const { appendFileSync, readFileSync } = require('fs');
    const diary = ${JSON.stringify(diary)};
    const latest = Date.now() + 10_000;
    const leave = () => (readFileSync(diary, 'utf8').includes('++') || Date.now() > latest ? setTimeout(appendFileSync, 200, diary, '-') : setTimeout(leave, 20));
    appendFileSync(diary, '+');
    leave();`;
  const results = await Promise.all([1, 2, 3, 4].map(() => start(...script(work)).done));
  expect(results.map(({ code }) => code)).toEqual([0, 0, 0, 0]);

  let now = 0;
  const atOnce = [...readFileSync(diary, 'utf8')].map((sign) => (now += sign === '+' ? 1 : -1));
  expect(atOnce).toHaveLength(8);
  expect(Math.max(...atOnce)).toBe(2);
  expect([isFree(1), isFree(2)]).toEqual([true, true]);
});

it('let all tests run only once at a time, and nobody who draws waits for them', async () => {
  const diary = join(folder, 'tests-diary');
  const work = (sign, wait) => script(`const write = (word) => require('fs').appendFileSync(${JSON.stringify(diary)}, word); write('${sign}'); setTimeout(write, ${wait}, '${sign}')`);
  const results = await Promise.all(['a', 'b', 'c'].map((sign) => startIn('tests', ...work(sign, 300)).done));
  expect(results.map(({ code }) => code)).toEqual([0, 0, 0]);
  expect(readFileSync(diary, 'utf8')).toMatch(/^(?:aa|bb|cc){3}$/);

  const long = startIn('tests', ...script('console.log("tests"); setTimeout(() => {}, 60000)'));
  await vi.waitFor(() => expect(long.output()).toBe('tests\n'), 4000);
  expect((await start(...script('process.exit(0)')).done).code).toBe(0);
  long.tool.kill('SIGTERM');
  await long.done;
});

it('pass on how the command ended', async () => {
  expect(await start(...script('console.log("drawn"); process.exit(7)')).done).toEqual({ code: 7, output: 'drawn\n' });
  expect((await start('no-such-command').done).code).toBe(127);
  const { tool, output, done } = start(...script('console.log("begins"); setTimeout(() => {}, 60000)'));
  await vi.waitFor(() => expect(output()).toBe('begins\n'), 4000);
  tool.kill('SIGTERM');
  expect((await done).code).toBe(143);
});

it('are not needed twice by a tool that runs inside one', async () => {
  expect((await start(...SLOT, ...SLOT, ...script('process.exit(3)')).done).code).toBe(3);
});

it('stay taken as long as something draws, and are free again however it ends', async () => {
  const { tool, output, done } = start(...script('console.log(process.pid); setTimeout(() => {}, 60000)'));
  await vi.waitFor(() => expect(output()).toMatch(/\d\n/), 4000);
  tool.kill('SIGKILL');
  await new Promise((resolve) => tool.on('exit', resolve));
  expect(isFree(1)).toBe(false);
  process.kill(Number(output()), 'SIGKILL');
  await done;
  expect(isFree(1)).toBe(true);
});

it('are given back by a page that rests, and wanted again when it draws', async () => {
  const site = join(folder, 'site');
  mkdirSync(site);
  writeFileSync(join(site, 'index.html'), `<!DOCTYPE html><script>document.createElement('canvas').getContext('webgl2')</script>`);
  vi.stubEnv('SC_SLOT', '');
  vi.stubEnv('SC_SLOT_FOLDER', folder);
  const game = await openGame({ built: site });
  try {
    expect(isFree(1)).toBe(false);
    await game.rest();
    expect(isFree(1)).toBe(true);
    expect(await game.drawing(async () => isFree(1))).toBe(false);
    await expect(game.drawing(() => Promise.reject(new Error('paper is out')))).rejects.toThrow('paper is out');
    expect(isFree(1)).toBe(true);
  } finally {
    await game.close();
    vi.unstubAllEnvs();
  }
  expect(isFree(1)).toBe(true);
});
