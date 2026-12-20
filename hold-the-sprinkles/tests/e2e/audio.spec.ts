// The mix in the browser (docs/SPEC.md, "Sound and music": Mix, Effects, Podcast preset; M6-10). The audio
// context is made by the first gesture of any kind, a click on the title, a key or a gamepad button, and
// nothing is made before one; hidden and shown again, the page's sound is suspended and comes back, and a
// context the browser stops while the page is in view is asked back at once. Each of the five sliders, moved
// with the mouse, moves its own bus and no other; the podcast preset, switched with the mouse, stops the band,
// halves the effects and keeps only the cues that carry information, and switched off brings it all back.
// A burst of sounds stays under the cap of 24, merged rather than dropped. The busiest moment the game has,
// rendered offline through the engine's own graph, peaks under -1 dBFS at the output. The sound section is
// photographed in English and Turkish.

import type { Page } from '@playwright/test';
import type { AudioProbe } from '../../src/audio/engine.ts';
import type { JukeboxProbe } from '../../src/audio/jukebox.ts';
import { tIn, type Locale } from '../../src/i18n/index.ts';
import { expect, test } from './fixtures.ts';

const audio = (page: Page): Promise<AudioProbe> => page.evaluate(() => window.__hts!.audio());
const music = (page: Page): Promise<JukeboxProbe> => page.evaluate(() => window.__hts!.music()!);
const fader = (pct: number): number => (pct / 100) ** 2;

interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  timestamp: number;
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
}
type PadWindow = Window & { __pad?: FakePad };

