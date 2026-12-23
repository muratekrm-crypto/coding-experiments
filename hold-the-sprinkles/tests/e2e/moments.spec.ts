// The small moments in the browser (docs/SPEC.md, "Small moments"; M4, D134,
// D142). The giant hand brings the coffee mug in over a spot near the player,
// the light dims a little, a drop swells at the rim, lets go and falls with its
// shadow gathering on the glaze, and as it splashes the tiles it fell for go,
// paid, with a puddle that dries to a ring and fades; the mug is taken away. A
// housefly flies in buzzing and lands a few steps off, sits and fidgets as long
// as it takes, and walked up to (the W key, real input) it takes off buzzing
// and leaves its tip. The lunch rush rings the bell twice and hangs a tag under
// the rail until the next ticket prints, stamped, with its tip doubled. None of
// them takes anything away or shows a countdown. The hooks bring a moment due
// and stand the player where it can be seen; the walk is real.

import type { Page } from '@playwright/test';
import { DRIP_SHOW, MOMENTS } from '../../src/content/moments.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { t } from '../../src/i18n/index.ts';
import { R_MAJOR, TOTAL_SPRINKLES, surfDist } from '../../src/sim/geom.ts';
import { DRIP_FALL_TICKS } from '../../src/sim/moments.ts';
import { TICK_HZ } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, hintsDone, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the state, the page, the sounds asked for and the renderer's own counts.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  tick: number;
  remaining: number;
  removed: number;
  money: number;
  earned: number;
  tipsMc: number;
  player: { u: number; v: number };
  fly: number;
  flyMc: number;
  rush: number;
  rail: string[];
  railTips: number[];
}
interface Moments {
  since: number;
  dripAt: [number, number];
  mug: boolean;
  drop: boolean;
  shade: number;
  puddle: number;
  splash: number;
  dim: number;
  fly: { on: number; u: number; v: number; h: number; flying: number; buzz: number };
  drawn: boolean;
  flying: boolean;
  rubbing: boolean;
  counts: { in: number; follow: number; out: number; hops: number; turns: number; rubs: number };
  buzz: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const moments = (page: Page): Promise<Moments> => page.evaluate(() => window.__hts!.momentsView() as unknown as Moments);
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);
/** Play on (the clock is frozen): `secs` of world time in frames of `fps`. */
const tick = (page: Page, secs: number, fps = 30): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f), [secs, fps] as const);
const played = (a: Record<string, number>, b: Record<string, number>, name: string): number => (b[name] ?? 0) - (a[name] ?? 0);

/**
 * A fresh shift with every zone certified and `removed` sprinkles gone (so the
 * moment's clock has started), at work with the world frozen, after the hints
 * the stage brings (the first stars', the handbook's notice of the pages it
 * issued) have gone.
 */
async function begin(page: Page, removed: number): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(
    ([code, n]) => {
      const h = window.__hts!;
      h.freeze(true);
      new Function('h', code)(h);
      h.crewRemove(n);
    },
    [own([ALL_CERTS]), removed] as const,
  );
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 9, 4);
  await hintsDone(page);
}

const LAND = DRIP_FALL_TICKS / TICK_HZ;

