// The diner as the player sees it, read from the picture (docs/SPEC.md, "Look" and "The world"; job M7-20). The room is a
// model the game draws into textures of its own (src/render/room.ts), looked up from there by the backdrop and by everything
// that shines. What the model holds and how the light is weighed is tests/rules/room.test.ts and look.test.ts; here:
// - clean glaze shows the room as thick wet sugar does: broad soft lights, and no thin bright line anywhere, near or far;
// - on the opening view every colour of the jimmies is the palette's own to the eye, and between the pieces every zone's
//   frosting its own, the deep ones too;
// - the light changes over seconds without a step, no side of the room ahead of another, a few parts of the picture to a frame;
// - a picture wanted that is not there is made whole at once: after frames nobody painted, and after a lost picture;
// - it needs nothing a browser may refuse (no floating-point textures), and its memory is held;
// - the customer at Table 7 lifts the mug, is as soft as the room, and is still with reduced motion;
// - the ceiling fan shows its hub and all its blades at every time of day, and spun up by a gust it does not flicker.

import type { Page } from '@playwright/test';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { STAGE_EASE } from '../../src/render/daylight.ts';
import { STEPS } from '../../src/render/room.ts';
import { DU, DV, R_MAJOR, R_TUBE, TOTAL_SPRINKLES, TU, TV, V_MAX } from '../../src/sim/geom.ts';
import { BTN_GUST } from '../../src/sim/state.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { LIN, labOf } from './ground.ts';
import { painting } from './paint.ts';
import { ALL_CERTS, own } from './stage.ts';

test.use({ paint: 'looked at' });

const DEG = Math.PI / 180;

interface Pic {
  w: number;
  h: number;
  rgba: Uint8Array;
}

/**
 * The test build at a preset, a new shift, its clock in the test's hands and the interface hidden. No frame of the page's own
 * is drawn before that: what moves by itself (a lamp's blink) goes by the time shown, and would stand elsewhere on each page.
 */
async function open(page: Page, preset: string): Promise<void> {
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const held: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (f) => held.push(f);
    (window as unknown as { __letGo: () => void }).__letGo = () => {
      window.requestAnimationFrame = real;
      for (const f of held.splice(0)) real(f);
    };
  });
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  // (asked by a timer: Playwright asks in every frame, and there is none)
  await page.waitForFunction(() => window.__hts?.ready === true, undefined, { polling: 50 });
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    (window as unknown as { __letGo: () => void }).__letGo();
    h.overlay('none');
    document.getElementById('ui')!.style.opacity = '0';
  });
}

/** Where to look from (u, v) of the donut to face a direction round the horizon (the world's azimuth). */
const facing = (az: number, u: number): number => u + Math.PI / 2 - az;

const run = (page: Page, code: string): Promise<unknown> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
const stats = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.render());

async function shoot(page: Page): Promise<Pic> {
  const img = decodePng(await page.screenshot({ type: 'png' }));
  return { w: img.width, h: img.height, rgba: img.rgba };
}

/** The largest difference of any channel between two pictures, and how many pixels differ at all. */
function apart(a: Pic, b: Pic): { most: number; pixels: number } {
  expect([b.w, b.h]).toEqual([a.w, a.h]);
  let most = 0;
  let pixels = 0;
  for (let i = 0; i < a.rgba.length; i += 4) {
    const d = Math.max(Math.abs(a.rgba[i] - b.rgba[i]), Math.abs(a.rgba[i + 1] - b.rgba[i + 1]), Math.abs(a.rgba[i + 2] - b.rgba[i + 2]));
    if (d > 0) pixels++;
    if (d > most) most = d;
  }
  return { most, pixels };
}

/** Luminance (0..255) of a part of the picture: [x0, y0, x1, y1). */
function lumOf(p: Pic, [x0, y0, x1, y1]: readonly number[]): { w: number; h: number; at: Float32Array } {
  const w = x1 - x0;
  const h = y1 - y0;
  const at = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((y + y0) * p.w + x + x0) * 4;
      at[y * w + x] = 0.2126 * p.rgba[i] + 0.7152 * p.rgba[i + 1] + 0.0722 * p.rgba[i + 2];
    }
  return { w, h, at };
}

/**
 * The share of a part of the picture that is a bright line, spot or band no wider than about `k` pixels: more than `over`
 * levels brighter than both of the pixels `k` to either side, across, down or along a diagonal.
 */
function lines(l: { w: number; h: number; at: Float32Array }, k: number, over: number): number {
  let n = 0;
  for (let y = k; y < l.h - k; y++)
    for (let x = k; x < l.w - k; x++) {
      const i = y * l.w + x;
      const c = l.at[i] - over;
      for (const s of [k, k * l.w, k * l.w + k, k * l.w - k])
        if (l.at[i - s] < c && l.at[i + s] < c) {
          n++;
          break;
        }
    }
  return n / ((l.h - 2 * k) * (l.w - 2 * k));
}

/** The most a part of the picture changes from one pixel to the next, across or down. */
function steepest(l: { w: number; h: number; at: Float32Array }): number {
  let step = 0;
  for (let y = 0; y < l.h - 1; y++)
    for (let x = 0; x < l.w - 1; x++) {
      const i = y * l.w + x;
      step = Math.max(step, Math.abs(l.at[i + 1] - l.at[i]), Math.abs(l.at[i + l.w] - l.at[i]));
    }
  return step;
}

