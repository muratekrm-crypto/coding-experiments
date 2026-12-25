// Another shift begun while the last one's effects are under way, on the page itself (job M7-18): it looks, sounds and
// reads as on a page just opened. What each part lets go of is tested one by one in Node
// (tests/rules/anothergame.test.ts); what only the page can show is here: the picture's effects as they are drawn, the
// display's cards and notes as they are seen (their fades too), the sound as it runs, and the way there through the
// title.

import type { Page } from '@playwright/test';
import { passProp } from '../../src/content/pass.ts';
import { TOOL_BRUSH } from '../../src/content/tools.ts';
import { DU, DV, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, refusePointerLock, test } from './fixtures.ts';
import { own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the renderer's own counts.
test.use({ paint: 'looked at' });

/** One frame, as the player has it. */
interface Look {
  /** Glosses wiping and colours rolling over the glaze, points of it still wet behind a tool, and all that is in the air. */
  wipes: number;
  wet: number;
  inAir: number;
  /** Stragglers that set off to leap and papers of confetti thrown since the look before. */
  setOff: number;
  /** The display's cards and notes that can be seen (one that is fading out can), and the number its wheels stand on. */
  notes: string[];
  counter: string;
  /** The rattle of a pour. */
  rattle: number;
}

/** In the page: `look()` (above), and `frames()`, a look at each of the next few frames (six in a third of a second: they are drawn in software here). */
const LOOK = `
  let before = h.feedback();
  const look = () => {
    const f = h.feedback();
    const wheels = [...document.querySelectorAll('.wheels .wheel-strip')].map((e) => -parseFloat(e.style.transform.slice('translateY('.length)) / 1.12 - 1);
    const seen = {
      wipes: f.sheens.now.rect + f.sheens.now.zone + f.sheens.now.wave,
      wet: f.trail.wet,
      inAir: f.inAir,
      setOff: f.leaps - before.leaps + f.confetti - before.confetti,
      notes: ['hud-banner', 'find-card', 'plaque-card', 'money-pop', 'stars-pop', 'stat-flash', 'hud-slip', 'hint'].filter((c) =>
        document.querySelector('.' + c).checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      ),
      counter: wheels.every((x) => Math.abs(x - Math.round(x)) < 1e-6) ? wheels.map((x) => Math.round(x)).join('') : 'rolling',
      rattle: h.audio().loops.rattle ?? 0,
    };
    before = f;
    return seen;
  };
  const frames = () => [60, 60, 60, 10, 10, 10].map((fps) => {
    h.advance(1 / fps, fps);
    return look();
  });`;

const inPage = <T>(page: Page, code: string): Promise<T> => page.evaluate((c) => new Function('h', c)(window.__hts!) as unknown, code) as Promise<T>;

/** A banner, a find's tag, a plaque, money that popped, a sales slip and a hint, up at once (the world's clock is frozen; they come up by the page's). */
const NOTES = ['hud-banner', 'find-card', 'plaque-card', 'money-pop', 'hud-slip', 'hint'];
async function notesUp(page: Page): Promise<void> {
  await inPage(page, "h.hudShow({ milestone: 2, find: 3, stars: 1, mc: 200000, plaque: 4, drip: 50000, sale: { n: 100, mc: 200000 }, hint: 'Of the last shift.', secs: 8 }); h.advance(1 / 60, 60);");
  await page.waitForFunction((all) => all.every((c) => document.querySelector('.' + c)!.checkVisibility({ opacityProperty: true, visibilityProperty: true })), NOTES);
}

test('a zone finished by the player, and another shift begun at once: no wipe, no leap, no confetti, nothing in the air, and no word of it', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // on the page just opened
  const first = await inPage<Look[]>(page, `h.freeze(true);\n h.overlay('none');\n h.newGame(7);\n ${LOOK}\n return frames();`);
  // the first zone finished by the crew but for the tiles round the player, who brushes there and then finishes them all
  const thrown = await inPage<Look>(
    page,
    `${LOOK}
  ${own([['brush.unlock', 1]], { tutorial: false })}
  const me = h.state().player;
  const metres = (i) => {
    const du = ((i & ${TU - 1}) * 8 + 4) * ${DU} - me.u;
    return Math.hypot(Math.atan2(Math.sin(du), Math.cos(du)) * ${R_MAJOR}, (-${V_MAX} + ((i >> ${TU_SHIFT}) * 8 + 4) * ${DV} - me.v) * ${R_TUBE});
  };
  const open = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i)).flatMap((r, i) => (r[3] === 1 && r[1] > 0 && r[2] === 0 ? [i] : []));
  for (const i of open) if (metres(i) > 5) h.thinTile(0, i, 'crew');
  past();
  h.command({ t: 'tool', tool: ${TOOL_BRUSH} });
  h.look(0.3, -0.7);
  h.advance(0.5, 4);
  for (let k = 0; k < 60 && h.feedback().trail.wet === 0; k++) h.play(1, { yaw: 0.3, aimYaw: 0.3, aimPitch: -0.7, buttons: ${BTN_USE} }, 1 / 60);
  for (const i of open) if (h.tiles([i])[0][2] === 0) h.thinTile(0, i, 'hand');
  look();
  h.advance(1 / 60, 60);
  return look();`,
  );
  await notesUp(page);
  const { left, again } = await inPage<{ left: Look; again: Look[] }>(page, `${LOOK}\n const left = look();\n h.newGame(7);\n return { left, again: frames() };`);
  console.log(`[another game] left with ${JSON.stringify(left)} (${thrown.setOff} set off a frame before); then ${JSON.stringify(again[0])}`);
  // all of it under way as the shift is left
  expect(thrown.setOff).toBeGreaterThan(100);
  expect(left.wipes).toBeGreaterThan(1);
  expect(left.wet).toBeGreaterThan(0);
  expect(left.inAir).toBeGreaterThan(100);
  expect(left.notes).toEqual(expect.arrayContaining(NOTES));
  // and none of it in the next, from its first frame on
  expect(again[0]).toEqual({ wipes: 0, wet: 0, inAir: 0, setOff: 0, notes: [], counter: String(TOTAL_SPRINKLES), rattle: 0 });
  expect(again).toEqual(first);
});

