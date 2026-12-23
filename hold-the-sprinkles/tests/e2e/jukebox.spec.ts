// The jukebox in the browser (docs/SPEC.md, "Sound and music", Music; M6-22, M6-11).
// Walked up to with the keys, in English and in Turkish, its prompt names it
// and what it plays; Interact goes round Off and the three moods (Morning
// Shift, Lunch Rush, Closing Time), each heard on the music bus, and Off stops
// it; the choice outlasts a reload (and with the music Off, the band's kit is
// not even made). The settings offer the same four on one line and play the
// one chosen. Under the silence after the last sprinkle the band ducks, and
// comes back after the bell. What the band costs is measured here, in the test
// build: the kit's time and bytes (built in a worker; without one, on the page
// in short tasks), the bytes held while it plays (which do not grow), the
// main-thread time per bar, and the JavaScript heap it adds. The hooks stage
// where the player stands and read the music bus (test builds only); the keys
// are real.

import type { Page } from '@playwright/test';
import type { JukeboxProbe } from '../../src/audio/jukebox.ts';
import { AHEAD } from '../../src/audio/jukebox.ts';
import { MOODS, choiceNameKey, musicChoices, type LayerId } from '../../src/content/music.ts';
import { passProp } from '../../src/content/pass.ts';
import { ZONES } from '../../src/content/zones.ts';
import { tIn, type Locale, type StrKey } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';
import { LAST_ONE } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the music; its pictures are of the settings screen.
test.use({ paint: 'looked at' });

const juke = passProp('jukebox');
/** Level on the music bus (RMS) above which the band is heard, and below which it is silent. */
const HEARD = 0.002;
const SILENT = 1e-4;

const music = (page: Page): Promise<JukeboxProbe> => page.evaluate(() => window.__hts!.music()!);
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);
/** Frames of a tenth of a second (the world's clock is frozen; the audio clock runs on). */
const tick = (page: Page, secs = 0.1, fps = 10): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f), [secs, fps] as const);
const promptFor = (lang: Locale, name: string): string => tIn(lang, 'hud.jukebox', { key: '', name }).trim();
/** The prompt's words before the name: the jukebox's own name. */
const jukeboxWord = (lang: Locale): string => promptFor(lang, '').replace(/:.*/, '');
/** The parts a mood has in at a number of zones certified (its row's layers). */
const partsAt = (id: string, zones: number): Record<LayerId, number> => {
  const row = MOODS.find((m) => m.id === id)!;
  return Object.fromEntries(row.layers.map((l) => [l.id, zones >= l.zones ? 1 : 0])) as Record<LayerId, number>;
};
const promptText = async (page: Page): Promise<string> => (await page.locator('.hud-prompt').textContent()) ?? '';
/** Metres from the player to the jukebox. */
const fromJukebox = (page: Page): Promise<number> =>
  page.evaluate(
    ([x, y, rm, rt]) => {
      const p = window.__hts!.state().player as { u: number; v: number };
      // angles round the donut, taken the short way
      const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
      return Math.hypot(wrap(p.u - x / rm) * rm, wrap(p.v - y / rt) * rt);
    },
    [juke.x, juke.y, R_MAJOR, R_TUBE] as const,
  );

/** Load a fresh shift (in a language), run the staging code in the page, and be at work with the world frozen. */
async function begin(page: Page, stage = '', lang: Locale = 'en'): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=test&lang=${lang}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, stage);
  await page.click('.overlay');
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().context)) as string).toBe('play');
}

/** Out of the jukebox's reach, in front of it, facing it. */
const IN_FRONT = `
  h.teleport(${(juke.x + 2.6 * Math.cos(juke.facing)) / R_MAJOR}, ${(juke.y + 2.6 * Math.sin(juke.facing)) / R_TUBE});
  h.look(${juke.facing + Math.PI}, 0);
  h.advance(0.2, 10);`;

/** Reload, and be back at work in front of the jukebox with the world frozen. */
async function reload(page: Page): Promise<void> {
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, IN_FRONT);
  await page.click('.overlay');
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().context)) as string).toBe('play');
}

/** Walk toward the jukebox (W held) until its prompt shows. */
async function walkUp(page: Page, lang: Locale = 'en'): Promise<void> {
  expect(await promptText(page)).not.toContain(jukeboxWord(lang));
  const d0 = await fromJukebox(page);
  expect(d0).toBeGreaterThan(juke.range + 0.4);
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 40 && !(await promptText(page)).includes(jukeboxWord(lang)); i++) await tick(page, 0.1, 10);
  await page.keyboard.up('KeyW');
  await tick(page, 0.3, 10);
  const d = await fromJukebox(page);
  expect(d).toBeLessThan(juke.range + 0.4);
  expect(d0 - d).toBeGreaterThan(0.5);
}