// ---- clean glaze ----

/** Two hours in, on glaze the shift has cleaned: near, off toward Table 7, and back across the crown; and where only glaze is seen (px). */
const GLAZE = [
  { what: 'at the feet', yaw: 40 * DEG, pitch: -0.45, part: [0, 470, 680, 800] },
  { what: 'toward Table 7', yaw: -60 * DEG, pitch: -0.2, part: [0, 560, 680, 800] },
  { what: 'over the crown', yaw: 150 * DEG, pitch: -0.3, part: [80, 420, 680, 800] },
] as const;

for (const preset of ['low', 'high'])
  test(`clean glaze shows broad soft lights and no thin bright line, in the morning and at closing time, on ${preset}`, async ({ page }) => {
    test.setTimeout(400_000);
    await open(page, preset);
    await run(page, `h.fixture('2h'); h.overlay('none'); h.command({ t: 'tool', tool: 0 }); h.tiltShift(false); h.teleport(0.05, 0.05);`);
    for (const stage of [0, 3])
      for (const v of GLAZE) {
        await run(page, `h.daylight(${stage}); h.look(${v.yaw}, ${v.pitch}); h.advance(1, 4);`);
        const l = lumOf(await shoot(page), v.part);
        const thin = lines(l, 10, 6);
        const broad = lines(l, 60, 3);
        console.log(`${preset}, ${stage === 0 ? 'morning' : 'closing time'}, ${v.what}: ${(thin * 100).toFixed(2)}% of the glaze a thin bright line, ${(broad * 100).toFixed(1)}% a broad light`);
        // (before the room was a picture: 1.1 to 2.9% at Low, 3.3 to 4.9% at High)
        expect(thin, `${v.what}: thin bright lines`).toBeLessThan(0.002);
        expect(broad, `${v.what}: broad soft lights`).toBeGreaterThan(0.02);
      }
  });

// ---- the opening view ----

const JIMMIES = TOPPINGS.find((t) => t.id === 'jimmies')!.variants.map((v) => v.color);