/** In the page, before it loads: one standard gamepad, connected and idle, that the test presses. */
function plugInPad(): void {
  const pad: FakePad = {
    id: 'test pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  (window as PadWindow).__pad = pad;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
}

/** The title, as a returning player sees it: no input of any kind yet. */
async function openTitle(page: Page, lang: Locale = 'en'): Promise<void> {
  await page.goto(`./?test=1&preset=test&lang=${lang}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
}

/** The page hidden (another tab, the window minimised) or shown again, as the browser tells it. */
const visibility = (page: Page, hidden: boolean): Promise<void> =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('the sound starts on the first click on the title, comes back after the page is hidden and shown, and when the browser stops it @check', async ({ page }) => {
  test.setTimeout(60_000);
  await openTitle(page);
  await page.waitForTimeout(500);
  // nothing before a gesture: no context at all (the browser would refuse one)
  expect((await audio(page)).state).toBe('none');
  // a click on the title, away from its buttons
  await page.mouse.click(12, 12);
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  expect((await audio(page)).contexts).toBe(1);
  // hidden: suspended; shown again: running, the same context
  await visibility(page, true);
  await expect.poll(async () => (await audio(page)).state).toBe('suspended');
  await page.waitForTimeout(300);
  expect((await audio(page)).state).toBe('suspended');
  const before = (await audio(page)).recovered;
  await visibility(page, false);
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  expect((await audio(page)).recovered).toBeGreaterThan(before);
  // stopped by the browser while the page is in view (another app took the device): asked back at once
  const p = await page.evaluate(() => window.__hts!.audioDo('suspend'));
  expect(p.state).toBe('suspended');
  await expect.poll(async () => (await audio(page)).state, { timeout: 5_000 }).toBe('running');
  expect((await audio(page)).contexts).toBe(1);
});

test('a key, or a gamepad button, starts the sound as well', async ({ page, context }) => {
  test.setTimeout(90_000);
  await openTitle(page);
  await page.waitForTimeout(300);
  expect((await audio(page)).state).toBe('none');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await audio(page)).state).toBe('running');

  const padPage = await context.newPage();
  await padPage.addInitScript(plugInPad);
  await openTitle(padPage);
  await padPage.waitForTimeout(300);
  expect((await audio(padPage)).state).toBe('none');
  // a press of the d-pad: the title's focus moves, and the sound starts (read on the title every frame)
  await padPage.evaluate(() => {
    (window as PadWindow).__pad!.buttons[13] = { pressed: true, touched: true, value: 1 };
  });
  await expect.poll(async () => (await audio(padPage)).state).toBe('running');
  await padPage.evaluate(() => {
    (window as PadWindow).__pad!.buttons[13] = { pressed: false, touched: false, value: 0 };
  });
  await padPage.close();
});

/** At work on a new shift with the world frozen, the sound started by the click that began it, the settings open at the sound section. */
async function soundSettings(page: Page, lang: Locale = 'en'): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=test&lang=${lang}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().context)) as string).toBe('play');
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen('settings');
    h.advance(0.5, 10, { drawEvery: 5 });
  });
  await page.locator('#set-volMaster').scrollIntoViewIfNeeded();
}

/** Click a slider at a share of its width (0 its left end, 1 its right end). */
async function slide(page: Page, key: string, at: number): Promise<void> {
  const box = (await page.locator(`#set-${key}`).boundingBox())!;
  await page.mouse.click(box.x + 2 + at * (box.width - 4), box.y + box.height / 2);
}

test('each of the five sliders, moved with the mouse, moves its own bus and no other', async ({ page }) => {
  test.setTimeout(120_000);
  await soundSettings(page);
  const sliders = [
    ['volMaster', 'master'],
    ['volMusic', 'music'],
    ['volSfx', 'sfx'],
    ['volAmbience', 'ambience'],
    ['volUi', 'ui'],
  ] as const;
  const defaults: Record<string, number> = { master: 80, music: 60, sfx: 80, ambience: 60, ui: 70 };
  const gains = async (): Promise<Record<string, number>> => (await audio(page)).gains as unknown as Record<string, number>;
  // as set: each bus at its slider's level
  await expect.poll(async () => Object.values(await gains()).map((x) => Math.round(x * 1000))).toEqual(['master', 'music', 'sfx', 'ambience', 'ui'].map((b) => Math.round(fader(defaults[b]) * 1000)));
  const lines: string[] = [];
  for (const [key, bus] of sliders) {
    const before = await gains();
    await slide(page, key, 0);
    await expect(page.locator(`#set-${key}`)).toHaveValue('0');
    await expect.poll(async () => (await gains())[bus], { timeout: 5_000 }).toBeLessThan(0.001);
    const after = await gains();
    for (const other of Object.keys(before)) if (other !== bus) expect(after[other], `${key} moved ${other}`).toBeCloseTo(before[other], 3);
    // the other end, then back where it was
    await slide(page, key, 1);
    await expect(page.locator(`#set-${key}`)).toHaveValue('100');
    await expect.poll(async () => (await gains())[bus], { timeout: 5_000 }).toBeGreaterThan(0.999);
    const top = await gains();
    for (const other of Object.keys(before)) if (other !== bus) expect(top[other], `${key} moved ${other}`).toBeCloseTo(before[other], 3);
    await page.evaluate(([k, v]) => window.__hts!.settings({ [k]: v }), [key, defaults[bus]] as const);
    // (the gains glide to a new level over a few tens of milliseconds: let this one settle before the next)
    await expect.poll(async () => Math.abs((await gains())[bus] - fader(defaults[bus])), { timeout: 5_000 }).toBeLessThan(1e-4);
    lines.push(`${key}: ${bus} ${before[bus].toFixed(3)} -> ${after[bus].toFixed(4)} -> ${top[bus].toFixed(4)}, the others unchanged`);
  }
  console.log(lines.join('; '));
});

test('the podcast preset, switched with the mouse: the band stops, the effects are halved, decoration is kept silent; switched off, all comes back', async ({ page }) => {
  test.setTimeout(150_000);
  await soundSettings(page);
  // the band plays the first mood (the default) once its kit is made
  await expect.poll(async () => (await music(page)).playing, { timeout: 60_000 }).toBe(true);
  const off = await audio(page);
  expect(off.podcast).toBe(false);
  await page.locator('#set-podcast').scrollIntoViewIfNeeded();
  await page.locator('#set-podcast').click();
  await expect(page.locator('#set-podcast')).toHaveAttribute('aria-checked', 'true');
  // the music row shows Off; the stored mood is kept
  const row = page.locator('.set-row', { has: page.locator('#set-music-label') });
  await expect(row.locator('.set-choice[data-value="off"]')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await music(page)).mood, { timeout: 15_000 }).toBeNull();
  await expect.poll(async () => (await music(page)).level, { timeout: 15_000 }).toBeLessThan(1e-4);
  await expect.poll(async () => (await audio(page)).gains.sfx, { timeout: 5_000 }).toBeCloseTo(off.gains.sfx * 0.5, 3);
  const on = await audio(page);
  expect(on.podcast).toBe(true);
  expect(on.gains.music).toBeLessThan(0.001);
  expect(on.gains.ambience).toBeCloseTo(off.gains.ambience * 0.5, 3);
  expect(on.gains.ui).toBeCloseTo(off.gains.ui, 4);
  expect(on.gains.master).toBeCloseTo(off.gains.master, 4);
  // the room's hum is decoration: it waits (asked for each frame, not sounding)
  await page.evaluate(() => window.__hts!.advance(0.5, 10, { drawEvery: 5 }));
  expect((await audio(page)).loops.room ?? 0).toBe(0);
  // switched off: the mood plays again, every level as it was, the room back
  await page.locator('#set-podcast').click();
  await expect(page.locator('#set-podcast')).toHaveAttribute('aria-checked', 'false');
  await expect(row.locator('.set-choice[data-value="morning"]')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await music(page)).mood, { timeout: 15_000 }).toBe('morning');
  await expect.poll(async () => (await music(page)).level, { timeout: 30_000 }).toBeGreaterThan(0.002);
  await expect.poll(async () => (await audio(page)).gains.sfx, { timeout: 5_000 }).toBeCloseTo(off.gains.sfx, 3);
  const back = await audio(page);
  for (const b of ['master', 'music', 'sfx', 'ambience', 'ui'] as const) expect(back.gains[b], b).toBeCloseTo(off.gains[b], 3);
  await page.evaluate(() => window.__hts!.advance(0.5, 10, { drawEvery: 5 }));
  expect((await audio(page)).loops.room).toBe(1);
  // a mood chosen while the preset is on leaves it
  await page.locator('#set-podcast').click();
  await expect(page.locator('#set-podcast')).toHaveAttribute('aria-checked', 'true');
  await row.locator('.set-choice[data-value="closing"]').click();
  await expect(page.locator('#set-podcast')).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await music(page)).mood, { timeout: 15_000 }).toBe('closing');
});