test('clocked out in the middle of a pour, and a new shift begun from the title: the pour is not heard in it; back in the first shift, it rattles on', async ({ page }) => {
  test.setTimeout(300_000);
  const title = async (): Promise<void> => {
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
    await page.evaluate(() => window.__hts!.advance(0.25, 8));
  };
  const clockIn = async (selector: string): Promise<Look[]> => {
    await page.click(selector);
    await page.waitForFunction(() => window.__hts!.mode() === 'play');
    return inPage<Look[]>(page, `${LOOK}\n return frames();`);
  };
  /** Escape, then Leave on the break card. */
  const clockOut = async (): Promise<void> => {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
    await page.click('.overlay-action[data-pause="leave"]');
    await title();
  };
  const pouring = (): Promise<unknown> => page.evaluate(() => window.__hts!.state().pouring);
  const chute = passProp('chute');
  await page.goto('./?test=1&preset=test');
  await title();
  await page.evaluate(() => window.__hts!.freeze(true));
  await clockIn('.title-btn.new');
  // the click started the sound
  await page.waitForFunction(() => window.__hts!.audio().state === 'running');
  // some seconds' worth in the pouch, going down the chute, and the display's notes up
  await inPage(
    page,
    `${own([['brush.unlock', 1], ['carry.apron', 4]], { tutorial: false })}
  h.command({ t: 'tool', tool: ${TOOL_BRUSH} });
  let { yaw } = h.state().camera;
  for (let k = 0; k < 200 && h.state().pouchN < 0.7 * h.state().pouchCap; k++) h.stepTicks(60, { yaw: (yaw += 0.12), aimYaw: yaw, aimPitch: -0.8, buttons: ${BTN_USE} });
  h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
  h.advance(0.5, 60, { drawEvery: 10 });`,
  );
  await notesUp(page);
  const left = await inPage<Look>(page, `${LOOK}\n return look();`);
  expect(await pouring()).toBe(true);
  expect(left.rattle).toBe(1);
  expect(left.notes).toEqual(expect.arrayContaining(NOTES));
  await clockOut();
  const next = await clockIn('.title-btn.new');
  console.log(`[another game] left with ${JSON.stringify(left)}; then ${JSON.stringify(next[0])}`);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  expect(next.map((x) => x.rattle)).toEqual([0, 0, 0, 0, 0, 0]);
  // nor is anything else of the last shift's seen (the hint is the new shift's own)
  expect(next[0]).toMatchObject({ inAir: 0, counter: String(TOTAL_SPRINKLES) });
  for (const x of next) expect(x.notes.filter((c) => c !== 'hint')).toEqual([]);
  // the first shift, saved in the middle of its pour
  await clockOut();
  const back = await clockIn('[data-key="1:play"]');
  expect(await pouring()).toBe(true);
  expect(back.map((x) => x.rattle)).toEqual([1, 1, 1, 1, 1, 1]);
});