for (const preset of ['low', 'high'])
  test(`on the opening view every colour of the jimmies is the palette's own to the eye, on ${preset}`, async ({ page }) => {
    await open(page, preset);
    await run(
      page,
      `h.tiltShift(false);
       h.teleport(${0.3 / R_MAJOR}, ${1.9 / R_TUBE});
       h.look(${33 * DEG}, -0.76);
       h.stepTicks(30, { yaw: ${33 * DEG}, aimYaw: ${33 * DEG}, aimPitch: -0.76 });
       h.draw();`,
    );
    const p = await shoot(page);
    const want = JIMMIES.map((hex) => {
      const lab = labHex(hex);
      return { hex, lab, hue: Math.atan2(lab[2], lab[1]), seen: [] as [number, number, number][] };
    });
    // the pixels of each colour: nearest to it in hue, and coloured enough to be candy and not glaze
    for (let y = 130; y < 700; y++)
      for (let x = 0; x < p.w; x++) {
        const i = (y * p.w + x) * 4;
        const lab = labOf([LIN[p.rgba[i]], LIN[p.rgba[i + 1]], LIN[p.rgba[i + 2]]]);
        if (Math.hypot(lab[1], lab[2]) < 42) continue;
        const hue = Math.atan2(lab[2], lab[1]);
        let near = want[0];
        let least = Infinity;
        for (const c of want) {
          const d = Math.abs(((hue - c.hue + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
          if (d < least) {
            least = d;
            near = c;
          }
        }
        if (least < 0.16) near.seen.push(lab);
      }
    const middle = (a: number[]): number => a.sort((x, y) => x - y)[a.length >> 1];
    const shown = want.map((c) => {
      expect(c.seen.length, `pixels of ${c.hex}`).toBeGreaterThan(200);
      const m = [0, 1, 2].map((k) => middle(c.seen.map((s) => s[k])));
      return { hex: c.hex, far: Math.hypot(m[0] - c.lab[0], m[1] - c.lab[1], m[2] - c.lab[2]), chroma: Math.hypot(m[1], m[2]) / Math.hypot(c.lab[1], c.lab[2]) };
    });
    console.log(`${preset}: ${shown.map((c) => `${c.hex} ${c.far.toFixed(1)} from the palette, ${(c.chroma * 100).toFixed(1)}% of its colour`).join('; ')}`);
    // (before: 9 to 20 off, 73 to 86% of the colour)
    for (const c of shown) {
      expect(c.far, `${c.hex} in the middle of its range, off the palette`).toBeLessThan(12);
      expect(c.chroma, `${c.hex}: its colour`).toBeGreaterThan(0.9);
    }
  });

/** A colour of the content's tables as the eye takes it. */
const labHex = (hex: string): [number, number, number] => labOf([1, 3, 5].map((i) => LIN[parseInt(hex.slice(i, i + 2), 16)]));

/** Well inside each zone, where its frosting is not on its way into the next one's: the middle of the tile with the most of its own zone round it, nearer the crown rather than down a side. */
function heartOf(page: Page, zones: number[]): Promise<{ u: number; v: number }[]> {
  return page.evaluate(
    ([zones, TU, TV, DU, DV, V_MAX]) => {
      // (the bare pad the Pass stands on is no zone's)
      const zone = window.__hts!.tiles(Array.from({ length: TU * TV }, (_, i) => i)).map((t) => (t[0] > 0 ? t[3] : -1));
      // how many tiles it is to another zone's (or to the lip), by steps to the next tile
      const deep = new Int16Array(TU * TV).fill(-1);
      const round = (i: number): number[] => [(i % TU === 0 ? TU : 0) + i - 1, (i % TU === TU - 1 ? -TU : 0) + i + 1, i - TU, i + TU];
      let edge: number[] = [];
      for (let i = 0; i < zone.length; i++) if (round(i).some((j) => zone[j] !== zone[i])) edge.push(i);
      for (let d = 0; edge.length > 0; d++) {
        for (const i of edge) deep[i] = d;
        edge = [...new Set(edge.flatMap(round))].filter((j) => deep[j] < 0 && zone[j] !== undefined);
      }
      return zones.map((z) => {
        let best = 0;
        let most = -Infinity;
        for (let i = 0; i < zone.length; i++) {
          const s = Math.min(deep[i], 12) - Math.abs(Math.floor(i / TU) - TV / 2) / 4;
          if (zone[i] === z && s > most) {
            most = s;
            best = i;
          }
        }
        return { u: ((best % TU) * 8 + 4) * DU, v: -V_MAX + (Math.floor(best / TU) * 8 + 4) * DV };
      });
    },
    [zones, TU, TV, DU, DV, V_MAX] as const,
  );
}

test("between the pieces every zone's frosting is its own colour, the deep ones too: no grey light over it", async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'low');
  const shown: { zone: number; far: number; chroma: number }[] = [];
  const at = await heartOf(page, ZONES.map((z) => z.id));
  for (const [i, z] of ZONES.entries()) {
    await run(page, `h.teleport(${at[i].u}, ${at[i].v}); h.look(0.6, -0.85); h.advance(1, 4);`);
    const p = await shoot(page);
    const paint = labHex(z.frosting);
    // the commonest colour of those anywhere near the paint: the ground itself, not its shadows nor the pieces
    const bins = new Map<number, number[]>();
    for (let y = 250; y < 620; y++)
      for (let x = 0; x < 640; x++) {
        const i = (y * p.w + x) * 4;
        const c = labOf([LIN[p.rgba[i]], LIN[p.rgba[i + 1]], LIN[p.rgba[i + 2]]]);
        if (Math.hypot(c[0] - paint[0], c[1] - paint[1], c[2] - paint[2]) > 35) continue;
        const key = ((p.rgba[i] >> 2) << 12) | ((p.rgba[i + 1] >> 2) << 6) | (p.rgba[i + 2] >> 2);
        const b = bins.get(key) ?? [0, 0, 0, 0];
        for (let k = 0; k < 3; k++) b[k] += c[k];
        b[3]++;
        bins.set(key, b);
      }
    const most = [...bins.values()].sort((a, b) => b[3] - a[3])[0];
    expect(most?.[3] ?? 0, `zone ${z.id}: pixels of its commonest ground`).toBeGreaterThan(300);
    const c = [0, 1, 2].map((k) => most[k] / most[3]);
    shown.push({ zone: z.id, far: Math.hypot(c[0] - paint[0], c[1] - paint[1], c[2] - paint[2]), chroma: Math.hypot(c[1], c[2]) / Math.hypot(paint[1], paint[2]) });
  }
  console.log(`the frosting between the pieces: ${shown.map((c) => `zone ${c.zone} ${c.far.toFixed(1)} from its paint, ${(c.chroma * 100).toFixed(0)}% of its colour`).join('; ')}`);
  // (with the whole room's light thrown back by the ground between the pieces: 12.5 off in zone 9, 14.7 and 70% in zone 10)
  for (const c of shown) {
    expect(c.far, `zone ${c.zone}: off its paint`).toBeLessThan(10);
    expect(c.chroma, `zone ${c.zone}: its colour`).toBeGreaterThan(0.8);
  }
});

// ---- the light changes ----

/** From golden hour into closing time: half the donut cleared through the rules, the last few sprinkles of it still to go. */
const BEFORE_CLOSING = `${own([ALL_CERTS])}
  h.settings({ shake: 0 });
  h.crewRemove(${Math.floor(TOTAL_SPRINKLES / 2) - 20} - h.state().removed);
  past();
  h.advance(4, 4, { noDraw: true });
  past();
  h.overlay('none');`;
/** The part of a 640 x 400 picture the tool in the hand sways in, in blocks of 20 pixels: [x0, y0, x1, y1). */
const HAND = [16, 10, 26, 18] as const;
/** Frames of the ease measured, and their length (seconds of display time). */
const EASE_DT = 0.1;
const FRAMES = Math.round(STAGE_EASE / EASE_DT) + 6;
const MIDDLE = Math.round(FRAMES / 2);

test('the light changes over six seconds without a step, no part of the room ahead of another, and stands as if it had always been so', async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 640, height: 400 });
  // away from the Pass, whose lamps blink: past Table 7 toward the window, up at the lamps; and toward the back bar
  const u = -0.5;
  const views = [
    [facing(190 * DEG, u), 0.35],
    [facing(30 * DEG, u), 0.35],
  ] as const;
  let pictures: Pic[] = [];
  for (const [yaw, pitch] of views) {
    const mid: Pic[] = [];
    for (const all of [true, false]) {
      await open(page, 'low');
      await run(page, BEFORE_CLOSING);
      await run(page, `h.teleport(${u}, ${2 / R_TUBE}); h.look(${yaw}, ${pitch}); h.draw();`);
      expect((await stats(page)).daylight, 'golden hour').toBe(2);
      if (all) await painting(page, true);
      // the frame before, whole; then the last sprinkles of the half, and the ease a frame at a time
      const seen = await page.evaluate(
        ({ dt, frames, all, middle }) => {
          const h = window.__hts!;
          const view = document.getElementById('view') as HTMLCanvasElement;
          const small = new OffscreenCanvas(32, 20);
          const g = small.getContext('2d', { willReadFrequently: true })!;
          const out: { grid: number[]; steps: number; pictures: number }[] = [];
          const read = (): void => {
            g.drawImage(view, 0, 0, 32, 20);
            const r = h.render();
            out.push({ grid: [...g.getImageData(0, 0, 32, 20).data], steps: r.roomSteps, pictures: r.roomPictures });
          };
          h.repaint();
          read();
          h.crewRemove(40);
          h.play(1, {}, dt);
          read();
          for (let i = 1; i < (all ? frames : middle); i++) {
            h.play(0, {}, dt);
            if (all && i === middle - 1) return out;
            read();
          }
          return out;
        },
        { dt: EASE_DT, frames: FRAMES, all, middle: MIDDLE },
      );
      expect((await stats(page)).daylight, 'into closing time').toBe(3);
      // half-way: the same picture whether every frame was painted or none
      mid.push(await shoot(page));
      if (!all) continue;
      const rest = await page.evaluate(
        ({ dt, n }) => {
          const h = window.__hts!;
          const view = document.getElementById('view') as HTMLCanvasElement;
          const small = new OffscreenCanvas(32, 20);
          const g = small.getContext('2d', { willReadFrequently: true })!;
          const out: { grid: number[]; steps: number; pictures: number }[] = [];
          for (let i = 0; i <= n; i++) {
            // (the first is the frame looked at just now, over again)
            if (i === 0) h.repaint();
            else h.play(0, {}, dt);
            g.drawImage(view, 0, 0, 32, 20);
            const r = h.render();
            out.push({ grid: [...g.getImageData(0, 0, 32, 20).data], steps: r.roomSteps, pictures: r.roomPictures });
          }
          return out;
        },
        { dt: EASE_DT, n: FRAMES - MIDDLE },
      );
      const film = [...seen, ...rest];
      // every block of the picture, frame by frame: how far each channel went, against the frames beside it
      let worst = { over: -Infinity, frame: 0, block: 0, went: 0, beside: 0 };
      let far = 0;
      for (let c = 0; c < film[0].grid.length; c++) {
        if (c % 4 === 3) continue;
        const [bx, by] = [(c >> 2) % 32, Math.floor((c >> 2) / 32)];
        if (bx >= HAND[0] && by >= HAND[1] && bx < HAND[2] && by < HAND[3]) continue;
        const went = film.slice(1).map((f, i) => Math.abs(f.grid[c] - film[i].grid[c]));
        far = Math.max(far, Math.abs(film[film.length - 1].grid[c] - film[0].grid[c]));
        for (let i = 1; i < went.length - 1; i++) {
          const beside = Math.max(went[i - 1], went[i + 1]);
          const over = went[i] - 2 * beside;
          if (over > worst.over) worst = { over, frame: i, block: c >> 2, went: went[i], beside };
        }
      }
      // (the picture looked at half-way was painted over again, the room with it: that is the test's doing, between the two reels)
      const made = [seen, rest].flatMap((reel) => reel.slice(1).map((f, i) => [f.steps - reel[i].steps, f.pictures - reel[i].pictures]));
      const most = Math.max(...made.map((m) => m[0]));
      const whole = made.reduce((n, m) => n + m[1], 0);
      console.log(`looking ${Math.round(yaw / DEG)} degrees: the room goes up to ${far} levels; the worst frame went ${worst.went} beside ${worst.beside} (block ${worst.block}, frame ${worst.frame}); at most ${most} of ${STEPS} steps of a picture in a frame, ${whole} picture`);
      expect(far, 'the light did change').toBeGreaterThan(40);
      expect(worst.over, `a step: block ${worst.block} went ${worst.went} in frame ${worst.frame}, ${worst.beside} beside it`).toBeLessThanOrEqual(3);
      expect(most, 'steps of the new picture in one frame').toBeLessThanOrEqual(3);
      expect(whole, 'pictures of the room made for it').toBe(1);
      // and there it stands: the picture of a page that opens in closing time
      const there = await shoot(page);
      await run(page, `h.daylight(3); h.draw();`);
      await page.evaluate(() => window.__hts!.preset('high'));
      await page.evaluate(() => window.__hts!.preset('low'));
      await run(page, `h.draw();`);
      expect(apart(there, await shoot(page)).most, 'against the same light drawn afresh').toBeLessThanOrEqual(1);
      pictures.push(there);
    }
    expect(apart(mid[0], mid[1]), 'half-way, painted all along and painted only now').toEqual({ most: 0, pixels: 0 });
  }
  expect(pictures).toHaveLength(views.length);
  pictures = [];
});

