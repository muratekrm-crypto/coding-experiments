/** The table where somebody sits down and plays by hand: what they may type, and how their game waits for them. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';

const scratch = mkdtempSync(join(tmpdir(), 'gan-sit-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** The tools are plain JavaScript, so their types end here. */
const tool = (name: string): Promise<any> => import(new URL(`../tools/lib/${name}`, import.meta.url).href);

describe('a line', async () => {
  const { keyOf, readLine } = await tool('line.mjs');
  const read = (line: string) => readLine(line, [960, 540]);

  test('is what a hand does, one thing after the other', () => {
    assert.deepEqual(read('to 640 360; press; by -40 0 in 0.5; release right;'), [
      { what: 'to', place: [640, 360], seconds: 0.35 }, { what: 'press', button: 'left' },
      { what: 'by', dx: -40, dy: 0, seconds: 0.5 }, { what: 'release', button: 'right' },
    ]);
    assert.deepEqual(read('drag 1 2 3 4 5 6 in 0.8'), [{ what: 'drag', points: [[1, 2], [3, 4], [5, 6]], seconds: 0.8, button: 'left' }]);
    assert.deepEqual(read('click\nCLICK 10 20 right'), [{ what: 'click', place: null, button: 'left' }, { what: 'click', place: [10, 20], button: 'right' }]);
    assert.deepEqual(read('key w 1.5; hold shift; let shift; wait 2; look bay; strip 6 0.1; type Hayri Bey'), [
      { what: 'key', key: 'KeyW', seconds: 1.5 }, { what: 'hold', key: 'ShiftLeft' }, { what: 'let', key: 'ShiftLeft' }, { what: 'wait', seconds: 2 },
      { what: 'look', name: 'bay' }, { what: 'strip', n: 6, every: 0.1 }, { what: 'type', text: 'Hayri Bey' },
    ]);
  });

  test('knows keys by what stands on them', () => {
    assert.deepEqual(['e', 'W', '1', 'esc', 'space', 'up', 'F2', 'KeyQ', 'BracketLeft'].map(keyOf),
      ['KeyE', 'KeyW', 'Digit1', 'Escape', 'Space', 'ArrowUp', 'F2', 'KeyQ', 'BracketLeft']);
    assert.throws(() => keyOf('trigger warning'), /no key/);
    assert.throws(() => keyOf(undefined), /no key/);
  });

  test('says what is wrong with it, and in which window', () => {
    for (const [line, why] of [
      ['to 2000 10', /960 by 540/], ['to the belt', /where\? In pixels/], ['drag 1 2', /from where to where/], ['drag 1 2 3', /where\?/],
      ['jump', /nothing I can do/], ['click 1 2 3', /more than I can use/], ['press hard', /no mouse button/], ['by 10', /how far/],
      ['to 1 2 in ten', /how many seconds/], ['wait 600', /At most 60/],
    ] as const) assert.throws(() => read(line), why, line);
  });
});

describe('waiting', () => {
  /** A program with a program of its own, both of which would go on for a minute. */
  const pair = async () => {
    const parent = spawn(process.execPath, ['-e', `require('node:child_process').spawn('sleep', ['60'], { stdio: 'ignore' }); console.log('here');`], { stdio: ['ignore', 'pipe', 'ignore'] });
    await once(parent.stdout, 'data');
    return parent;
  };
  const stateOf = (pid: number): string => {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return stat.slice(stat.lastIndexOf(')') + 2)[0]!;
  };
  /** A signal takes a moment to arrive. */
  const stand = async (pids: readonly number[], still: boolean) => {
    for (let tries = 0; tries < 100 && !pids.every((pid) => (stateOf(pid) === 'T') === still); tries++) await new Promise((done) => setTimeout(done, 10));
    assert.deepEqual(pids.map((pid) => stateOf(pid) === 'T'), pids.map(() => still));
  };

  test('makes a program and all it has started stand still, and lets them go on', async () => {
    const { offspring, holdStill } = await tool('still.mjs');
    const parent = await pair();
    try {
      const all = [parent.pid!, ...offspring(parent.pid)];
      assert.equal(all.length, 2);
      const goOn = holdStill(all);
      await stand(all, true);
      goOn();
      await stand(all, false);
      parent.kill('SIGKILL');
      process.kill(all[1]!, 'SIGKILL');
      // What has ended meanwhile is nobody's mistake.
      holdStill(all)();
    } finally {
      parent.kill('SIGKILL');
    }
  });

  test('borrows a slot from the one who got theirs last, and nobody else notices', async () => {
    const { borrowSlot } = await tool('lock.mjs');
    const dir = mkdtempSync(join(scratch, 'slots-'));
    const holder = `
      const { takeSlot } = await import(process.argv[1]);
      await takeSlot('a picture');
      const browser = (await import('node:child_process')).spawn('sleep', ['60']);
      process.stdout.write(String(browser.pid));
      setInterval(() => {}, 1000);`;
    const hold = () => spawn(process.execPath, ['--input-type=module', '-e', holder, new URL('../tools/lib/lock.mjs', import.meta.url).href],
      { env: { ...process.env, GAN_LOCK_DIR: dir, RENDER_FIRST: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
    const first = hold();
    const all = [first];
    const pictures: number[] = [];
    const draws = async (one: ReturnType<typeof hold>) => {
      const [pid] = await once(one.stdout, 'data');
      pictures.push(Number(pid));
      return Number(pid);
    };
    try {
      const early = await draws(first);
      // One slot is free: nobody has to stand still.
      const alone = await borrowSlot('a line', dir);
      await stand([first.pid!, early], false);
      alone();

      const second = hold();
      all.push(second);
      const late = await draws(second);
      const back = await borrowSlot('a line', dir);
      // Its browser stands still. The command itself doesn't, or the shell it was typed into would think it has ended.
      await stand([late], true);
      await stand([second.pid!, first.pid!, early], false);
      // Whoever wants one now has to wait behind the line.
      const third = hold();
      all.push(third);
      const got = draws(third).then(() => true);
      assert.equal(await Promise.race([got, new Promise((done) => setTimeout(done, 700, false))]), false);
      back();
      await stand([late], false);
      second.kill('SIGKILL');
      assert.equal(await got, true);
    } finally {
      for (const child of all) child.kill('SIGKILL');
      for (const pid of pictures) process.kill(pid, 'SIGKILL');
    }
    assert.deepEqual(readdirSync(join(dir, 'borrowers')), []);
  });
});
