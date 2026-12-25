/** Music in a real browser, whose server sends files only from their beginning: title page, radio, five notes, a broken file. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';

const FOLDER = join(ROOT, 'public/audio/music');
/**
 * How long something may take that takes a second on a quiet machine. Nothing here asks how fast it goes: what came
 * after what, and at which place of a song, stands in the log of the music, and stays there however late one looks.
 */
const PATIENCE = { timeout: 40_000 };
const LIMIT = 120_000;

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
  }, LIMIT);
  afterAll(async () => {
    await game?.close();
  });

  const music = () => page.evaluate(() => __sc.music());
  const hears = (id, after = 0) => page.waitForFunction(([song, time]) => __sc.song()?.id === song && __sc.song().time > time, [id, after], PATIENCE);
  /** The first line of the log after the given number of them that says this. */
  const logged = async (what, after = 0) => {
    await page.waitForFunction(([wanted, from]) => __sc.music().log.slice(from).some((line) => line.what === wanted), [what, after], PATIENCE);
    return (await music()).log.slice(after).find((line) => line.what === what);
  };

  it('the title song begins at its beginning, ends with the sea, and begins again', async () => {
    await page.evaluate(() => __sc.musicPage('title'));
    await hears('small-change', 0.3);
    await page.evaluate(() => __sc.musicJump(-1.5));
    await logged('end');
    const { log } = await music();
    const course = log.map(({ what }) => what);
    expect(course.slice(0, 7)).toEqual(['part', 'part', 'sea', 'start', 'join', 'end', 'sea']);
    expect(log[3]).toMatchObject({ id: 'small-change', at: 0 });
    expect(log[4]?.at).toBeGreaterThan(138);
    expect(await logged('start', 7)).toMatchObject({ id: 'small-change', at: 0 });
    expect(await page.evaluate(() => __sc.sounds().some(({ why, not }) => why === 'loop sea of the title' && !not))).toBe(true);
    await page.evaluate(() => __sc.musicPage(null));
  }, LIMIT);

  it('the radio plays when the sign is turned, can be switched off, and has gone on meanwhile', async () => {
    await page.evaluate(() => __sc.do({ type: 'shop.open' }));
    await hears('low-tide-bossa', 0.5);
    const { length } = (await music()).log;
    await page.evaluate(() => __sc.do({ type: 'radio.switch', on: false }));
    const off = await logged('off', length);
    await page.waitForFunction(() => __sc.song() === null, null, PATIENCE);
    await page.evaluate(() => __sc.do({ type: 'radio.switch', on: true }));
    const back = await logged('join', length);
    await hears('low-tide-bossa', back.at);
    // The song has gone on for as long as nobody heard it.
    expect(back.at).toBeGreaterThan(off.at);
    expect(back.at - off.at).toBeCloseTo(back.time - off.time, 0);
  }, LIMIT);

  it('the five notes are played, on their own loudspeaker', async () => {
    await page.waitForFunction(() => {
      window.lengthsPlayed.length = 0;
      __sc.sting('lamp');
      return window.lengthsPlayed.some((length) => Math.abs(length - 2.4) < 0.1);
    }, null, { ...PATIENCE, polling: 3000 });
    const { log } = await music();
    expect(log.findLast(({ what }) => what === 'sting')).toMatchObject({ part: 'open' });
  }, LIMIT);

  it('a broken file is written down, and the next one plays', async () => {
    // One that nobody has played so far: of the others the browser may have kept a good copy.
    await page.route('**/cash-up.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'no music at all' }));
    await page.evaluate(() => __sc.musicPlay('small-change'));
    await hears('small-change', 0.2);
    const { length } = (await music()).log;
    await page.evaluate(() => __sc.musicPlay('cash-up'));
    expect(await logged('failed', length)).toMatchObject({ id: 'cash-up' });
    const next = await logged('start', (await music()).log.findLastIndex(({ what }) => what === 'failed'));
    expect(next.id).not.toBe('cash-up');
    await hears(next.id, 0.2);
    expect(await page.evaluate(() => __sc.errors())).toEqual([expect.stringContaining('Cash Up does not play')]);
    expect(await page.evaluate(() => __sc.unheard())).toEqual([]);
    // The log writes it to the console as well, and nothing else is there.
    expect(game.problems).toEqual([expect.stringContaining('Cash Up does not play')]);
  }, LIMIT);
});