// ---- wanted at once ----

/** On the crown at Table 7's side: the window, the customer, the lamps, clean and covered glaze. */
const ACROSS = `h.fixture('30min'); h.overlay('none'); h.command({ t: 'tool', tool: 0 }); h.teleport(${5 / R_MAJOR}, ${2 / R_TUBE}); h.look(${-60 * DEG}, 0.05); h.advance(1, 4);`;

test('a light set, the frames after it unpainted, another set and back: the next picture is right at once, on Low and on High', async ({ page }) => {
  test.setTimeout(400_000);
  for (const preset of ['low', 'high']) {
    await open(page, preset);
    await run(page, ACROSS);
    await run(page, `h.daylight(0); h.draw();`);
    const first = await shoot(page);
    await run(page, `h.daylight(3); h.draw();`);
    const night = await shoot(page);
    expect(apart(first, night).pixels, 'another light is another picture').toBeGreaterThan((first.w * first.h) / 2);
    await run(page, `h.daylight(2); h.draw(); h.draw(); h.daylight(1); h.draw(); h.daylight(0); h.draw();`);
    expect(apart(first, await shoot(page)), `${preset}: the morning again`).toEqual({ most: 0, pixels: 0 });
    await run(page, `h.daylight(1); h.draw(); h.daylight(3);`);
    await run(page, `h.draw();`);
    expect(apart(night, await shoot(page)), `${preset}: closing time again`).toEqual({ most: 0, pixels: 0 });
  }
});