test('the drip: the mug comes in over a spot near the player and the light dims, a drop swells, lets go and falls with its shadow gathering, and the tiles go as it splashes, paid, the puddle drying to a ring', async ({ page }) => {
  // 3.1 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(420_000);
  const mug = MOMENTS.find((m) => m.id === 'mugDrip')!;
  await begin(page, mug.from + 1_000);
  const s0 = await state(page);
  const snd0 = await sounds(page);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.momentNow('mugDrip');
    h.advance(1 / 60, 60);
  });
  // the mug is lifted: heard at once, coming in over a spot within reach of the player
  let m = await moments(page);
  expect(m.since).toBeGreaterThanOrEqual(0);
  expect(m.since).toBeLessThan(0.05);
  expect(m.mug).toBe(true);
  expect(played(snd0, await sounds(page), 'mug')).toBe(1);
  const near = surfDist(s0.player.u, s0.player.v, m.dripAt[0], m.dripAt[1]);
  expect(near).toBeLessThanOrEqual(mug.params.nearMetres + 2);
  // stand off a little and look at the spot, so the camera sees it all
  await page.evaluate(([u, v]) => window.__hts!.lookAt(u, v), m.dripAt);

  // over the spot: the light dimmed, the drop swelling at the rim, nothing taken yet
  await tick(page, DRIP_SHOW.swell + 0.15 - m.since);
  m = await moments(page);
  expect(m.dim).toBeGreaterThan(0.1);
  expect(m.drop).toBe(true);
  expect(m.shade).toBeGreaterThan(0);
  const shade0 = m.shade;
  let s = await state(page);
  expect(s.removed).toBe(s0.removed);
  expect(s.money).toBe(s0.money);

  // it lets go, heard falling; its shadow gathers as it comes; still nothing taken
  await tick(page, DRIP_SHOW.detach + 0.1 - m.since);
  expect(played(snd0, await sounds(page), 'dripFall')).toBe(1);
  await tick(page, LAND - 0.15 - (DRIP_SHOW.detach + 0.1));
  m = await moments(page);
  expect(m.drop).toBe(true);
  expect(m.shade).toBeGreaterThan(shade0 + 0.15);
  s = await state(page);
  expect(s.removed).toBe(s0.removed);
  expect(played(snd0, await sounds(page), 'splash')).toBe(0);

  // the splash: the tiles go now, paid, every one of them one fewer on the donut; droplets and a puddle
  await tick(page, 0.25);
  m = await moments(page);
  s = await state(page);
  expect(m.since).toBe(-1);
  expect(m.drop).toBe(false);
  expect(m.splash).toBeGreaterThan(0);
  expect(m.puddle).toBeGreaterThan(0.9);
  expect(s.removed).toBeGreaterThan(s0.removed);
  expect(s.remaining).toBe(TOTAL_SPRINKLES - s.removed);
  expect(s.money).toBeGreaterThan(s0.money);
  expect(played(snd0, await sounds(page), 'splash')).toBe(1);
  await expect(page.locator('.money-pop .pop-note')).toHaveText(t('hud.popDrip'));
  await expect(page.locator('.hint.show')).toHaveText(t('hint.firstDrip'));
  console.log(`the drip ${near.toFixed(1)} m off took ${s.removed - s0.removed} sprinkles for ${((s.money - s0.money) / 1e5).toFixed(2)} dollars`);

  // the mug is taken away and the light comes back; the puddle dries to its ring and fades; nothing more is taken
  // (frames are dear under the software renderer: the slow parts at a few a second)
  await tick(page, DRIP_SHOW.puddle, 5);
  m = await moments(page);
  expect(m.mug).toBe(false);
  expect(m.dim).toBe(0);
  expect(m.puddle).toBeLessThan(0.1);
  await tick(page, DRIP_SHOW.ring, 5);
  m = await moments(page);
  expect(m.puddle).toBe(0);
  expect((await state(page)).removed).toBe(s.removed);
  // nothing anywhere counts down
  await expect(page.locator('.hud')).not.toContainText(/\d:\d\d/);
});

test('a housefly flies in buzzing and lands a few steps off, sits and fidgets as long as it takes, and walked up to with the W key it takes off buzzing and leaves its tip', async ({ page }) => {
  // 3.9 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(480_000);
  const fly = MOMENTS.find((m) => m.id === 'housefly')!;
  await begin(page, fly.from + 1_000);
  // out on the open frosting, clear of the Pass furniture, so that the walk up to it can be a straight one
  await page.evaluate((u) => window.__hts!.teleport(u, 0), 14 / R_MAJOR);
  const s0 = await state(page);
  const snd0 = await sounds(page);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.momentNow('housefly');
    h.advance(0.25, 60);
  });
  // on its way in: wings a blur, heard
  let s = await state(page);
  expect(s.fly).toBe(1);
  expect(s.flyMc).toBeGreaterThan(0);
  let m = await moments(page);
  expect(m.drawn).toBe(true);
  expect(m.flying).toBe(true);
  // heard, fainter with distance (it comes in from several metres off)
  expect(m.buzz).toBeGreaterThan(0.1);

  // landed where the rules put it, a few steps off: quiet, wings folded; the first fly's hint
  await tick(page, 1.1, 10);
  m = await moments(page);
  expect(m.flying).toBe(false);
  expect(m.fly.h).toBe(0);
  expect(m.buzz).toBe(0);
  const d = surfDist(s0.player.u, s0.player.v, m.fly.u, m.fly.v);
  expect(d).toBeGreaterThanOrEqual(fly.params.landMin - 0.3);
  expect(d).toBeLessThanOrEqual(fly.params.landMetres + 0.3);
  await expect(page.locator('.hint.show')).toHaveText(t('hint.firstFly'));

  // it waits as long as it takes, fidgeting: turns, rubs its front legs, hops
  await tick(page, 12, 4);
  m = await moments(page);
  s = await state(page);
  expect(s.fly).toBe(1);
  expect(m.counts.turns + m.counts.rubs + m.counts.hops).toBeGreaterThanOrEqual(3);
  expect(s.tipsMc).toBe(s0.tipsMc);
  // and nothing on screen counts down while it does
  await expect(page.locator('.hud')).not.toContainText(/\d:\d\d/);

  // walk up to it: face it and hold W
  const tip = s.flyMc;
  await page.evaluate(([u, v]) => {
    const h = window.__hts!;
    h.lookAt(u, v);
    const c = h.state().camera as { yaw: number; pitch: number };
    h.look(c.yaw, 0);
  }, [m.fly.u, m.fly.v] as const);
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 50 && (await state(page)).fly === 1; i++) await tick(page, 0.1, 10);
  await page.keyboard.up('KeyW');
  s = await state(page);
  expect(s.fly).toBe(0);
  // its tip, as fixed when it landed, paid
  expect(s.tipsMc - s0.tipsMc).toBe(tip);
  expect(played(snd0, await sounds(page), 'register')).toBeGreaterThanOrEqual(1);
  await expect(page.locator('.money-pop .pop-note')).toHaveText(t('hud.popTip'));
  // off it goes, buzzing, and it is gone
  m = await moments(page);
  expect(m.flying).toBe(true);
  expect(m.buzz).toBeGreaterThan(0.05);
  expect(m.counts.out).toBe(1);
  await tick(page, 2, 5);
  m = await moments(page);
  expect(m.drawn).toBe(false);
  expect(m.buzz).toBe(0);
  console.log(`the fly landed ${d.toFixed(1)} m off; fidgets: ${m.counts.turns} turns, ${m.counts.rubs} rubs, ${m.counts.hops} hops; tip ${(tip / 1e5).toFixed(2)} dollars`);
});

