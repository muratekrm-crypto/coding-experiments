// The picture behind the title (docs/SPEC.md, "Onboarding"; job M7-24): the whole donut on its plate in the diner, from
// a camera of its own (its framing: tests/rules/titleshot.test.ts). A donut nobody has touched stands there at closing
// time; with a shift saved it is that shift's, as far as it has come, at its time of day, and nothing of it is played,
// taken or written by being shown. The benchmark behind the title still times the view at work (D452).

import type { Page } from '@playwright/test';
import { PLATE_BAGEL } from '../../src/content/plates.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { expect, test, windowAt } from './fixtures.ts';
import { PAD, padPress, plugInPad } from './pad.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

interface Drawn {
  cam: [number, number, number];
  up: [number, number, number];
  timed: [number, number, number];
  hand: number;
  daylight: number;
  removed: number;
}

const drawn = (page: Page): Promise<Drawn> =>
  page.evaluate(() => {
    const r = window.__hts!.render() as Record<string, number>;
    return { cam: [r.camX, r.camY, r.camZ], up: [r.upX, r.upY, r.upZ], timed: [r.timedX, r.timedY, r.timedZ], hand: r.hand, daylight: r.daylight, removed: (window.__hts!.state() as { removed: number }).removed } as Drawn;
  });

async function title(page: Page, more = '&preset=test'): Promise<void> {
  await page.goto(`./?test=1${more}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await expect(page.locator('canvas#view')).toHaveClass(/comes/);
}

const far = (p: readonly number[]): number => Math.hypot(p[0], p[1], p[2]);

test('a first visit sees the whole donut from out over the counter, at closing time, no tool in front of it; New Shift starts in the morning @check', async ({ page }) => {
  await title(page);
  await page.waitForTimeout(400);
  const d = await drawn(page);
  expect(far(d.cam)).toBeGreaterThan(400);
  expect(d.up[1]).toBeGreaterThan(0.9);
  expect(d.hand).toBe(0);
  expect(d.daylight).toBe(3);
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.draw());
  const at = await drawn(page);
  expect(at.daylight).toBe(0);
  expect(Math.hypot(at.cam[0] - R_MAJOR, at.cam[1], at.cam[2])).toBeLessThan(R_TUBE + 4);
  expect(at.hand).toBe(1);
});

/**
 * What of the donut the menu, the cards and the language switch cover, how many points of its skin stand outside the
 * window, and by how many pixels the page is taller than the window (it scrolls then).
 */
const seen = (page: Page): Promise<{ over: string[]; outside: number; scrolls: number }> =>
  page.evaluate(
    ([R, r]) => {
      window.__hts!.draw();
      const c = window.__hts!.render() as Record<string, number>;
      const tan = Math.tan((c.fov * Math.PI) / 360);
      // the donut's skin, point by point, in page pixels
      const on: [number, number][] = [];
      for (let a = 0; a < 360; a += 3)
        for (let b = 0; b < 360; b += 10) {
          const out = R + r * Math.cos((b * Math.PI) / 180);
          const d = [Math.cos((a * Math.PI) / 180) * out - c.camX, r * Math.sin((b * Math.PI) / 180) - c.camY, Math.sin((a * Math.PI) / 180) * out - c.camZ];
          const f = d[0] * c.fwdX + d[1] * c.fwdY + d[2] * c.fwdZ;
          const x = (d[0] * c.rightX + d[1] * c.rightY + d[2] * c.rightZ) / f / tan;
          const y = (d[0] * c.upX + d[1] * c.upY + d[2] * c.upZ) / f / tan;
          on.push([innerWidth / 2 + (x * innerHeight) / 2, ((1 - y) * innerHeight) / 2]);
        }
      const over: string[] = [];
      for (const s of ['.title-sign', '.title-menu', '.title-note', '.title-cards-head', '.title-lang', '.timecard']) {
        for (const e of document.querySelectorAll(s)) {
          const q = e.getBoundingClientRect();
          // (a hair's breadth under a card's upper edge is no loss)
          const deep = Math.max(0, ...on.map(([x, y]) => (x > q.left && x < q.right && y > q.top && y < q.bottom ? Math.min(y - q.top, q.bottom - y) : 0)));
          if (deep > innerHeight * 0.035) over.push(`${s} covers ${deep.toFixed(0)} px of it`);
        }
      }
      const screen = document.querySelector('.title-screen')!;
      return { over, outside: on.filter(([x, y]) => x < 0 || x > innerWidth || y < 0 || y > innerHeight).length, scrolls: screen.scrollHeight - screen.clientHeight };
    },
    [R_MAJOR, R_TUBE],
  );

test('the menu, the time cards and the language switch leave the whole donut to be seen, in windows of every common shape', async ({ page }) => {
  await title(page);
  for (const [w, h] of [[1280, 800], [1280, 720], [1536, 730], [1920, 950], [900, 1000]] as const) {
    await windowAt(page, w, h);
    expect(await seen(page), `${w} x ${h}`).toEqual({ over: [], outside: 0, scrolls: 0 });
  }
});

// the matrix's own sizes, and three browser windows on common screens with the browser's bars round them (D539)
const WINDOWS = [[1280, 720], [1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [1366, 650], [1536, 730], [1920, 950]] as const;

/** What is stored under keys that begin with `from`, copied to `to`: '1/' to '2/' as if the shift of slot 1 had been played in slot 2 too. */
const copied = (page: Page, from: string, to: string): Promise<void> =>
  page.evaluate(
    ([from, to]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('hold-the-sprinkles');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const work = open.result.transaction('saves', 'readwrite');
          const saves = work.objectStore('saves');
          const all = saves.getAll();
          all.onsuccess = () => {
            for (const r of all.result as { key: string }[]) if (r.key.startsWith(from)) saves.put({ ...r, key: to + r.key.slice(from.length) });
          };
          work.oncomplete = () => {
            open.result.close();
            resolve();
          };
          work.onerror = () => reject(work.error);
        };
      }),
    [from, to] as const,
  );

test.describe('with shifts saved', () => {
  test.use({ paint: 'looked at' });

  /** A shift of slot 1 staged by `stage` (code with `h` in it) and saved, whatever the other slots hold. */
  async function played(page: Page, stage: string): Promise<void> {
    await page.goto('./?test=1&fresh&preset=test');
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate(`(() => { const h = window.__hts; ${stage} })()`);
    expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
  }

  /** Everything on the title in sight in every window of the list, in both languages: without the gamepad's line, then with it. */
  async function inSight(page: Page, what: string, buttons: readonly number[]): Promise<void> {
    await title(page);
    for (const [k, n] of buttons.entries()) await expect(page.locator(`.timecard[data-slot="${k + 1}"] button`)).toHaveCount(n);
    await page.evaluate(() => window.__hts!.freeze(true));
    for (const pad of [false, true]) {
      if (pad) await padPress(page, PAD.DOWN);
      await expect(page.locator('.title-note.sound')).toBeVisible({ visible: pad });
      for (const lang of ['en', 'tr'] as const) {
        await page.evaluate((l) => window.__hts!.locale(l), lang);
        for (const [w, h] of WINDOWS) {
          await windowAt(page, w, h);
          expect(await seen(page), `${what}, ${lang}, ${w} x ${h}${pad ? ', a gamepad' : ''}`).toEqual({ over: [], outside: 0, scrolls: 0 });
        }
      }
    }
  }

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(plugInPad);
    // as with a real pad, a press of it is no user activation: the sound cannot start (D318), and the title says so
    await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { configurable: true, get: () => ({ hasBeenActive: false, isActive: false }) }));
  });

  test('with a shift to go on with, everything on the title stands in the window: every button of its card in sight, nothing to scroll for, the donut free; and so with the line that a gamepad brings', async ({ page }) => {
    test.setTimeout(300_000);
    await played(page, "h.freeze(true); h.fixture('30min');");
    await inSight(page, 'one shift', [4]);
    // three shifts to go on with, the first of them a minute old, which has the longest line of all on what is cleared
    await copied(page, '1/', '2/');
    await copied(page, '1/', '3/');
    await played(page, `h.freeze(true); h.overlay('none'); h.teleport(${9 / R_MAJOR}, ${1.5 / R_TUBE}); h.look(0.4, -0.8); h.advance(0.5, 4);
      const a = h.nearestTarget(); h.play(30, { yaw: a.yaw, aimYaw: a.yaw, aimPitch: a.pitch, buttons: 1 }, 1 / 60);`);
    await inSight(page, 'three shifts', [4, 4, 4]);
    await expect(page.locator('.timecard[data-slot="1"] .tc-line dd').nth(1)).toHaveText(/^%0,0000\d\d · 31\.415\.9\d\d kaldı$/);
  });

  test('and so with a finished shift, whose card has one button more, by itself and beside two others', async ({ page }) => {
    test.setTimeout(300_000);
    await played(page, `${LAST_ONE} h.overlay('none'); ${PLUCK} h.command({ t: 'bell' }); h.advance(0.5, 10);`);
    await inSight(page, 'a finished shift', [5]);
    await copied(page, '1/', '2/');
    await copied(page, '1/', '3/');
    await inSight(page, 'three finished shifts', [5, 5, 5]);
  });

  test('and so when what the cards hold is the second order: three bagels under way, and three finished', async ({ page }) => {
    test.setTimeout(300_000);
    for (const [what, stage, buttons] of [
      ['three bagels', `h.freeze(true); h.fixture('4h'); h.plate(${PLATE_BAGEL});`, 4],
      ['three finished bagels', `${LAST_ONE} h.plate(${PLATE_BAGEL}); h.overlay('none'); ${PLUCK} h.command({ t: 'bell' }); h.advance(0.5, 10);`, 5],
    ] as const) {
      await played(page, stage);
      await copied(page, '1/', '2/');
      await copied(page, '1/', '3/');
      await inSight(page, what, [buttons, buttons, buttons]);
      await expect(page.locator('.timecard[data-slot="3"] .tc-line.shift dd')).toHaveText(/ · Bagel$/);
    }
  });

  test('and so with a slot in trouble, whose card is wider than the others: its save damaged; a finished shift in it and one that failed kept aside (D539)', async ({ page }) => {
    test.setTimeout(300_000);
    await played(page, "h.freeze(true); h.fixture('30min');");
    await copied(page, '1/', '2/');
    await copied(page, '1/', '3/');
    await title(page);
    expect(await page.evaluate(() => window.__hts!.damage(1))).toBe(true);
    await inSight(page, 'a damaged save', [4, 4, 4]);
    await played(page, `${LAST_ONE} h.overlay('none'); ${PLUCK} h.command({ t: 'bell' }); h.advance(0.5, 10);`);
    await copied(page, '1/a', '1/damaged');
    await inSight(page, 'a finished shift, a failed save aside', [6, 4, 4]);
  });

  test('what the title says by itself, that the sound waits and what the graphics were set to, lies on nothing: with no shift, with one and with three, in windows of every shape, in both languages (D539)', async ({ page }) => {
    test.setTimeout(300_000);
    const lines = async (what: string): Promise<void> => {
      // as on a first visit: this machine's renderer is Low by its name, and the title says so (quality.spec.ts)
      await page.goto('./?test=1');
      await page.evaluate(() => localStorage.removeItem('hts.quality.v1'));
      await page.goto('./?test=1&bench');
      await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.cards().length === 3);
      await expect(page.locator('.title-note.quality')).toHaveText('Graphics set to Low for this device. You can change it in Settings.');
      await page.evaluate(() => window.__hts!.freeze(true));
      await padPress(page, PAD.DOWN);
      await expect(page.locator('.title-note.sound')).toBeVisible();
      for (const lang of ['en', 'tr'] as const) {
        await page.evaluate((l) => window.__hts!.locale(l), lang);
        for (const [w, h] of [...WINDOWS, [1440, 790], [1024, 640], [900, 1000], [800, 600]] as const) {
          await windowAt(page, w, h);
          const wrong = await page.evaluate(() => {
            const seen = (q: string): Element[] => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility() && e.textContent !== '');
            const list: string[] = [];
            for (const n of seen('.title-asides > .title-note')) {
              const a = n.getBoundingClientRect();
              if (a.left < 0 || a.right > innerWidth || a.top < 0) list.push(`${n.className} leaves the window`);
              for (const o of seen('.title-sign, .title-btn, .title-note, .title-cards-head, .title-lang-btn, .timecard')) {
                const b = o.getBoundingClientRect();
                if (o !== n && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) list.push(`${n.className} on ${o.className}`);
              }
            }
            return list;
          });
          expect(wrong, `${what}, ${lang}, ${w} x ${h}`).toEqual([]);
        }
      }
    };
    await lines('no shift');
    await played(page, "h.freeze(true); h.fixture('30min');");
    await lines('one shift');
    await copied(page, '1/', '2/');
    await copied(page, '1/', '3/');
    await lines('three shifts');
  });
});

test('with a shift saved, the donut is that shift, at its time of day; it is only shown: the save is as it was, and Continue opens it', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const was = await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('2h');
    if (!(await h.save())) throw new Error('not saved');
    return { removed: (h.state() as { removed: number }).removed, hash: h.hash(), day: (h.render() as Record<string, number>).daylight };
  });
  expect(was.removed).toBeGreaterThan(TOTAL_SPRINKLES / 100);
  await title(page);
  await page.waitForTimeout(400);
  const cards = await page.evaluate(() => JSON.stringify(window.__hts!.cards()));
  const d = await drawn(page);
  expect(d.removed).toBe(was.removed);
  expect(d.daylight).toBe(was.day);
  expect(far(d.cam)).toBeGreaterThan(400);
  // shown for a while, by a title nobody touches: no tick of it is played, no slot is open, the save is the same
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__hts!.hash())).toBe(was.hash);
  expect(await page.evaluate(() => window.__hts!.slot())).toBeNull();
  expect(await page.evaluate(() => JSON.stringify(window.__hts!.cards()))).toBe(cards);
  // a new shift from here is a new one, whole
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.draw());
  const fresh = await drawn(page);
  expect(fresh.removed).toBe(0);
  expect(fresh.daylight).toBe(0);
  // and the saved one opens where it was left
  await title(page);
  await page.click('.timecard[data-slot="1"] button[data-action="play"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  expect((await drawn(page)).removed).toBeGreaterThanOrEqual(was.removed);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
});

test('the benchmark behind the title times the view at work, from the eyes at the Pass, and leaves the title its own picture', async ({ page }) => {
  // (by itself a software renderer is Low by its name; asked for from the settings it is measured, for real: quality.spec.ts)
  await page.setViewportSize({ width: 640, height: 400 });
  await title(page, '&bench');
  expect(far((await drawn(page)).timed)).toBe(0);
  await page.click('.title-btn.settings');
  await page.locator('#set-measure').scrollIntoViewIfNeeded();
  await page.click('#set-measure');
  await page.waitForFunction(() => {
    const r = window.__hts!.render() as Record<string, number>;
    return Math.hypot(r.timedX, r.timedY, r.timedZ) > 1;
  }, undefined, { timeout: 60_000 });
  const d = await drawn(page);
  // (the player's eyes at the spawn: on the Pass, on top of the ring)
  expect(Math.hypot(d.timed[0] - R_MAJOR, d.timed[1] - R_TUBE, d.timed[2])).toBeLessThan(5);
  expect(far(d.cam)).toBeGreaterThan(400);
  expect(d.hand).toBe(0);
});