test('after a lost picture the room is drawn again, the same to the pixel', async ({ page }) => {
  test.setTimeout(400_000);
  for (const preset of ['low', 'high']) {
    await open(page, preset);
    await run(page, ACROSS);
    await run(page, `h.daylight(3); h.draw();`);
    const before = await shoot(page);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const c = document.getElementById('view') as HTMLCanvasElement;
          const ext = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
          c.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 50), { once: true });
          c.addEventListener('webglcontextrestored', () => setTimeout(resolve, 0), { once: true });
          ext.loseContext();
        }),
    );
    await run(page, `h.draw();`);
    const d = apart(before, await shoot(page));
    expect(d.pixels, `${preset}: pixels that differ`).toBe(0);
  }
});

test('a browser that will not draw into or smooth floating-point textures shows the same room and the same glaze', async ({ page, watch }) => {
  test.setTimeout(400_000);
  const refused = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'EXT_float_blend', 'OES_texture_float_linear', 'OES_texture_half_float_linear'];
  const shots: Pic[] = [];
  for (const refuse of [false, true]) {
    if (refuse)
      await page.addInitScript((names) => {
        const get = WebGL2RenderingContext.prototype.getExtension as (this: WebGL2RenderingContext, n: string) => unknown;
        WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, n: string) {
          return names.includes(n) ? null : get.call(this, n);
        } as typeof WebGL2RenderingContext.prototype.getExtension;
        const list = WebGL2RenderingContext.prototype.getSupportedExtensions;
        WebGL2RenderingContext.prototype.getSupportedExtensions = function () {
          return (list.call(this) ?? []).filter((n) => !names.includes(n));
        };
      }, refused);
    await open(page, 'low');
    expect(await page.evaluate(() => (document.getElementById('view') as HTMLCanvasElement).getContext('webgl2')!.getExtension('EXT_color_buffer_float') !== null)).toBe(!refuse);
    await run(page, ACROSS);
    shots.push(await shoot(page));
  }
  expect(apart(shots[0], shots[1])).toEqual({ most: 0, pixels: 0 });
  // and at High, whose own passes (bloom, tilt-shift) then stand down, the room is there
  await open(page, 'high');
  await run(page, ACROSS);
  expect((await stats(page)).postPasses).toBe(0);
  const high = await shoot(page);
  const l = lumOf(high, [0, 0, high.w, 300]);
  const sorted = [...l.at].sort((a, b) => a - b);
  expect(sorted[Math.floor(sorted.length * 0.95)] - sorted[Math.floor(sorted.length * 0.05)], 'light and dark in the room').toBeGreaterThan(40);
  // (three.js says once a page what this browser lacks, over a texture of the donut's that only needs reading)
  watch.problems.splice(0, watch.problems.length, ...watch.problems.filter((p) => p !== '[console.warning] THREE.WebGLRenderer: EXT_color_buffer_float extension not supported.'));
});