/** Interact, as the keyboard does it. */
async function press(page: Page): Promise<void> {
  await page.keyboard.press('KeyE');
  await tick(page, 1 / 60, 60);
  await tick(page, 0.1, 10);
}

/** The band is heard on the music bus, playing `mood`. */
async function heard(page: Page, mood: string): Promise<JukeboxProbe> {
  // the jukebox takes up a new choice at its next pump: until then the mood before may still be playing
  await expect.poll(async () => (await music(page)).mood, { timeout: 30_000 }).toBe(mood);
  await expect.poll(async () => (await music(page)).playing, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await music(page)).level, { timeout: 15_000 }).toBeGreaterThan(HEARD);
  const m = await music(page);
  expect(m.mood).toBe(mood);
  expect(m.ready).toBe(true);
  return m;
}

/** Nothing on the music bus, and no band holding a voice. */
async function silent(page: Page): Promise<JukeboxProbe> {
  await expect.poll(async () => (await music(page)).level, { timeout: 10_000 }).toBeLessThan(SILENT);
  await expect.poll(async () => (await music(page)).mood).toBeNull();
  const m = await music(page);
  expect(m.playing).toBe(false);
  return m;
}

for (const lang of ['en', 'tr'] as const) {
  test(`walked up to with the keys (${lang}), the jukebox goes round Off and the three moods, and the choice outlasts a reload`, async ({ page }) => {
    test.setTimeout(300_000);
    const named = (key: StrKey): string => promptFor(lang, tIn(lang, key));
    const prompt = page.locator('.hud-prompt');
    await begin(page, IN_FRONT, lang);
    // the first shift: the first mood plays from the start (the piano and the bass)
    let m = await heard(page, 'morning');
    expect(m.choice).toBe('morning');
    expect(m.zones).toBe(1);
    expect(m.parts).toMatchObject({ keys: 1, bass: 1, brushes: 0, walk: 0, vibes: 0, kit: 0 });
    const withBand = m.voices;
    expect(withBand).toBeGreaterThanOrEqual(1);

    // up to the jukebox: its prompt names it and what it plays
    await walkUp(page, lang);
    await expect(prompt).toContainText(named('music.morning'));
    let ui = (await sounds(page)).ui ?? 0;

    // Interact goes round: Lunch Rush, Closing Time, Off, Morning Shift, each named as it comes, each a click
    for (const next of ['lunch', 'closing', 'off', 'morning'] as const) {
      await press(page);
      await expect(prompt).toContainText(named(choiceNameKey(next) as StrKey));
      expect((await sounds(page)).ui ?? 0).toBe(++ui);
      if (next === 'off') {
        // Off: the band fades out, the music bus falls silent, the band's voice is given back (D437: at the
        // jukebox's first pump after the fade has ended, a tenth of a second on a quiet page and later on a busy
        // one, so it is waited for; the bus is silent as soon as the fade's sources stop, a little before)
        m = await silent(page);
        expect(m.choice).toBe('off');
        await expect.poll(async () => (await music(page)).voices, { timeout: 5_000 }).toBeLessThanOrEqual(withBand - 1);
      } else {
        // a mood: that mood plays (a new performance), the parts this far into the shift with it
        m = await heard(page, next);
        expect(m.choice).toBe(next);
        expect(m.parts).toMatchObject(partsAt(next, 1));
      }
    }

    // on to Closing Time; reloaded, Closing Time plays again and the jukebox names it
    await press(page);
    await press(page);
    await expect(prompt).toContainText(named('music.closing'));
    await reload(page);
    m = await heard(page, 'closing');
    expect(m.choice).toBe('closing');
    await walkUp(page, lang);
    await expect(prompt).toContainText(named('music.closing'));

    // and Off; reloaded, it is still Off, and nothing of the band is made
    await press(page);
    await expect(prompt).toContainText(named('music.off'));
    await silent(page);
    await reload(page);
    await page.waitForTimeout(3000);
    m = await music(page);
    expect(m.choice).toBe('off');
    expect(m.mood).toBeNull();
    expect(m.ready).toBe(false);
    expect(m.kitBytes).toBe(0);
    expect(m.level).toBeLessThan(SILENT);
    await walkUp(page, lang);
    await expect(prompt).toContainText(named('music.off'));
  });
}

