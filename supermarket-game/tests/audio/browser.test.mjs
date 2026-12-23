/** Sound in a real browser. Nobody listens here, so it is measured: offline, sample by sample, and live by its diary. */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

/** Chromium's compressor needs a moment before it lets everything through; nothing that is measured begins earlier. */
const START = 0.3;

describe.skipIf(!hasBrowser())('sound in the browser', () => {
  let game;
  let page;
  beforeAll(async () => {
    game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
    page = game.page;
  }, 60_000);
  afterAll(async () => {
    await game?.close();
  });

  async function render(script, seconds) {
    const { channels, ...rest } = await page.evaluate(([list, length]) => __sc.renderSounds(list, length), [script, seconds]);
    const [left, right] = channels.map((text) => {
      const bytes = Buffer.from(text, 'base64');
      return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    });
    return { ...rest, left, right };
  }
  const peak = (samples) => samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  const energy = (samples, from = 0, to = samples.length / 44100) => samples.subarray(from * 44100, to * 44100).reduce((sum, x) => sum + x * x, 0);
  /** The sharpest bend in the wave: a click has one that no real sound has. */
  const bend = (samples) => samples.reduce((most, x, i) => (i < 2 ? 0 : Math.max(most, Math.abs(x - 2 * samples[i - 1] + samples[i - 2]))), 0);
  const steady = { loose: [0, 0], gap: 0 };

  const LOUD = ['carton_flat', 'drawer_open', 'furniture_put', 'pour_glass', 'scan', 'bell_glad', 'imprint_back', 'row_full', 'coin_tray', 'carton_put'];

  it('thirty sounds in the same moment do not clip', async () => {
    const script = Array.from({ length: 30 }, (_, i) => ({ time: START, id: LOUD[i % 10], options: { ...steady, most: 9, ...(LOUD[i % 10] === 'scan' ? { note: 80 + i } : {}) } }));
    const { left, right, most, diary } = await render(script, 2);
    expect(diary.filter(({ not }) => not)).toEqual([]);
    expect(most).toBe(30);
    expect(peak(left)).toBeGreaterThan(0.3);
    expect(Math.max(peak(left), peak(right))).toBeLessThan(10 ** (-1 / 20));
  });

  it('there are never more voices than allowed, and the important ones stay', async () => {
    const steps = Array.from({ length: 50 }, (_, i) => ({ time: START + i * 0.002, id: 'drawer_open', options: { ...steady, most: 99, weight: i % 2 } }));
    const { most, diary } = await render([...steps, { time: START + 0.12, id: 'step_wood', options: { ...steady, weight: 0 } }], 1.4);
    expect(most).toBeLessThanOrEqual(32);
    expect(diary.at(-1)).toMatchObject({ id: 'step_wood', not: 'no room' });
    expect(diary.filter(({ id, not }) => id === 'drawer_open' && not).length).toBeLessThan(25);
  });

  it('voices that give way do not click', async () => {
    const notes = Array.from({ length: 24 }, (_, i) => ({ time: START + i * 0.031, id: 'scan', options: { ...steady, note: 77 + (i % 5) } }));
    const cut = await render(notes.map((step) => ({ ...step, options: { ...step.options, most: 1 } })), 1.6);
    const free = await render(notes.map((step) => ({ ...step, options: { ...step.options, most: 30 } })), 1.6);
    expect(cut.most).toBeLessThanOrEqual(2);
    expect(free.most).toBeGreaterThan(5);
    expect(bend(cut.left)).toBeLessThan(bend(free.left) * 1.15);
  });

  it('loops begin, go round and change their volume without a click', async () => {
    const veil = (time, change) => ({ time, veil: { dialogue: false, glasses: false, paused: false, ...change } });
    const { left } = await render([{ time: START, id: 'fridge', loop: true }, veil(7.5, { paused: true }), veil(8.2, {}), veil(9, { glasses: true })], 10);
    // The joint is six seconds after the start. A hum has no sharp corner anywhere.
    const calm = bend(left.subarray(2 * 44100, 5 * 44100));
    expect(bend(left)).toBeLessThan(calm * 1.4);
    expect(energy(left, 7.9, 8.2)).toBeLessThan(energy(left, 7, 7.3) * 0.01);
    expect(energy(left, 8.7, 9)).toBeGreaterThan(energy(left, 7, 7.3) * 0.5);
  });

  it('what is soft goes through the limiter as it is', async () => {
    const play = (db) => render([{ time: START, id: 'carton_put', options: { ...steady, db } }], 1);
    const [soft, loud] = [await play(-20), await play(-8)];
    expect(20 * Math.log10(peak(loud.left) / peak(soft.left))).toBeCloseTo(12, 0);
    // A single sound in the middle keeps its level: half of its energy in each ear.
    expect(peak(soft.left)).toBeCloseTo(peak(soft.right), 4);
  });

  it('starts with the exact beginning of a sound', async () => {
    const { left } = await render([{ time: START, id: 'scan', options: { ...steady, note: 89 } }], 0.6);
    const heard = peak(left) * 0.1;
    const first = left.findIndex((x) => Math.abs(x) > heard) / 44100;
    // Six milliseconds of it are the limiter, which looks ahead.
    expect(first - START).toBeGreaterThan(0);
    expect(first - START).toBeLessThan(0.012);
  });

  it('is on the side where it happens, and behind a wall it is dull', async () => {
    const at = (x, z) => render([{ time: START, id: 'carton_flat', options: { ...steady, at: { x, y: 0.5, z } } }], 1);
    const [left, right, street] = [await at(0.5, -3), await at(7.5, -3), await at(4, 3)];
    expect(energy(left.left)).toBeGreaterThan(energy(left.right) * 3);
    expect(energy(right.right)).toBeGreaterThan(energy(right.left) * 3);
    const sharp = ({ left: wave }) => wave.reduce((sum, x, i) => sum + (i ? (x - wave[i - 1]) ** 2 : 0), 0) / energy(wave);
    expect(sharp(street)).toBeLessThan(sharp(left) * 0.3);
  });

  it('what passes by goes from one side to the other', async () => {
    const ear = { x: 4, y: 1.6, z: 3, heading: 0 };
    const looks = Array.from({ length: 38 }, (_, i) => ({ time: START + i * 0.1, ear }));
    // Seen towards the harbour, +x is on the left.
    const { left, right } = await render([...looks, { time: START, id: 'bicycle', options: { ...steady, at: { x: 14, y: 0.6, z: 6 }, to: { x: -6, y: 0.6, z: 6 } } }], 4.2);
    expect(energy(left, 0.6, 1.4)).toBeGreaterThan(energy(right, 0.6, 1.4) * 2);
    expect(energy(right, 2.8, 3.6)).toBeGreaterThan(energy(left, 2.8, 3.6) * 2);
  });

  it('waits for a click, survives a hidden page, and tells what it did', async () => {
    expect(await page.evaluate(() => __sc.soundState())).toBe('waiting');
    await page.evaluate(() => __sc.hour(9));
    await page.evaluate(() => __sc.advance(0.2));
    // Before the click nothing is heard, but the diary already knows what it would have been.
    const shy = await page.evaluate(() => (__sc.do({ type: 'player.pose', x: 5, z: -2, heading: 0, pitch: 0, crouched: false }), __sc.advance(0.3).then(() => __sc.sounds())));
    expect(shy.every(({ not }) => not === 'blocked')).toBe(true);

    await page.mouse.click(200, 200);
    await page.waitForFunction(() => __sc.soundState() === 'running');
    await page.evaluate(() => __sc.player.place(4.4, -1, Math.PI));
    for (const key of ['KeyW', 'KeyS']) {
      await page.keyboard.down(key);
      await page.evaluate(() => __sc.advance(1.4));
      await page.keyboard.up(key);
    }
    const heard = await page.evaluate(() => __sc.sounds().filter(({ not }) => !not));
    expect(heard.filter(({ id }) => id === 'step_wood').length).toBeGreaterThan(3);
    expect(heard.map(({ why }) => why)).toEqual(expect.arrayContaining(['a step of the player', 'loop room', 'loop sea']));

    const hide = (hidden) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await page.waitForFunction(() => __sc.soundState() === 'resting');
    await hide(false);
    await page.waitForFunction(() => __sc.soundState() === 'running');
    const before = await page.evaluate(() => (__sc.sounds().length));
    await page.evaluate(() => __sc.advance(0.6));
    const again = await page.evaluate((from) => __sc.sounds().slice(from).filter(({ not }) => !not).map(({ why }) => why), before);
    expect(again).toContain('loop room');
    expect(await page.evaluate(() => [__sc.errors(), __sc.unheard()])).toEqual([[], []]);
    expect(game.problems).toEqual([]);
  });

  it('plays songs, fades from one to the next, and knows their chords', async () => {
    const table = await page.context().newPage();
    await table.goto(`${game.url}?test=1&stage=sounds`);
    await table.waitForFunction(() => window.__sc);
    await table.evaluate(() => __sc.ready);
    await table.evaluate(() => __sc.live(true));
    const press = (name) => table.getByRole('button', { name, exact: true }).click();
    const hears = (id, after) => table.waitForFunction(([song, time]) => __sc.song()?.id === song && __sc.song().time > time && __sc.song().chord, [id, after]);

    await press('from the radio on the counter');
    await press('Low Tide Bossa');
    await hears('low-tide-bossa', 0.6);
    // The best of a few tries: on a crowded machine the sound itself falls behind now and then.
    let drift = Infinity;
    for (let i = 0; i < 8 && drift >= 0.15; i++) {
      const [before, clock] = await table.evaluate(() => [__sc.song().time, performance.now()]);
      await table.waitForTimeout(600);
      const [after, later] = await table.evaluate(() => [__sc.song().time, performance.now()]);
      drift = Math.min(drift, Math.abs(after - before - (later - clock) / 1000));
    }
    expect(drift).toBeLessThan(0.15);

    await press('Cash Up');
    await hears('cash-up', 1.1);
    // Notes follow the song: B flat major from now on.
    await press('Sell a full basket');
    const scans = await table.evaluate(() => __sc.sounds().filter(({ id }) => id === 'scan'));
    expect(scans).toHaveLength(14);
    expect(scans.filter(({ not }) => not)).toEqual([]);
    await press('no music');
    await table.waitForFunction(() => __sc.song() === null);
    expect(await table.evaluate(() => __sc.errors())).toEqual([]);
    await table.close();
  }, 40_000);

  it('runs on silently where the browser allows no sound, or knows none', async () => {
    for (const refuse of [
      () => {
        window.AudioContext = function refused() {
          throw new DOMException('No sound here', 'NotAllowedError');
        };
      },
      () => {
        delete window.AudioContext;
        delete window.OfflineAudioContext;
        delete window.Audio;
      },
    ]) {
      const quiet = await page.context().newPage();
      const problems = [];
      quiet.on('pageerror', (error) => problems.push(String(error)));
      quiet.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
      await quiet.addInitScript(refuse);
      await quiet.goto(`${game.url}?test=1&preset=slice&blind=1`);
      await quiet.waitForFunction(() => window.__sc);
      await quiet.evaluate(() => __sc.ready);
      await quiet.mouse.click(200, 200);
      await quiet.evaluate(() => __sc.advance(1));
      expect(await quiet.evaluate(() => __sc.soundState())).toBe('silent');
      await quiet.mouse.click(210, 210);
      expect(await quiet.evaluate(() => __sc.errors())).toEqual([]);
      expect(problems).toEqual([]);
      await quiet.close();
    }
  });
});