test("the room's memory: at most 8 MB on Low and 16 MB on High while the light changes, half of that at rest, and then nothing of it is drawn again", async ({ page }) => {
  test.setTimeout(400_000);
  for (const [preset, most] of [
    ['low', 8],
    ['high', 16],
  ] as const) {
    await open(page, preset);
    await run(page, BEFORE_CLOSING);
    await run(page, `h.teleport(${5 / R_MAJOR}, ${2 / R_TUBE}); h.look(${-60 * DEG}, 0.05); h.draw();`);
    const one = await stats(page);
    // an ease holds two pictures, both ends of it, and at its start what the second is made with
    const easing = await page.evaluate(() => {
      const h = window.__hts!;
      h.crewRemove(40);
      const bytes: number[] = [];
      for (let i = 0; i < 20; i++) {
        h.play(i === 0 ? 1 : 0, {}, 0.1);
        bytes.push(h.render().roomBytes);
      }
      return { pictures: h.render().roomPictures, making: Math.max(...bytes), easing: bytes[19] };
    });
    expect(easing.pictures, 'the light is on its way').toBe(one.roomPictures + 1);
    expect(easing.easing).toBeGreaterThan(one.roomBytes);
    expect(easing.making).toBeGreaterThan(easing.easing);
    expect(easing.making).toBeLessThan(most * 1e6);
    await run(page, `for (let i = 0; i < 60; i++) h.play(0, {}, 0.1);`);
    const after = await stats(page);
    console.log(`${preset}: the room and Table 7 hold ${(one.roomBytes / 1e6).toFixed(1)} MB of textures and targets at rest, ${(easing.easing / 1e6).toFixed(1)} MB while the light changes, ${(easing.making / 1e6).toFixed(1)} MB in the half second in which its picture is made, ${(after.roomBytes / 1e6).toFixed(1)} MB after`);
    expect(after.roomBytes, 'what is not needed any more is let go of').toBe(one.roomBytes);
    expect(after.roomBytes).toBeLessThan((most / 2) * 1e6);
    // at rest: frames go by and nothing of the room is drawn
    await run(page, `h.daylight(0); h.look(${-60 * DEG}, 0.05); h.settings({ reducedMotion: true }); h.advance(1, 4);`);
    const was = await stats(page);
    await run(page, `for (let i = 0; i < 30; i++) h.play(1, {}, 1 / 60);`);
    const now = await stats(page);
    expect([now.roomSteps, now.sevenDrawn]).toEqual([was.roomSteps, was.sevenDrawn]);
  }
});

// ---- what is drawn again in play ----

test('Table 7 and the steps of a new light are counted with the frame that draws them, and the densest view of a late shift has room for both', async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'high');
  await run(page, BEFORE_CLOSING);
  const seen = await page.evaluate(
    ([u, v, yaw]) => {
      const h = window.__hts!;
      let was = h.render();
      const frame = (ticks = 0): { calls: number; triangles: number; steps: number; seven: number } => {
        h.play(ticks, {}, 1 / 60);
        const r = h.render();
        const f = { calls: r.calls, triangles: r.triangles, steps: r.roomSteps - was.roomSteps, seven: r.sevenDrawn - was.sevenDrawn };
        was = r;
        return f;
      };
      h.teleport(u, v);
      h.look(yaw, 0.05);
      frame();
      const rest = frame();
      // the mug on its way up
      h.sip();
      frame();
      const lift = frame();
      for (let i = 0; i < 2000 && h.dinerView().lift > 0; i++) frame();
      const down = frame();
      // the last sprinkles of the half: closing time begins, a step of its picture to a frame
      h.crewRemove(40);
      const ease = [frame(1), ...Array.from({ length: 20 }, () => frame())];
      // another light set at once: a whole picture in one frame, as when a shift is loaded
      h.daylight(0);
      const whole = frame();
      // four hours in, where the most triangles are drawn (budgets.spec.ts)
      h.daylight(null);
      h.fixture('4h');
      h.overlay('none');
      h.teleport(-2.37, 0.78);
      h.look(2.03, -0.5);
      frame();
      const late = frame();
      return { rest, lift, down, ease, whole, late };
    },
    [-0.5, 2 / R_TUBE, facing(160 * DEG, -0.5)] as const,
  );
  const { rest, lift, down, ease, whole, late } = seen;
  expect([rest.steps, rest.seven], 'at rest nothing of the room is drawn').toEqual([0, 0]);
  const seven = { calls: lift.calls - rest.calls, triangles: lift.triangles - rest.triangles };
  expect(lift.seven, 'the mug moves: Table 7 is drawn again').toBe(1);
  expect(seven.calls, 'its calls are counted').toBe(2);
  expect(seven.triangles, 'and its triangles').toBeGreaterThan(5_000);
  const steps = ease.filter((f) => f.steps > 0);
  expect(steps.map((f) => f.steps), 'a step a frame').toEqual(Array.from({ length: STEPS }, () => 1));
  const step = { calls: Math.max(...steps.map((f) => f.calls)) - down.calls, triangles: Math.max(...steps.map((f) => f.triangles)) - down.triangles };
  expect(whole.steps).toBe(STEPS);
  const all = { calls: whole.calls - down.calls, triangles: whole.triangles - down.triangles };
  console.log(`Table 7 drawn again: ${seven.calls} draw calls, ${seven.triangles} triangles; a step of a new light, Table 7 with it: at most ${step.calls} and ${step.triangles}; a whole picture at once: ${all.calls} and ${all.triangles}; four hours in, where the most is drawn: ${late.calls} and ${late.triangles}`);
  expect(step.calls).toBeGreaterThan(0);
  expect(step.triangles).toBeGreaterThan(5_000);
  // (even a whole picture, which play never asks of one frame)
  for (const more of [seven, step, all]) {
    expect(late.calls + more.calls, 'draw calls at High').toBeLessThanOrEqual(200);
    expect(late.triangles + more.triangles, 'triangles at High').toBeLessThanOrEqual(1_200_000);
  }
});

