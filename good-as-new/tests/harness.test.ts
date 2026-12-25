/**
 * The test tools themselves. The parts that open a browser take a minute and a render slot, so
 * they only run when asked for: `GAN_E2E=1 npm test`.
 */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Loop, MAX_DT } from '../src/app/loop.ts';
import { TestHub } from '../src/test/api.ts';
import type { TestParts } from '../src/test/api.ts';
import { imageBytes, TextureLedger } from '../src/test/texmem.ts';
import { Undrawn } from '../src/test/undrawn.ts';
import { unseen } from '../src/world/render/unseen.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'gan-harness-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** The tools are plain JavaScript, so their types end here. */
const tool = (name: string): Promise<any> => import(new URL(`../tools/lib/${name}`, import.meta.url).href);

describe('window.__gan', () => {
  const setup = () => {
    const loop = new Loop('real', { request: () => 1, cancel: () => {} });
    const hub = new TestHub();
    return { loop, hub, api: hub.api(loop) };
  };

  test('stops the clock and moves it by hand', () => {
    const { loop, api } = setup();
    assert.equal(loop.mode, 'manual');
    const seen: number[] = [];
    loop.on('render', (dt) => seen.push(dt));
    api.step(0.05, 3);
    assert.deepEqual(seen, [0.05, 0.05, 0.05]);
    api.freeze(true);
    api.step(0.05);
    assert.equal(seen.at(-1), 0);
    assert.throws(() => api.real(), /frozen/);
    api.freeze(false);
    api.real();
    assert.equal(loop.mode, 'real');
    api.step(0);
    assert.equal(loop.mode, 'manual');
    assert.ok(Math.abs(api.time() - 0.15) < 1e-9);
  });

  test('between two frames of a play everything happens that was promised in the first', async () => {
    const { loop, api } = setup();
    const heard: string[] = [];
    let frame = 0;
    loop.on('render', () => {
      const of = ++frame;
      heard.push(`frame ${of}`);
      // As far away as an answer on a sheet of paper is from whoever waits for it.
      void Promise.resolve().then(() => {}).then(() => {}).then(() => {}).then(() => { heard.push(`answer ${of}`); });
    });
    await api.live(0.05, 3);
    assert.deepEqual(heard, ['frame 1', 'answer 1', 'frame 2', 'answer 2', 'frame 3', ...(heard.length > 5 ? ['answer 3'] : [])]);
    assert.ok(Math.abs(api.time() - 0.15) < 1e-9);
    await assert.rejects(api.live(MAX_DT * 2), RangeError);
    await assert.rejects(api.live(0.01, 0), RangeError);
  });

  test('refuses steps the loop would shorten', () => {
    const { api } = setup();
    assert.throws(() => api.step(MAX_DT * 2), RangeError);
    assert.throws(() => api.step(Number.NaN), RangeError);
    assert.throws(() => api.step(0.01, 0), RangeError);
  });

  test('names the function nobody provides', () => {
    const { api } = setup();
    for (const name of ['state', 'send', 'fast', 'cam', 'light', 'quality', 'look', 'hit', 'text'] as const) {
      const call = api[name] as (...args: unknown[]) => unknown;
      assert.throws(() => call('x'), new RegExp(`__gan\\.${name}\\(\\)`));
    }
  });

  test('counts what a frame costs in one that is drawn, though nobody looks', () => {
    const { loop, hub, api } = setup();
    const cost = { calls: 0, tris: 0, textures: 0, texMB: 0, targetMB: 0, bufferMB: 0 };
    loop.on('input', () => { cost.calls = 0; });
    loop.on('render', () => { if (!unseen.on) cost.calls = 300; });
    hub.provide({ look: () => ({ ...cost }) });
    api.draw(false);
    api.step(0.05, 4);
    assert.equal(cost.calls, 0);
    assert.equal(api.look().calls, 300);
    api.step(0.05);
    assert.equal(cost.calls, 0);
    api.draw(true);
    api.step(0.05);
    assert.equal(cost.calls, 300);
    assert.ok(Math.abs(api.time() - 0.3) < 1e-9);
  });

  test('uses the newest part and forgets removed ones', () => {
    const { hub, api } = setup();
    hub.provide({ state: () => 'old' });
    const remove = hub.provide({ state: () => 'new' });
    assert.equal(api.state(), 'new');
    remove();
    assert.equal(api.state(), 'old');
  });

  test('asks everybody for names and perceptions', () => {
    const { hub, api } = setup();
    const knows = (own: string, x: number): TestParts['hit'] => (name) => (name === own ? { x, y: 0 } : null);
    hub.provide({ hit: knows('bolt', 1), text: () => 'A tick.' });
    hub.provide({ hit: knows('note', 2), text: () => '' });
    hub.provide({ hit: knows('hose', 3), text: () => 'It smells of petrol.' });
    assert.deepEqual([api.hit('bolt')?.x, api.hit('note')?.x, api.hit('hose')?.x], [1, 2, 3]);
    assert.equal(api.hit('nothing'), null);
    assert.equal(api.text(), 'A tick.\nIt smells of petrol.');
  });

  test('is ready after everything has loaded, also what came later', async () => {
    const { hub, api } = setup();
    let carLoaded = () => {};
    let boltsLoaded = () => {};
    const bolts = new Promise<void>((done) => { boltsLoaded = done; });
    hub.whenReady(new Promise<void>((done) => { carLoaded = done; }).then(() => hub.whenReady(bolts, 'the bolts')), 'the car');
    let ready = false;
    const done = api.ready.then(() => { ready = true; });
    carLoaded();
    await new Promise(setImmediate);
    assert.equal(ready, false);
    assert.deepEqual(api.waiting(), ['the bolts']);
    boltsLoaded();
    await done;
    assert.deepEqual(api.waiting(), []);
  });

  test('says what did not load, however late it is asked', async () => {
    const { hub, api } = setup();
    hub.whenReady(Promise.reject(new Error('404')), 'the car');
    await new Promise(setImmediate);
    await assert.rejects(api.ready, /the car did not load: 404/);
  });
});