test('a burst of sounds stays under the cap of 24 with the band holding its voice, merged rather than dropped', async ({ page }) => {
  test.setTimeout(120_000);
  await soundSettings(page);
  await expect.poll(async () => (await music(page)).playing, { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => window.__hts!.screen(null));
  const lines: string[] = [];
  for (let round = 0; round < 3; round++) {
    await page.evaluate(() => window.__hts!.audioDo('resetPeak'));
    const p = await page.evaluate(() => window.__hts!.audioDo('burst', 300));
    expect(p.held).toBeGreaterThanOrEqual(1);
    expect(p.peakVoices).toBeLessThanOrEqual(24);
    expect(p.voices).toBeLessThanOrEqual(24);
    expect(p.dropped).toBe(0);
    expect(p.merged).toBeGreaterThan(0);
    lines.push(`burst ${round + 1}: at most ${p.peakVoices} voices (the band's ${p.held} with them), ${p.merged} merged so far, ${p.gaveWay} gave way, ${p.dropped} dropped`);
    await page.waitForTimeout(400);
  }
  console.log(lines.join('; '));
});

test('the busiest moment the game has, rendered offline through the engine\'s own graph with every slider at 100%, peaks under -1 dBFS', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('2h');
  });
  const r = await page.evaluate(() => window.__hts!.audioRender({ scene: 'busiest', seconds: 8, full: true, band: true }));
  // the output: under -1 dBFS, no constant offset, plenty of sound; the limiter was driven hard
  expect(r.peakDb).toBeLessThan(-1);
  expect(Math.abs(r.mean)).toBeLessThan(2e-3);
  expect(r.rms).toBeGreaterThan(0.05);
  expect(r.prePeakDb).toBeGreaterThan(0);
  expect(r.peakVoices).toBeLessThanOrEqual(24);
  expect(r.dropped).toBe(0);
  expect(r.bandParts).toBe(6);
  // and with the podcast preset on: quieter, decoration silent
  const q = await page.evaluate(() => window.__hts!.audioRender({ scene: 'busiest', seconds: 8, full: true, band: true, podcast: true }));
  expect(q.peakDb).toBeLessThan(-1);
  expect(q.rms).toBeLessThan(r.rms);
  expect(q.quieted).toBeGreaterThan(100);
  expect(q.played.register ?? 0).toBeGreaterThan(0);
  console.log(
    `busiest 8 s, every slider at 100%: before the limiter ${r.prePeakDb.toFixed(1)} dBFS, out ${r.peakDb.toFixed(2)} dBFS (RMS ${(20 * Math.log10(r.rms)).toFixed(1)} dBFS, ` +
      `${(r.bent * 100).toFixed(3)}% of samples bent by the ceiling, mean ${r.mean.toExponential(1)}), at most ${r.peakVoices} voices, ${r.merged} merged, ${r.gaveWay} gave way, ${r.dropped} dropped; ` +
      `podcast: out ${q.peakDb.toFixed(2)} dBFS, RMS ${(20 * Math.log10(q.rms)).toFixed(1)} dBFS, ${q.quieted} plays of decoration kept silent`,
  );
});

for (const lang of ['en', 'tr'] as const) {
  test(`the sound section of the settings at 1280 x 800 (${lang})`, async ({ page }) => {
    test.setTimeout(120_000);
    await soundSettings(page, lang);
    const head = page.locator('.set-section', { has: page.locator('#set-volMaster') });
    await head.locator('.group-title').scrollIntoViewIfNeeded();
    await page.locator('.settings-body').evaluate((el) => {
      const sec = [...el.querySelectorAll<HTMLElement>('.set-section')].find((s) => s.querySelector('#set-volMaster'))!;
      el.scrollTop = sec.offsetTop - 8;
    });
    // every row labelled in the language, none cut short, all inside the settings
    for (const key of ['volMaster', 'volMusic', 'volSfx', 'volAmbience', 'volUi', 'podcast'] as const) {
      await expect(page.locator(`#set-${key}-label`)).toHaveText(tIn(lang, `set.${key}`));
    }
    const fit = await head.evaluate((sec) => {
      const body = sec.closest('.settings-body')!.getBoundingClientRect();
      const rows = [...sec.querySelectorAll<HTMLElement>('.set-row')];
      return rows.every((r) => {
        const b = r.getBoundingClientRect();
        const label = r.querySelector<HTMLElement>('.set-label')!;
        return b.left >= body.left - 0.5 && b.right <= body.right + 0.5 && label.scrollWidth <= label.clientWidth + 1;
      });
    });
    expect(fit).toBe(true);
    await page.mouse.move(1270, 790); // the pointer off the sliders (it would light one up)
    await page.screenshot({ path: test.info().outputPath(`settings-sound-${lang}-1280x800.png`) });
  });
}