// ---- the customer ----

test('the customer lifts the mug, as soft as the room behind; with reduced motion they sit still', async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'low');
  await run(page, `h.teleport(${5 / R_MAJOR}, ${2 / R_TUBE}); h.look(${-70 * DEG}, 0.14); h.advance(1, 4);`);
  // round the customer: the head, the shoulders and the mug's way up (px)
  const part = [460, 180, 860, 450] as const;
  const rest = await shoot(page);
  // the mug at the mouth
  await run(page, `h.sip(); for (let i = 0; i < 200 && h.dinerView().lift < 0.98; i++) h.play(0, {}, 0.05);`);
  expect(await page.evaluate(() => window.__hts!.dinerView().lift)).toBeGreaterThan(0.95);
  const lifted = await shoot(page);
  const a = lumOf(rest, part);
  const b = lumOf(lifted, part);
  let moved = 0;
  for (let i = 0; i < a.at.length; i++) if (Math.abs(a.at[i] - b.at[i]) > 12) moved++;
  expect(moved / a.at.length, 'the share of the picture round them that the lift changes').toBeGreaterThan(0.05);
  // out of focus: from one pixel to the next the light changes by a little at most, on them and in the room about them
  for (const [what, l] of [
    ['at rest', a],
    ['with the mug up', b],
  ] as const) {
    const step = steepest(l);
    console.log(`Table 7 ${what}: at most ${step.toFixed(1)} levels from a pixel to the next`);
    expect(step, what).toBeLessThan(14);
  }
  // reduced motion: put down, and never lifted again
  await run(page, `h.settings({ reducedMotion: true }); h.advance(10, 2, { drawEvery: 1000 });`);
  const still = await page.evaluate(() => window.__hts!.dinerView());
  const calm = lumOf(await shoot(page), part);
  await run(page, `h.advance(120, 2, { drawEvery: 1000 });`);
  expect(await page.evaluate(() => window.__hts!.dinerView())).toEqual({ ...still, lift: 0 });
  const later = lumOf(await shoot(page), part);
  let most = 0;
  for (let i = 0; i < calm.at.length; i++) most = Math.max(most, Math.abs(calm.at[i] - later.at[i]));
  expect(most, 'the same picture two minutes later').toBeLessThanOrEqual(1);
});

test('the customer thins out as one thing as they lean away for the plate, and the mug as it leaves the table: never brighter than they are, nothing showing through', async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'low');
  await run(page, `h.daylight(3); h.teleport(${5 / R_MAJOR}, ${2 / R_TUBE}); h.look(${-70 * DEG}, 0.14); h.advance(1, 4);`);
  // the customer at rest, who thins evenly; then the mug half-way up before the chest (its far side shows through a little: it is small, and gone in half a second)
  for (const [what, figure, mug, part, even] of [
    ['the customer', 1, 0, [440, 170, 860, 450], 0.1],
    ['the mug', 0, 1, [460, 300, 700, 430], 0.25],
  ] as const) {
    if (mug) await run(page, `h.dinerFade(1, 1); h.sip(); for (let i = 0; i < 200 && h.dinerView().lift < 0.6; i++) h.play(0, {}, 0.05);`);
    const looks: Pic[] = [];
    for (const k of [1, 0.75, 0.5, 0.25, 0]) {
      const at = { figure: figure ? k : 1, mug: mug ? k : 1 };
      await run(page, `h.dinerFade(${at.figure}, ${at.mug}); h.draw();`);
      expect(await page.evaluate(() => window.__hts!.dinerView())).toMatchObject(at);
      looks.push(await shoot(page));
    }
    const [there, gone] = [looks[0], looks[4]];
    // the brightest and the darkest of each colour round them (they lean as they go, so not pixel by pixel)
    const ends = (p: Pic): number[] => {
      const out = [0, 0, 0, 255, 255, 255];
      for (let y = part[1]; y < part[3]; y++)
        for (let x = part[0]; x < part[2]; x++)
          for (let c = 0; c < 3; c++) {
            const v = p.rgba[(y * p.w + x) * 4 + c];
            out[c] = Math.max(out[c], v);
            out[c + 3] = Math.min(out[c + 3], v);
          }
      return out;
    };
    const [full, none] = [ends(there), ends(gone)];
    const plain: number[] = [];
    let over = 0;
    let step = 0;
    for (const m of looks.slice(1, 4)) {
      let went = 0;
      let of = 0;
      for (let y = part[1]; y < part[3]; y++)
        for (let x = part[0]; x < part[2]; x++)
          for (let c = 0; c < 3; c++) {
            const j = (y * there.w + x) * 4 + c;
            went += Math.abs(m.rgba[j] - gone.rgba[j]);
            of += Math.abs(there.rgba[j] - gone.rgba[j]);
          }
      expect(of / ((part[3] - part[1]) * (part[2] - part[0]) * 3), `${what}: seen at all`).toBeGreaterThan(4);
      plain.push(went / of);
      const now = ends(m);
      for (let c = 0; c < 3; c++) over = Math.max(over, now[c] - Math.max(full[c], none[c]), Math.min(full[c + 3], none[c + 3]) - now[c + 3]);
      step = Math.max(step, steepest(lumOf(m, part)));
    }
    console.log(`${what}, three quarters, half and a quarter there: ${plain.map((x) => (x * 100).toFixed(0)).join(', ')}% as plain; at most ${over} levels brighter or darker than with them or without, ${step.toFixed(1)} levels from a pixel to the next`);
    expect(over, `${what}: levels beyond both`).toBeLessThan(8);
    expect(step, `${what}: as soft as ever`).toBeLessThan(14);
    for (const [i, k] of [0.75, 0.5, 0.25].entries()) expect(Math.abs(plain[i] - k), `${what}: ${k * 100}% there`).toBeLessThan(even);
  }
});