describe('texture memory', () => {
  const RGBA8 = 0x8058;
  const bytes = (fill: (ledger: TextureLedger, texture: object) => void) => {
    const ledger = new TextureLedger();
    fill(ledger, {});
    return ledger.total().textures;
  };
  const image = (width: number, height: number, depth = 1, format = RGBA8) => ({ format, width, height, depth });

  test('knows formats', () => {
    assert.equal(imageBytes(RGBA8, 10, 10), 400);
    assert.equal(imageBytes(0x881a, 10, 10), 800); // RGBA16F
    assert.equal(imageBytes(0x8e8c, 10, 10), 9 * 16); // BC7, in whole blocks
    assert.equal(imageBytes(0x93b4, 12, 12), 4 * 16); // ASTC 6 × 6
    assert.throws(() => imageBytes(0x1234, 1, 1), /0x1234/);
  });

  test('counts mip levels, layers, faces and slices', () => {
    assert.equal(bytes((l, t) => l.storage(t, 3, image(4, 4))), (16 + 4 + 1) * 4);
    assert.equal(bytes((l, t) => l.storage(t, 3, image(4, 4, 32))), (16 + 4 + 1) * 4 * 32);
    assert.equal(bytes((l, t) => l.storage(t, 2, image(4, 4), { faces: 6 })), (16 + 4) * 4 * 6);
    assert.equal(bytes((l, t) => l.storage(t, 3, image(4, 4, 4), { is3d: true })), (64 + 8 + 1) * 4);
  });

  test('adds made mip levels once, and only where there is room for them', () => {
    const made = (l: TextureLedger, t: object) => {
      l.image(t, 0, 0, image(8, 2));
      l.mipmaps(t);
      l.mipmaps(t);
    };
    assert.equal(bytes(made), (16 + 4 + 2 + 1) * 4);
    assert.equal(bytes((l, t) => { made(l, t); l.image(t, 0, 0, image(2, 2)); l.mipmaps(t); }), (4 + 1 + 2 + 1) * 4);
    assert.equal(bytes((l, t) => { l.storage(t, 1, image(8, 8)); l.mipmaps(t); }), 64 * 4);
  });

  test('forgets deleted textures and keeps targets and buffers apart', () => {
    const ledger = new TextureLedger();
    const [a, b, buffer] = [{}, {}, {}];
    ledger.storage(a, 1, image(10, 10));
    ledger.storage(b, 1, image(5, 5));
    ledger.target(b);
    ledger.buffer(buffer, RGBA8, 10, 10, 4);
    assert.deepEqual(ledger.total(), { textures: 500, targets: 100, buffers: 1600 });
    for (const thing of [a, b, buffer]) ledger.forget(thing);
    assert.deepEqual(ledger.total(), { textures: 0, targets: 0, buffers: 0 });
  });
});