test('the settings offer Off and the three moods on one line, in English and in Turkish, and play the one chosen', async ({ page }) => {
  test.setTimeout(240_000);
  for (const lang of ['en', 'tr'] as const) {
    await begin(page, '', lang);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.screen('settings');
      h.advance(0.5, 10, { drawEvery: 5 });
    });
    const row = page.locator('.set-row', { has: page.locator('#set-music-label') });
    await row.scrollIntoViewIfNeeded();
    const buttons = row.locator('.set-choice');
    await expect(buttons).toHaveText(musicChoices().map((c) => tIn(lang, choiceNameKey(c) as StrKey)));
    // at 1280 x 800 the four sit on one line, inside the settings, none of them cut short
    const fit = await row.evaluate((el) => {
      const body = el.closest('.settings-body')!.getBoundingClientRect();
      const bs = [...el.querySelectorAll<HTMLElement>('.set-choice')];
      const r = bs.map((b) => b.getBoundingClientRect());
      return {
        // (the chosen one is drawn pressed in, 2 px down: its place in the line is its offset)
        oneLine: bs.every((b) => b.offsetTop === bs[0].offsetTop),
        inside: r.every((x) => x.left >= body.left && x.right <= body.right),
        uncut: bs.every((b) => b.scrollWidth <= b.clientWidth),
        width: window.innerWidth,
      };
    });
    await page.locator('.settings-body').screenshot({ path: test.info().outputPath(`settings-music-${lang}.png`) });
    expect(fit).toEqual({ oneLine: true, inside: true, uncut: true, width: 1280 });
    // a mood chosen there plays, the same stored choice as the jukebox's
    for (const mood of ['closing', 'lunch'] as const) {
      await row.locator(`.set-choice[data-value="${mood}"]`).click();
      await expect(row.locator(`.set-choice[data-value="${mood}"]`)).toHaveAttribute('aria-checked', 'true');
      await heard(page, mood);
    }
    await row.locator('.set-choice[data-value="off"]').click();
    await silent(page);
  }
});

test('under the silence after the last sprinkle the band ducks, and after the bell it comes back', async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page, LAST_ONE);
  let m = await heard(page, 'morning');
  expect(m.ducked).toBe(false);
  // the reference shift at its end: every zone certified and the party's new records up, so the whole band plays
  expect(m.zones).toBe(ZONES.length);
  expect(m.records).toBe(true);
  expect(m.parts).toMatchObject({ keys: 1, bass: 1, brushes: 1, walk: 1, vibes: 1, kit: 1 });
  // the last one, plucked through the rules: the world falls silent, the band with it
  await page.evaluate((use) => {
    const h = window.__hts!;
    const at = h.state().lastAt as [number, number];
    h.lookAt(at[0], at[1], 0.12);
    h.advance(0.5, 10);
    const tg = h.nearestTarget();
    if (!tg) throw new Error('the last one is not within reach');
    h.look(tg.yaw, tg.pitch);
    h.advance(0.2, 10);
    h.play(30, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: use }, 1 / 60);
    if (h.state().remaining !== 0) throw new Error('the last one is still there');
  }, BTN_USE);
  m = await music(page);
  expect(m.ducked).toBe(true);
  await expect.poll(async () => (await music(page)).level, { timeout: 5_000 }).toBeLessThan(SILENT);
  // the band plays on under it (it is ducked, not stopped; the staging above may have held the page up longer
  // than was scheduled ahead, and the band picks up again from the next bar)
  await expect.poll(async () => (await music(page)).playing, { timeout: 10_000 }).toBe(true);
  expect((await music(page)).level).toBeLessThan(SILENT);
  // the silence runs its course and the bell rings by itself: the band comes back, slowly
  await tick(page, 1.8, 18);
  expect(await page.evaluate(() => window.__hts!.state().bellDue)).toBe(true);
  m = await music(page);
  expect(m.ducked).toBe(false);
  expect(m.level).toBeLessThan(SILENT);
  await expect.poll(async () => (await music(page)).level, { timeout: 10_000 }).toBeGreaterThan(HEARD);
});