test('the lunch rush rings the bell twice and hangs a tag under the rail until the next ticket prints, stamped, with its tip doubled', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('30min', undefined, { ticket: true });
  });
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 9, 4);
  const rail = page.locator('.hud-rail');
  const tag = rail.locator('.rail-rush');
  await expect(tag).toBeHidden();
  let s = await state(page);
  const slot = s.rail.length - 1;
  expect(slot).toBeGreaterThanOrEqual(0);
  const snd0 = await sounds(page);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.momentNow('lunchRush');
    h.advance(0.1, 10);
  });
  // the rush: the bell twice, the hint, the tag under the rail; the tickets screen says so too
  expect((await state(page)).rush).toBe(1);
  expect(played(snd0, await sounds(page), 'bell')).toBe(2);
  await expect(page.locator('.hint.show')).toHaveText(t('hud.lunchRush'));
  await expect(tag).toBeVisible();
  await expect(tag).toHaveText(t('rail.rush'));
  // it waits as long as it takes, and nothing on screen counts down while it does
  await tick(page, 20, 4);
  expect((await state(page)).rush).toBe(1);
  await expect(tag).toBeVisible();
  await expect(page.locator('.hud')).not.toContainText(/\d:\d\d/);

  // the next ticket to print has its tip doubled (the rules test that) and the stamp; the tag goes.
  // Half an hour in nothing else in the deck can be dealt yet: the crew clears past the next one's
  // threshold, and a swap prints it (unless a filled ticket made room for it first). The next one is read
  // from the deck: the first row past what the half hour has removed that waits for nothing else (no zone's
  // certificate, no purchase). It was hand100 by name, which the half hour now passes (LG-9).
  const next = TICKETS.find((tk) => !tk.tutorial && !tk.party && !tk.needs && tk.at > s.removed)!;
  await page.evaluate((n) => {
    const h = window.__hts!;
    h.crewRemove(n);
    h.advance(0.1, 10);
  }, next.at - s.removed + 1_000);
  const ok = (await state(page)).rush === 0 || (await page.evaluate((k) => window.__hts!.command({ t: 'swapTicket', slot: k }), slot));
  expect(ok).toBe(true);
  await tick(page, 0.5, 10);
  s = await state(page);
  expect(s.rush).toBe(0);
  await expect(tag).toBeHidden();
  const stamped = rail.locator('.check:not(.leaving) .check-rush:not(.hidden)');
  await expect(stamped).toHaveCount(1);
  await expect(stamped).toHaveText(t('ticket.rush'));
  const live = await rail.locator('.check:not(.leaving)').evaluateAll((els) => els.map((e) => !e.querySelector('.check-rush')!.classList.contains('hidden')));
  expect(s.railTips[live.indexOf(true)]).toBeGreaterThan(0);
});