test('frames nobody looks at still draw everything but the picture', () => {
  const calls: string[] = [];
  const names = ['viewport', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi',
    'drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced', 'drawRangeElements'];
  const proto = Object.fromEntries(names.map((name) => [name, () => calls.push(name)]));
  const undrawn = new Undrawn();
  undrawn.watch(proto as unknown as WebGL2RenderingContext);
  const gl = Object.assign(Object.create(proto) as Record<string, (...args: number[]) => void>,
    { drawingBufferWidth: 640, drawingBufferHeight: 360 });
  const frame = () => {
    calls.length = 0;
    gl.viewport?.(0, 0, 512, 512);
    gl.drawElements?.();
    gl.viewport?.(0, 0, 640, 360);
    gl.clear?.();
    gl.drawArrays?.();
    return calls.filter((name) => name !== 'viewport');
  };
  assert.deepEqual(frame(), ['drawElements', 'clear', 'drawArrays']);
  undrawn.off = true;
  assert.deepEqual(frame(), ['drawElements']);
});

describe('render slots', () => {
  /** Holds a slot until told to stop, or for `ms`. Writes down when it had it. */
  const holder = `
    import { appendFileSync } from 'node:fs';
    const [, lock, ms, log, name] = process.argv;
    const { takeSlot } = await import(lock);
    const release = await takeSlot(name);
    appendFileSync(log, '+');
    process.stdout.write('has it');
    await new Promise((done) => setTimeout(done, Number(ms)));
    appendFileSync(log, '-');
    release();`;
  const hold = (dir: string, ms: number, log = join(dir, 'log'), first = false) => spawn(process.execPath,
    ['--input-type=module', '-e', holder, new URL('../tools/lib/lock.mjs', import.meta.url).href, String(ms), log, 'a test'],
    { env: { ...process.env, GAN_LOCK_DIR: dir, RENDER_FIRST: first ? '1' : '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const folder = (name: string) => {
    const dir = join(scratch, name);
    mkdirSync(dir);
    return dir;
  };

  test('two at a time, however many come at once', async () => {
    const dir = folder('crowd');
    const all = Array.from({ length: 7 }, () => hold(dir, 120));
    const codes = await Promise.all(all.map((child) => once(child, 'exit')));
    assert.ok(codes.every(([code]) => code === 0));
    let inside = 0;
    let most = 0;
    for (const sign of readFileSync(join(dir, 'log'), 'utf8')) {
      inside += sign === '+' ? 1 : -1;
      most = Math.max(most, inside);
    }
    assert.equal(most, 2);
    assert.deepEqual(readdirSync(dir), ['log']);
  });

  test('plays that take no pictures have a queue of their own, four at a time', async () => {
    const dir = folder('blind');
    // @ts-expect-error A tool without types.
    const { takeBlindPlace } = await import('../tools/lib/lock.mjs') as { takeBlindPlace: (what: string) => Promise<() => void> };
    process.env.GAN_BLIND_DIR = dir;
    try {
      const four = await Promise.all([1, 2, 3, 4].map((n) => takeBlindPlace(`play ${n}`)));
      let fifth = false;
      const later = takeBlindPlace('play 5').then((release) => { fifth = true; return release; });
      await new Promise((done) => setTimeout(done, 700));
      assert.equal(fifth, false, 'a machine has only so much memory');
      four.pop()!();
      for (const release of [...four, await later]) release();
      assert.deepEqual(readdirSync(dir), []);
    } finally {
      delete process.env.GAN_BLIND_DIR;
    }
  });

  test('the third waits, says for whom, and takes over from a killed owner', async () => {
    const dir = folder('killed');
    const owners = [hold(dir, 60_000), hold(dir, 60_000)];
    try {
      await Promise.all(owners.map((child) => once(child.stdout, 'data')));
      const third = hold(dir, 0);
      owners.push(third);
      const [said] = await once(third.stderr, 'data');
      assert.match(String(said), /Waiting 0 s for a render slot, taken by/);
      for (const { pid } of owners.slice(0, 2)) assert.ok(String(said).includes(`${pid} (a test`));
      assert.equal(third.exitCode, null);
      owners[0]?.kill('SIGKILL');
      const [code] = await once(third, 'exit');
      assert.equal(code, 0);
      assert.equal(readdirSync(dir).filter((name) => name.endsWith('.ticket')).length, 1);
    } finally {
      for (const child of owners) child.kill('SIGKILL');
    }
  });

  test('whoever may go first passes those who wait, and nobody who renders', async () => {
    const dir = folder('first');
    const owners = [hold(dir, 60_000), hold(dir, 60_000)];
    try {
      await Promise.all(owners.map((child) => once(child.stdout, 'data')));
      const waiting = [hold(dir, 60_000), hold(dir, 60_000)];
      owners.push(...waiting);
      await Promise.all(waiting.map((child) => once(child.stderr, 'data')));
      const first = hold(dir, 60_000, undefined, true);
      owners.push(first);
      const [said] = await once(first.stderr, 'data');
      assert.match(String(said), /Waiting 0 s for a render slot/);
      assert.doesNotMatch(String(said), /more before me/);
      owners[1]?.kill('SIGKILL');
      await once(first.stdout, 'data');
      // Two are inside again: the one that was there, and the one that may go first.
      assert.equal(readFileSync(join(dir, 'log'), 'utf8'), '+++');
    } finally {
      for (const child of owners) child.kill('SIGKILL');
    }
  });

  test('a reused process number does not keep a dead owner alive', async () => {
    const dir = folder('reused');
    for (const n of [1, 2]) {
      writeFileSync(join(dir, `00000000${n}-1-x.ticket`), JSON.stringify({ pid: process.pid, start: '1', what: 'gone', since: 0 }));
    }
    const [code] = await once(hold(dir, 0), 'exit');
    assert.equal(code, 0);
  });
});

test('a build is served from an unknown path, and nothing else is', async () => {
  const dist = join(scratch, 'dist');
  mkdirSync(join(dist, 'js'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), 'hello');
  writeFileSync(join(dist, 'js/a.js'), '1');
  writeFileSync(join(dist, 'model.glb'), 'not served there either');
  writeFileSync(join(scratch, 'secret.txt'), 'outside');
  const { serve } = await tool('serve.mjs');
  const server = await serve({ dist });
  try {
    // `fetch` would tidy up the path before sending it.
    const get = async (path: string) => {
      const [response] = await once(request(new URL(server.url).origin, { path }).end(), 'response');
      response.resume();
      return `${response.statusCode} ${response.headers['content-type']}`;
    };
    const base = new URL(server.url).pathname;
    assert.match(await get(base), /^200 text\/html/);
    assert.equal(await get(`${base}js/a.js?x=1`), '200 text/javascript');
    for (const path of [`${base}none.js`, `${base}model.glb`, `${base}js`, '/js/a.js', `${base}../../secret.txt`, `${base}..%2fsecret.txt`, '/%']) {
      assert.match(await get(path), /^404/, path);
    }
  } finally {
    await server.close();
  }
});

test('command lines may hold negative numbers', async () => {
  const { readArgs, vector, pageOptions } = await tool('args.mjs');
  const { values } = readArgs({ at: { type: 'string' }, sheet: { type: 'boolean' } }, ['--at', '-1,.5,-2', '--sheet', '--size', '640x360']);
  assert.deepEqual(vector(values.at, 'at'), [-1, 0.5, -2]);
  assert.equal(values.sheet, true);
  assert.deepEqual(pageOptions(values, { size: '1x1', page: 'bench/a.html' }).size, [640, 360]);
  assert.equal(pageOptions(values, { page: 'bench/a.html' }).page, 'bench/a.html');
  assert.throws(() => vector('1,2', 'at'), /--at needs x,y,z/);
  assert.throws(() => pageOptions({ size: 'big' }), /--size/);
});

describe('with a browser', { skip: process.env.GAN_E2E === '1' ? false : 'set GAN_E2E=1' }, () => {
  const run = (...args: string[]) => new Promise<{ code: number; out: string; err: string }>((done) => {
    execFile(process.execPath, args, { cwd: ROOT }, (error, out, err) => {
      done({ code: error === null ? 0 : Number(error.code), out, err });
    });
  });
  const shot = (query: string, ...more: string[]) => run('tools/shot.mjs', '--page', 'bench/harness.html',
    '--query', query, '--size', '320x180', '--out', join(scratch, 'shots'), ...more);

  test('takes stills, strips and a sheet', async () => {
    const { code, out, err } = await shot('', '--cam', 'front,side', '--light', 'noon,lamp', '--strip', '2', '--sheet');
    assert.equal(code, 0, err);
    const files = out.trim().split('\n').map((line) => line.split('  ')[0] ?? '');
    assert.equal(files.length, 2 * 2 * 2 + 1);
    assert.ok(files.every((file) => existsSync(file)));
  });

  for (const [fail, message] of [
    ['console', /console\.error: This error is here on purpose/],
    ['missing', /missing file: assets\/not-there\.wasm \(404\)/],
    ['throw', /This frame fails on purpose/],
  ] as const) {
    test(`a page with "${fail}" makes the tool fail`, async () => {
      const { code, err } = await shot(`fail=${fail}`);
      assert.equal(code, 1);
      assert.match(err, message);
    });
  }

  test('a page that never gets ready says what is missing', async () => {
    const { code, err } = await shot('fail=never', '--timeout', '3');
    assert.equal(code, 1);
    assert.match(err, /still waiting for a pack that never comes/);
  });

  test('the same script ends in the same state', async () => {
    const play = async () => {
      const { code, out, err } = await run('tools/play.mjs', 'bench/harness.play.mjs', '--out', join(scratch, 'play'));
      assert.equal(code, 0, err);
      return { state: /final state (.*)/.exec(out)?.[1], picture: readFileSync(join(scratch, 'play/end.png')) };
    };
    const [one, two] = [await play(), await play()];
    assert.ok(one.state);
    assert.equal(one.state, two.state);
    assert.ok(one.picture.equals(two.picture));
    const { code, out, err } = await run('tools/play.mjs', 'bench/harness.play.mjs', '--blind', '--out', join(scratch, 'blind'));
    assert.equal(code, 0, err);
    assert.equal(/final state (.*)/.exec(out)?.[1], one.state, 'and so it does if nobody looks');
    assert.deepEqual(readdirSync(join(scratch, 'blind')), []);
  });

  for (const lock of ['grant', 'refuse']) {
    test(`pointer lock: ${lock}`, async () => {
      const { code, err } = await run('tools/play.mjs', 'bench/harness-lock.play.mjs', '--lock', lock, '--out', join(scratch, 'lock'));
      assert.equal(code, 0, err);
    });
  }

  test('frames without a picture change nothing in the pictures', async () => {
    const script = join(scratch, 'skip.play.mjs');
    writeFileSync(script, `export const options = { page: 'bench/harness.html', size: '320x180' };
      export default async ({ click, step, shot }) => { await click('button'); await step(0.2); await shot('it'); };`);
    const pictures = [];
    for (const [name, ...more] of [['fast'], ['all', '--draw-all']] as const) {
      const { code, err } = await run('tools/play.mjs', script, '--out', join(scratch, name), ...more);
      assert.equal(code, 0, err);
      pictures.push(readFileSync(join(scratch, name, 'it.png')));
    }
    assert.ok(pictures[0]?.equals(pictures[1] ?? Buffer.alloc(0)));
  });

  test('through a door to a page without a handle, and back', async () => {
    const script = join(scratch, 'door.play.mjs');
    writeFileSync(script, `export const options = { page: 'bench/harness.html', size: '320x180' };
      export default async ({ page, gan, step, expect, reload }) => {
        for (const _ of [1, 2]) {
          await page.evaluate(() => { location.href = '/listen.html'; });
          await step(0.2);
          expect((await gan('text')).includes('no words for it'), 'it says that it has nothing to say');
          expect(page.url().includes('listen'), page.url());
          await reload();
          await step(0.1);
          expect(page.url().includes('harness'), page.url());
        }
      };`);
    const { code, err } = await run('tools/play.mjs', script, '--out', join(scratch, 'door'), '--timeout', '40');
    assert.equal(code, 0, err);
  });

  test('a failed expectation leaves a message and a picture', async () => {
    const script = join(scratch, 'wrong.play.mjs');
    writeFileSync(script, `export const options = { page: 'bench/harness.html', size: '320x180' };
      export default async ({ expect, state }) => expect((await state()).clicks === 7, 'seven clicks');`);
    const { code, err } = await run('tools/play.mjs', script, '--out', join(scratch, 'wrong'));
    assert.equal(code, 1);
    assert.match(err, /expected: seven clicks/);
    assert.ok(existsSync(join(scratch, 'wrong/failed.png')));
  });

  test('the browser agrees with the texture arithmetic', async () => {
    const { code, err } = await shot('', '--do', `
      const gl = document.createElement('canvas').getContext('webgl2');
      const before = gan.look();
      const added = (key) => Math.round((gan.look()[key] - before[key]) * 1048576);
      const check = (what, got, want) => { if (got !== want) throw new Error(what + ': ' + got + ' instead of ' + want); };
      const array = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, array);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, 8);
      check('array', added('texMB'), 349525 * 4 * 8);
      const cube = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
      for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA16F, 64, 64, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
      check('cube', added('texMB'), 349525 * 4 * 8 + 5461 * 8 * 6);
      gl.deleteTexture(array);
      gl.deleteTexture(cube);
      check('deleted', added('texMB'), 0);
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, 64, 64);
      check('buffer', added('bufferMB'), 64 * 64 * 4 * 4);`);
    assert.equal(code, 0, err);
  });

  test('the budget is kept by the rig and broken by the stores', async () => {
    const view = (query: string) => run('tools/budget.mjs', '--page', 'bench/harness.html', '--query', query,
      '--cam', 'front', '--quality', 'low', '--size', '320x180');
    const [rig, stores] = [await view(''), await view('scene=stores')];
    assert.equal(rig.code, 0, rig.err);
    assert.equal(stores.code, 1);
    assert.match(stores.out, /draw calls [\d,]+ of 200 OVER/);
  });
});