// ---- the ceiling fan ----

test('the ceiling fan turns over the donut, a hub and four whole blades at every time of day; a gust smears them into an even disc', async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'low');
  await run(
    page,
    `${own([['fan.unlock', 1], ALL_CERTS])}
     past();
     h.settings({ shake: 0 });
     h.overlay('none');
     h.teleport(0.7, 0.1);`,
  );
  // from the crown, with the lamp over the counter behind: up at what hangs over the donut's middle, clear of the tool in the hand
  const up = `h.look(${-Math.PI / 2}, 1.14);`;
  const part = [410, 0, 870, 450] as const;
  const wide = part[2] - part[0];
  /** The patches of the picture where `at` holds, by their size in pixels, the small ones (noise) left out. */
  const patches = (d: Float32Array, at: (x: number) => boolean): number[] => {
    const seen = new Uint8Array(d.length);
    const sizes: number[] = [];
    for (let i = 0; i < d.length; i++) {
      if (seen[i] || !at(d[i])) continue;
      const todo = [i];
      seen[i] = 1;
      let n = 0;
      while (todo.length > 0) {
        const j = todo.pop()!;
        n++;
        const x = j % wide;
        for (const k of [x > 0 ? j - 1 : -1, x < wide - 1 ? j + 1 : -1, j - wide, j + wide])
          if (k >= 0 && k < d.length && !seen[k] && at(d[k])) {
            seen[k] = 1;
            todo.push(k);
          }
      }
      if (n >= 200) sizes.push(n);
    }
    return sizes;
  };
  const spin = await page.evaluate(() => (window.__hts!.feedback() as { fanSpin: number }).fanSpin);
  for (const stage of [0, 1, 2, 3]) {
    await run(page, `h.daylight(${stage}); ${up} h.advance(1, 4); h.draw();`);
    const a = lumOf(await shoot(page), part);
    // an eighth of a turn later its blades are where there was ceiling between them
    await run(page, `h.advance(${Math.PI / 4 / spin}, 8); h.draw();`);
    const b = lumOf(await shoot(page), part);
    const d = a.at.map((x, i) => x - b.at[i]);
    const [were, are] = [patches(d, (x) => x < -5), patches(d, (x) => x > 5)];
    console.log(`time of day ${stage}: blades of ${were.join(', ')} pixels, then ${are.join(', ')}`);
    for (const blades of [were, are]) {
      expect(blades.length, `time of day ${stage}: blades`).toBe(4);
      expect(Math.min(...blades), `time of day ${stage}: none cut short`).toBeGreaterThan(Math.max(...blades) * 0.6);
    }
  }
  // a gust: faster than three blades a second its blades are one even disc, so that nothing flickers, and its hub still shows it is a fan
  await run(
    page,
    `const p = h.state().player;
     h.lookAt(p.u + ${10 / R_MAJOR}, p.v);
     h.play(1, {}, 0.05);
     const c = h.state().camera;
     h.play(1, { yaw: h.state().player.yaw, aimYaw: c.yaw, aimPitch: c.pitch, buttons: ${BTN_GUST} }, 0.05);
     ${up}
     h.play(0, {}, 0.05);`,
  );
  const three = (3 * Math.PI) / 2;
  let last: ReturnType<typeof lumOf> | null = null;
  for (;;) {
    const now = await page.evaluate(() => (window.__hts!.feedback() as { fanSpin: number }).fanSpin);
    if (last === null) expect(now, 'spun up').toBeGreaterThan(10);
    if (now < three) break;
    const l = lumOf(await shoot(page), part);
    if (last) {
      let most = 0;
      for (let i = 0; i < l.at.length; i++) most = Math.max(most, Math.abs(l.at[i] - (last as { at: Float32Array }).at[i]));
      expect(most, `at ${now.toFixed(1)} rad/s: levels from one frame to another`).toBeLessThan(3);
    }
    last = l;
    await run(page, `for (let i = 0; i < 9; i++) h.play(0, {}, 0.05);`);
  }
  const hub = (last as ReturnType<typeof lumOf>).at;
  const mean = (x: number, y: number): number => {
    let sum = 0;
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) sum += hub[(y + j) * wide + x + i];
    return sum / 289;
  };
  const middle = [230, 222] as const;
  console.log(`the hub ${mean(...middle).toFixed(0)}, the disc half-way out ${mean(middle[0] + 100, middle[1]).toFixed(0)}`);
  expect(mean(...middle)).toBeLessThan(mean(middle[0] + 100, middle[1]) - 8);
});