test("a shift left in the middle of a tube ride, for one that sets off down a tube at once: the pipe lies the way that one's rider faces", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const chute = passProp('chute');
  type Ride = ReturnType<NonNullable<Window['__hts']>['rideView']>;
  /** A new shift, and down the chute in its first frame, facing this way; then the ride after so many frames more. */
  const ride = (yaw: number, frames: number): Promise<[Ride, Ride]> =>
    inPage(
      page,
      `h.freeze(true);
  h.overlay('none');
  h.newGame(7);
  ${own([['legs.tubePass', 1]], { tutorial: false })}
  const at = h.state().player;
  const set = [8, 10, 12].some((m) => [0, 1, 2, 3, 4, 5].some((a) => h.command({ t: 'place', kind: 'inlet', u: at.u + (m * Math.cos(a)) / ${R_MAJOR}, v: at.v + (m * Math.sin(a)) / ${R_TUBE} })));
  if (!set) throw new Error('no room for an inlet');
  h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
  h.look(${yaw}, -0.1);
  if (!h.command({ t: 'tube', to: 1 })) throw new Error('the ride was refused');
  h.advance(1 / 60, 60);
  const first = h.rideView();
  h.advance(${frames} / 60, 60);
  return [first, h.rideView()];`,
    );
  // the first shift is left with its rider in the pipe, the world out of sight
  const [a0, a1] = await ride(0.3, 40);
  expect(a0).toMatchObject({ shown: true, whole: false });
  expect(a0.ahead).toBeCloseTo(1, 6);
  expect(a1).toMatchObject({ shown: true, whole: true });
  expect(a1.ahead).toBeCloseTo(1, 6);
  // the next one's rider faces the other way, and sets off at the first mouth of a pipe that lies ahead
  const [b0, b1] = await ride(2.9, 40);
  expect(b0).toEqual(a0);
  expect(b1).toEqual(a1);
});

/** Pixels of 480,000 that two pages may draw another way in the same picture. */
const FEW = 5;

/** How many pixels of two pictures are not the same. */
function apart(a: Uint8Array, b: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  return n;
}

test('a donut and the second order look as they did, to the last bit, once the other has been on screen, and as on any page; and what each is drawn with is made once', async ({ browser, baseURL }) => {
  test.setTimeout(400_000);
  // the clearing at the Pass close by; where the frosting ends; and a long way over the glaze
  const VIEWS = ['h.teleport(0.02, 0.05); h.look(0.4, -0.6);', 'h.teleport(0.4, 1.95); h.look(1.2, -0.35);', 'h.teleport(1.7, -0.3); h.look(2.2, -0.12);'];
  /** New shifts of these plates one after another on a page of their own: how each is seen from each place, and what the graphics card holds by then. */
  const served = async (plates: readonly number[]): Promise<{ seen: Uint8Array[]; held: [number, number] }[]> => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } });
    await context.addInitScript(refusePointerLock);
    const page = await context.newPage();
    await page.goto('./?test=1&fresh&preset=test');
    await page.waitForFunction(() => window.__hts?.ready === true);
    await inPage(page, "h.freeze(true); document.getElementById('ui').style.opacity = '0';");
    const out: { seen: Uint8Array[]; held: [number, number] }[] = [];
    for (const plate of plates) {
      await inPage(page, `h.newGame(7); h.plate(${plate}); h.overlay('none');`);
      await page.waitForFunction(() => window.__hts!.compiled());
      const seen: Uint8Array[] = [];
      for (const at of VIEWS) {
        await inPage(page, `${at} h.advance(0.5, 4); h.draw();`);
        // (left of the hand)
        seen.push(decodePng(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 600, height: 800 } })).rgba);
      }
      const { textures, geometries } = await page.evaluate(() => window.__hts!.render());
      out.push({ seen, held: [textures, geometries] });
    }
    await context.close();
    return out;
  };
  const plain = await served([0, 0, 0, 1]);
  const mixed = await served([0, 1, 0, 1]);
  console.log(`[another game] textures and geometries held: a donut three times ${plain.slice(0, 3).map((x) => x.held.join(' and ')).join(', ')}, then the second order ${plain[3].held.join(' and ')}; one after the other ${mixed.map((x) => x.held.join(' and ')).join(', ')}`);
  VIEWS.forEach((at, k) => {
    expect(apart(mixed[2].seen[k], mixed[0].seen[k]), `pixels of a donut after the second order that are not as before it: ${at}`).toBe(0);
    expect(apart(mixed[3].seen[k], mixed[1].seen[k]), `of the second order again: ${at}`).toBe(0);
    expect(apart(mixed[1].seen[k], mixed[0].seen[k]), `the second order is another plate: ${at}`).toBeGreaterThan(100_000);
    // (where two pieces cross, a pixel in half a million comes out another way from one page to the next, whatever was on it)
    expect(apart(mixed[2].seen[k], plain[2].seen[k]), `of a donut on another page: ${at}`).toBeLessThanOrEqual(FEW);
    expect(apart(mixed[3].seen[k], plain[3].seen[k]), `of the second order on another page: ${at}`).toBeLessThanOrEqual(FEW);
  });
  expect(mixed[3].held, 'held by the graphics card after both twice, as after three donuts and the second order').toEqual(plain[3].held);
  expect(mixed[3].held[0], 'and no texture more than after both once').toBe(mixed[1].held[0]);
});
