/** Music in a real browser, whose server sends files only from their beginning: title page, radio, five notes, a broken file. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const FOLDER = join(ROOT, 'public/audio/music');

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

it('every file is there', () => {
  const { stings } = JSON.parse(readFileSync(join(FOLDER, 'stings.json'), 'utf8'));
  expect(stings).toHaveLength(28);
  for (const { file } of stings) expect(statSync(join(FOLDER, file)).size).toBeGreaterThan(5000);
  for (const id of ['small-change', 'low-tide-bossa', 'cash-up', 'small-change-dots-way', 'before-opening', 'before-opening-again', 'the-crate-on-saturday']) expect(existsSync(join(FOLDER, `${id}.mp3`))).toBe(true);
});

describe.skipIf(!hasBrowser())('music in the browser', () => {
  let game;
  let page;
  beforeAll(async () => {
    game = await openGame({ query: { test: 1, preset: 'slice', blind: 1 } });
    page = game.page;
    // What is played from memory, by its length: the five notes are.
    await page.evaluate(() => {
      window.lengthsPlayed = [];
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...when) {
        window.lengthsPlayed.push(this.buffer.duration);
        return start.apply(this, when);
      };
    });
    await page.mouse.click(200, 200);
    await page.waitForFunction(() => __sc.soundState() === 'running');
    await page.evaluate(() => __sc.live(true));
  }, 60_000);
  afterAll(async () => {
    await game?.close();
  });

  const music = () => page.evaluate(() => __sc.music());
  const hears = (id, after = 0) => page.waitForFunction(([song, time]) => __sc.song()?.id === song && __sc.song().time > time, [id, after], { timeout: 8000 });

  it('the title song begins at its beginning, ends with the sea, and begins again', async () => {
    await page.evaluate(() => __sc.musicPage('title'));
    await hears('small-change', 0.3);
    expect((await music()).time).toBeLessThan(3);
    await page.evaluate(() => __sc.musicJump(-1.5));
    await hears('small-change', 139);
    await page.waitForFunction(() => __sc.music().song === null, null, { timeout: 8000 });
    const { log, next } = await music();
    expect(log.map(({ what }) => what)).toEqual(['part', 'part', 'sea', 'start', 'join', 'end', 'sea']);
    expect(next).toBe('small-change');
    expect(await page.evaluate(() => __sc.sounds().some(({ why, not }) => why === 'loop sea of the title' && !not))).toBe(true);
    await page.evaluate(() => __sc.musicPage(null));
  }, 20_000);

  it('the radio plays when the sign is turned, can be switched off, and has gone on meanwhile', async () => {
    await page.evaluate(() => __sc.do({ type: 'shop.open' }));
    await hears('low-tide-bossa', 0.5);
    await page.evaluate(() => __sc.do({ type: 'radio.switch', on: false }));
    await page.waitForFunction(() => __sc.song() === null);
    const before = (await music()).time;
    await page.evaluate(() => __sc.do({ type: 'radio.switch', on: true }));
    await hears('low-tide-bossa', before);
    expect((await music()).time).toBeLessThan(before + 3);
  }, 20_000);

  it('the five notes are played, on their own loudspeaker', async () => {
    await page.waitForFunction(() => {
      window.lengthsPlayed.length = 0;
      __sc.sting('lamp');
      return window.lengthsPlayed.some((length) => Math.abs(length - 2.4) < 0.1);
    }, null, { timeout: 8000, polling: 3000 });
    const { log } = await music();
    expect(log.at(-1)).toMatchObject({ what: 'sting', part: 'open' });
  }, 20_000);

  it('a broken file is written down, and the next one plays', async () => {
    await page.route('**/low-tide-bossa.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'no music at all' }));
    await page.evaluate(() => __sc.musicPlay('small-change'));
    await hears('small-change', 0.2);
    await page.evaluate(() => __sc.musicPlay('low-tide-bossa'));
    await page.waitForFunction(() => __sc.errors().length > 0, null, { timeout: 8000 });
    await hears('cash-up', 0.2);
    expect(await page.evaluate(() => __sc.errors())).toEqual([expect.stringContaining('Low Tide Bossa does not play')]);
    expect(await page.evaluate(() => __sc.unheard())).toEqual([]);
    // The log writes it to the console as well, and nothing else is there.
    expect(game.problems).toEqual([expect.stringContaining('Low Tide Bossa does not play')]);
  }, 25_000);
});