test('what the band costs: the kit made in a worker, bytes that do not grow, a little main-thread time per bar', async ({ page }) => {
  test.setTimeout(240_000);
  // with the music Off from the start, the heap without the band
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.settings({ music: 'off' }));
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  const cdp = await page.context().newCDPSession(page);
  /** The JavaScript heap after a collection: its objects, and the memory behind its typed arrays (held outside it). */
  const heap = async (): Promise<{ used: number; backing: number }> => {
    await cdp.send('HeapProfiler.collectGarbage');
    const u = (await cdp.send('Runtime.getHeapUsage')) as { usedSize: number; backingStorageSize?: number };
    return { used: u.usedSize, backing: u.backingStorageSize ?? Number.NaN };
  };
  await page.waitForTimeout(1000);
  const heap0 = await heap();
  expect((await music(page)).ready).toBe(false);

  // the mood chosen (from the settings, as the settings screen does): the kit is made, the band plays
  const t0 = Date.now();
  await page.evaluate(() => window.__hts!.settings({ music: 'morning' }));
  await heard(page, 'morning');
  const firstHeard = (Date.now() - t0) / 1000;
  await page.waitForTimeout(8000);
  const early = await music(page);
  await page.waitForTimeout(16_000);
  const late = await music(page);
  const heap1 = await heap();
  // the bytes held stay as they were (the buffers are reused); bars go on being handed out, a few seconds ahead
  expect(late.bandBytes).toBe(early.bandBytes);
  expect(late.bars).toBeGreaterThan(early.bars + 3);
  expect(late.ahead).toBeLessThan(AHEAD + 240 / 76 + 0.5);
  expect(late.ahead).toBeGreaterThan(1);
  // the kit: made in a worker, off the page's thread, a few megabytes
  expect(late.kitWhere).toBe('worker');
  expect(late.kitTaskMs).toBe(0);
  expect(late.kitBytes).toBeLessThan(4 * 1024 * 1024);
  expect(late.bandBytes).toBeLessThan(8 * 1024 * 1024);
  // per bar, a small part of the bar's own 3.2 s; no pump, once under way, as long as half a frame
  expect(late.msPerBar).toBeLessThan(40);
  expect(late.warmPumpMs).toBeLessThan(8.3);
  // the band holds one voice under the cap
  expect(late.voices).toBeGreaterThanOrEqual(1);
  console.log(
    `jukebox costs: kit ${late.kitMs.toFixed(0)} ms in steps in a worker (longest ${late.kitStepMs.toFixed(1)} ms), made in ${late.kitWallMs.toFixed(0)} ms on the clock, ` +
      `${(late.kitBytes / 1e6).toFixed(2)} MB; first heard ${firstHeard.toFixed(1)} s after the choice; band ${(late.bandBytes / 1e6).toFixed(2)} MB held ` +
      `(${(early.bandBytes / 1e6).toFixed(2)} MB at ${early.bars} bars, the same at ${late.bars}); ${late.msPerBar.toFixed(1)} ms of main thread a bar, ` +
      `longest pump ${late.maxPumpMs.toFixed(1)} ms (${late.warmPumpMs.toFixed(1)} ms once under way); ${late.ahead.toFixed(1)} s scheduled ahead; ` +
      `JS heap objects ${(heap0.used / 1e6).toFixed(1)} MB with the music Off, ${(heap1.used / 1e6).toFixed(1)} MB playing (+${((heap1.used - heap0.used) / 1e6).toFixed(1)} MB), ` +
      `typed-array memory ${(heap0.backing / 1e6).toFixed(1)} MB, ${(heap1.backing / 1e6).toFixed(1)} MB (+${((heap1.backing - heap0.backing) / 1e6).toFixed(1)} MB); voices ${late.voices}`,
  );

  // the other moods the same way: what each holds does not grow as it plays, and the heap stays where it was
  const others: string[] = [];
  for (const mood of ['lunch', 'closing'] as const) {
    await page.evaluate((v) => window.__hts!.settings({ music: v }), mood);
    await heard(page, mood);
    await page.waitForTimeout(8000);
    const a = await music(page);
    await page.waitForTimeout(12_000);
    const b = await music(page);
    expect(b.bandBytes).toBe(a.bandBytes);
    expect(b.bars).toBeGreaterThan(a.bars + 2);
    expect(b.bandBytes).toBeLessThan(8 * 1024 * 1024);
    expect(b.msPerBar).toBeLessThan(40);
    expect(b.warmPumpMs).toBeLessThan(8.3);
    others.push(`${mood}: ${(b.bandBytes / 1e6).toFixed(2)} MB held at ${a.bars} bars and at ${b.bars}, ${b.msPerBar.toFixed(1)} ms a bar, longest pump once under way ${b.warmPumpMs.toFixed(1)} ms`);
  }
  const heap2 = await heap();
  expect(heap2.used - heap1.used).toBeLessThan(2e6);
  console.log(`${others.join('; ')}; JS heap objects ${(heap2.used / 1e6).toFixed(1)} MB after both (+${((heap2.used - heap1.used) / 1e6).toFixed(1)} MB over the first mood playing)`);
});

// (timed: the longest task is held to 50 ms, which a busy machine alone can pass: 8 to 16 ms at rest, so verify runs it by itself)
test('without workers, the page builds the kit itself, a few samples a task, and the band plays @budget', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    delete (window as { Worker?: unknown }).Worker;
  });
  await begin(page, IN_FRONT);
  const m = await heard(page, 'morning');
  expect(m.kitWhere).toBe('page');
  // each task about 8 ms of samples and at most one sample over: never a long task (50 ms)
  expect(m.kitTaskMs).toBeGreaterThan(0);
  expect(m.kitTaskMs).toBeLessThan(8 + m.kitStepMs + 1);
  expect(m.kitTaskMs).toBeLessThan(50);
  console.log(
    `kit on the page: ${m.kitMs.toFixed(0)} ms in steps (longest ${m.kitStepMs.toFixed(1)} ms), the longest task ${m.kitTaskMs.toFixed(1)} ms, made in ${m.kitWallMs.toFixed(0)} ms on the clock`,
  );
});
