// The whole desk in a real browser: every sound through its channel, the crowd of them, the cuts, and a context that lives.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import * as esbuild from 'esbuild';
import { EVENTS } from '../../src/audio/effects/events.ts';
import { root, safeInline } from '../../tools/build.mjs';
import { openPage, playwright } from '../../tools/lib/browser.mjs';
import type { Bench } from './bench.ts';

const chromium = playwright()?.chromium;
const skip = chromium && existsSync(chromium.executablePath()) ? false : 'no Playwright with Chromium on this machine';

let dir = '';
let opened: Awaited<ReturnType<typeof openPage>>;
const run = <K extends keyof Bench>(name: K): ReturnType<Bench[K]> => opened.page.evaluate(`bench.${name}()`);

before(async () => {
  if (skip) return;
  dir = await mkdtemp(join(tmpdir(), 'lying-map-sound-'));
  const { outputFiles } = await esbuild.build({ absWorkingDir: root, entryPoints: ['tests/audio/bench.ts'], bundle: true, write: false, format: 'iife', target: 'es2022' });
  await writeFile(join(dir, 'bench.html'), `<!DOCTYPE html><button>press</button><script>${safeInline(outputFiles[0].text)}</script>`);
  opened = await openPage({ file: join(dir, 'bench.html') });
});
after(async () => {
  await opened?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

test('every event sounds, on time, at its level, without a click or a peak', { skip }, async () => {
  const reports = await run('everything');
  assert.equal(reports.length, Object.keys(EVENTS).length);
  for (const r of reports) {
    assert.ok(r.finite, `${r.name}: not a number`);
    assert.ok(r.before < -58, `${r.name}: the one before is still heard (${r.before.toFixed(0)} dB), so this proves nothing`);
    assert.ok(Math.abs(r.loudness - EVENTS[r.name].level) < 3, `${r.name}: ${r.loudness.toFixed(1)} LUFS, not ${EVENTS[r.name].level}`);
    assert.ok(Math.abs(r.late) < 5, `${r.name}: ${r.late.toFixed(1)} ms from its time`);
    assert.ok(r.clickIn < -40, `${r.name}: a click at the start, ${r.clickIn.toFixed(0)} dB`);
    assert.ok(r.clickOut < -70, `${r.name}: a click at the end, ${r.clickOut.toFixed(0)} dB`);
    assert.ok(r.peak < -1, `${r.name}: peak ${r.peak.toFixed(1)} dB`);
  }
  const by = (bus: string) => reports.filter((r) => r.bus === bus).map((r) => r.loudness);
  const postmark = reports.find((r) => r.name === 'postmark')!.loudness;
  assert.ok(reports.every((r) => r.name === 'postmark' || r.loudness < postmark), 'something is louder than the postmark');
  assert.ok(Math.max(...by('hand')) < -26, 'the hand is louder than it should be beside the land');
});

test('a wild player cannot overload it', { skip }, async () => {
  const { most, peak, finite } = await run('storm');
  assert.ok(finite);
  assert.ok(peak < -1, `peak ${peak.toFixed(2)} dB`);
  // 28; and those that are fading out for a dearer one, which at one new sound every 5 ms and 30 ms of fading are six.
  assert.ok(most > 15 && most <= 34, `${most} voices`);
});

test('ten quick undos are a run of notes, not a machine gun', { skip }, async () => {
  const { notes, peak, loudness } = await run('undos');
  const semitones = notes.slice(1).map((n, i) => 12 * Math.log2(n / notes[i]));
  const moved = semitones.filter((s) => Math.abs(s) > 0.8).length;
  assert.ok(moved >= 7, `${semitones.map((s) => s.toFixed(1))}`);
  assert.ok(semitones.slice(0, 5).every((s) => s < 0.3), `${semitones.map((s) => s.toFixed(1))}`);
  assert.ok(peak < -10 && loudness < EVENTS.undo.level + 6, `peak ${peak.toFixed(1)} dB, ${loudness.toFixed(1)} LUFS`);
});

test('stopping, hushing, sliders and ducking make no click', { skip }, async () => {
  const { alone, ...cuts } = await run('cuts');
  for (const [name, c] of Object.entries(cuts)) assert.ok(c.corner < alone.corner + 2, `${name}: ${c.corner.toFixed(1)} dB, alone ${alone.corner.toFixed(1)} dB`);
  assert.ok(cuts.slider.after < -60, 'the slider at nought leaves something');
  assert.ok(await run('takenBack') < -100, 'a sound taken back before it began is heard');
});

test('what is soft goes through untouched, what is too loud is held', { skip }, async () => {
  const { soft, loud } = await run('desk');
  assert.ok(Math.abs(soft.change) < 0.3, `a soft tone changes by ${soft.change.toFixed(2)} dB`);
  assert.ok(Math.abs(soft.late) < 0.5, `${soft.late.toFixed(2)} ms late`);
  assert.ok(loud.highest < -1, `${loud.highest.toFixed(2)} dB`);
});

test('a context that never wakes leaves the game silent, not stuck', { skip }, async () => {
  const { page, errors } = opened;
  const said = await page.evaluate(async () => {
    const context = new AudioContext();
    await context.suspend();
    context.resume = () => new Promise(() => {});
    const sounds = new (window as any).Sounds({ make: () => context });
    const start = performance.now();
    const awake = await sounds.wake();
    sounds.room({ lake: 1 });
    sounds.pen('rub', { speed: 5, angle: 0 });
    sounds.tick();
    sounds.pause();
    const again = await sounds.resume();
    return { awake, again, until: sounds.play('postmark').until, waited: performance.now() - start };
  });
  assert.deepEqual([said.awake, said.again, said.until], [false, false, 0]);
  assert.ok(said.waited < 5000, `${said.waited.toFixed(0)} ms`);
  assert.deepEqual(errors, []);
});

test('it lives: silent before a press, then sounding, pausing and going on', { skip }, async () => {
  const { page, errors } = opened;
  await page.evaluate(() => {
    const w = window as any;
    w.sounds = new w.Sounds();
    w.sounds.wakeOn(window);
    w.sounds.play('postmark');
    w.sounds.pen('draw', { speed: 5 });
    w.sounds.room({ air: 1 });
    w.sounds.tick();
  });
  assert.equal(await page.evaluate('sounds.engine.live'), false);
  await page.click('button');
  await page.waitForFunction('sounds.engine.live', null, { timeout: 5000 });
  const count = await page.evaluate(() => {
    const { sounds } = window as any;
    sounds.room({ air: 1 });
    sounds.tick();
    sounds.pen('draw', { speed: 5, angle: 1 });
    const { until, stop } = sounds.play('sheep', { at: sounds.now + 0.05 });
    stop();
    sounds.play('postmark');
    return [until > sounds.now, sounds.sounding(sounds.now + 0.01)];
  });
  assert.deepEqual(count, [true, 1]);

  await page.evaluate('sounds.pause()');
  await page.waitForFunction('sounds.engine.context.state === "suspended"', null, { timeout: 3000 });
  const stood = await page.evaluate('sounds.now');
  await page.waitForTimeout(80);
  assert.equal(await page.evaluate('sounds.now'), stood, 'time goes on in the pause');
  assert.equal(await page.evaluate('sounds.play("boot").until'), 0);
  assert.equal(await page.evaluate('sounds.resume()'), true);
  await page.waitForFunction(`sounds.now > ${stood}`, null, { timeout: 3000 });
  await page.evaluate('sounds.engine.close()');
  assert.equal(await page.evaluate('sounds.play("boot").until'), 0);
  assert.deepEqual(errors, []);
});
