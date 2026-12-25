// Verification layer 11 for the eyes (docs/SPEC.md, "Eyes" and "Settings": "for each comfort option, a test
// that shows it changes what it claims to change (... colour-blind mode)"; M6-13). The colour-blind option
// claims a safe palette and a pattern for every topping variant: measured on the picture, up close where the
// pieces are models and farther out where the field paints them, and on what the renderer was given. The
// reticle's name for the piece it is on is always shown, not part of the option: it is checked with the option
// off and on, in both languages, and out of the way while the player plucks. The high-contrast reticle claims
// to stand out on every frosting: measured on the palest (the Crunch's cream) and the darkest (the Gilded
// End's maroon).
//
// The stage is the `test` preset, whose field is models only within 4.5 m (renderer.ts), so that the top of
// the view, 5.6 to 7.8 m out, is the painted field drawing each piece. Zone 1 is small: up close the pieces are
// its jimmies, and the painted rows show the field beyond it (the Chocolate Side's chocolate jimmies). The pictures in
// docs/screenshots/m6/colour-blind/ are the High preset's.

import type { Page } from '@playwright/test';
import { PLATES } from '../../src/content/plates.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { tIn, pieceNameKey } from '../../src/i18n/index.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, IN_ZONE, SETTLED, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): the picture read is of a view that stands still.
test.use({ paint: 'looked at' });

/** Rows of the 1280 x 800 view: the pieces drawn as models (within 2 m), and the painted field (5.6 to 7.8 m). */
const NEAR: readonly [number, number] = [560, 800];
const PAINTED: readonly [number, number] = [60, 130];

async function stage(page: Page, zone: number, plate = 0, preset = 'test', patch: Record<string, unknown> = {}): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(
    ({ body, patch, plate }) => {
      const h = window.__hts!;
      h.freeze(true);
      if (plate) h.plate(plate);
      h.settings(patch);
      new Function('h', body)(h);
      h.play(0, {}, 0.6);
    },
    { body: `${own([ALL_CERTS])}\n${IN_ZONE(zone)}\n${SETTLED}`, patch, plate },
  );
}

interface Shot {
  width: number;
  rgba: Uint8Array;
}

async function shot(page: Page, then: string): Promise<Shot> {
  await page.evaluate((body) => {
    const h = window.__hts!;
    new Function('h', body)(h);
    h.draw();
  }, then);
  const img = decodePng(await page.screenshot({ type: 'png' }));
  return { width: img.width, rgba: img.rgba };
}

/** Mean difference of two pictures over rows [y0, y1), per channel, 0..255, the right third (the hand) left out. */
function diff(a: Shot, b: Shot, [y0, y1]: readonly [number, number]): number {
  const x1 = Math.floor((a.width * 2) / 3);
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < x1; x++) {
      const i = (y * a.width + x) * 4;
      sum += Math.abs(a.rgba[i] - b.rgba[i]) + Math.abs(a.rgba[i + 1] - b.rgba[i + 1]) + Math.abs(a.rgba[i + 2] - b.rgba[i + 2]);
      n += 3;
    }
  }
  return sum / n;
}

const render = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.render());

for (const [plate, called] of [[0, ''], [1, ', the second order']] as const) test(`colour-blind mode swaps in the safe palette and puts each variant's pattern on its pieces, up close and in the painted field${called} (VER-055)`, async ({ page }) => {
  await stage(page, 1, plate);
  // The option claims the pieces, not the heads-up display, so the display is hidden for these pictures (D371):
  // over the painted rows it covers about two fifths of the strip measured (the counter's plate and what hangs
  // under it), and its pixels, which the option leaves alone, diluted the measure (1.94 with the display, 2.79
  // without, on 2026-12-21).
  await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important; }' });
  const off = await shot(page, '');
  expect(await render(page)).toMatchObject({ patternsNear: 0, patternsPainted: 0 });
  // on: the safe palette and the patterns; then the same palette with the patterns held off, to tell the two apart
  const on = await shot(page, `h.settings({ colourBlind: true });`);
  const patterned = PLATES[plate].toppings.reduce((n, tp) => n + tp.variants.filter((v) => v.pattern > 0).length, 0);
  expect(await render(page)).toMatchObject({ patternsNear: patterned, patternsPainted: patterned });
  const plain = await shot(page, `h.patterns(false);`);
  expect(await render(page)).toMatchObject({ patternsNear: 0, patternsPainted: 0 });
  const palette = { near: diff(off, plain, NEAR), painted: diff(off, plain, PAINTED) };
  const pattern = { near: diff(plain, on, NEAR), painted: diff(plain, on, PAINTED) };
  if (plate) {
    // (the caraway beyond the first zone's sesame is safe in the colours it is displayed in: the painted field is measured on the sesame, with no models drawn)
    const plain = await shot(page, 'h.field({ radius: 0.5, fade: 0.01 });');
    const on = await shot(page, 'h.patterns(true);');
    const off = await shot(page, 'h.settings({ colourBlind: false });');
    await page.evaluate(() => {
      window.__hts!.field(null);
      window.__hts!.settings({ colourBlind: true });
    });
    palette.painted = diff(off, plain, NEAR);
    pattern.painted = diff(plain, on, NEAR);
  }
  console.log(`mean change per channel: the palette ${palette.near.toFixed(1)} near (zone 1's models), ${palette.painted.toFixed(1)} painted (the field beyond); the patterns ${pattern.near.toFixed(1)} near, ${pattern.painted.toFixed(1)} painted`);
  for (const [what, d] of Object.entries({ ...palette })) expect(d, `the palette, ${what}`).toBeGreaterThan(2);
  for (const [what, d] of Object.entries({ ...pattern })) expect(d, `the patterns, ${what}`).toBeGreaterThan(2);
  // and off again: the display colours, nothing left of the option
  await page.evaluate(() => window.__hts!.patterns(true));
  const back = await shot(page, `h.settings({ colourBlind: false });`);
  expect(diff(off, back, NEAR)).toBeLessThan(0.5);
  expect(diff(off, back, PAINTED)).toBeLessThan(0.5);
});

test('the reticle names the piece the tweezers are on, with the option off and on, in both languages, and steps aside while plucking', async ({ page }) => {
  await stage(page, 1);
  const label = page.locator('.reticle-name');
  const names = (loc: 'en' | 'tr'): string[] => TOPPINGS[0].variants.map((_, v) => tIn(loc, pieceNameKey(0, v)));
  await expect(label).toBeVisible();
  expect(names('en')).toContain(await label.textContent());
  // it belongs to the reticle, not to the option
  await page.evaluate(() => {
    const h = window.__hts!;
    h.settings({ colourBlind: true });
    h.draw();
  });
  await expect(label).toBeVisible();
  expect(names('en')).toContain(await label.textContent());
  await page.evaluate(() => {
    const h = window.__hts!;
    h.locale('tr');
    h.draw();
  });
  await expect.poll(async () => names('tr').includes((await label.textContent()) ?? '')).toBe(true);
  // a pluck: the name steps aside; the aim moved on to the next piece at once, it stays aside while the player
  // might pluck again, and comes back half a second after the last pluck
  const look = await page.evaluate((use) => {
    const h = window.__hts!;
    const p = h.state().player as { yaw: number; aimYaw: number; aimPitch: number };
    const look = { yaw: p.yaw, aimYaw: p.aimYaw, aimPitch: p.aimPitch };
    h.play(1, { ...look, buttons: use }, 1 / 60);
    // the next piece: the aim stepped on a few centimetres at a time, with no display time going by
    for (let k = 1; k < 80 && (h.state().aim as { n: number }).n === 0; k++) {
      look.aimPitch = p.aimPitch + 0.01 * (k % 2 === 0 ? k / 2 : -(k + 1) / 2);
      h.play(1, look, 0);
    }
    return look;
  }, BTN_USE);
  await expect.poll(() => page.evaluate(() => (window.__hts!.state().aim as { n: number }).n)).toBeGreaterThan(0);
  await expect(label).toBeHidden();
  // display frames of a tenth of a second, with the rules ticking along: still aside at 0.3 s, back by 0.6 s
  const frames = (n: number): Promise<void> =>
    page.evaluate(
      ({ look, n }) => {
        for (let i = 0; i < n; i++) window.__hts!.play(6, look, 0.1);
      },
      { look, n },
    );
  await frames(3);
  await expect(label).toBeHidden();
  await frames(3);
  await expect(label).toBeVisible();
  expect(names('tr')).toContain(await label.textContent());
});

/** Pixels of the reticle's box (48 x 48 round the middle of the view): near-black, and the high-contrast yellow. */
async function ringPixels(page: Page): Promise<{ black: number; yellow: number }> {
  const img = decodePng(await page.screenshot({ type: 'png', clip: { x: 640 - 24, y: 400 - 24, width: 48, height: 48 } }));
  let black = 0;
  let yellow = 0;
  for (let i = 0; i < img.rgba.length; i += 4) {
    const [r, g, b] = [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]];
    if (r < 24 && g < 24 && b < 24) black++;
    if (r > 225 && g > 210 && b < 70) yellow++;
  }
  return { black, yellow };
}

for (const [zone, frosting, plate] of [
  [7, 'the palest frosting (the Crunch)', 0],
  [10, 'the darkest frosting (the Gilded End)', 0],
  [4, "the second order's yellowest cheese", 1],
] as const) {
  test(`the high-contrast reticle is a yellow ring outlined in black, wider than the plain one, on ${frosting}`, async ({ page }) => {
    await stage(page, zone, plate);
    await page.evaluate(() => window.__hts!.draw());
    const plain = await ringPixels(page);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.settings({ highContrastReticle: true });
      h.draw();
    });
    await expect(page.locator('.reticle')).toHaveClass(/contrast/);
    const style = await page.evaluate(() => {
      const s = (sel: string): { stroke: string; width: string; display: string } => {
        const c = getComputedStyle(document.querySelector(sel)!);
        return { stroke: c.stroke, width: c.strokeWidth, display: c.display };
      };
      return { out: s('.reticle .hc-out'), in: s('.reticle .hc-in'), plainOut: s('.reticle .ring-out') };
    });
    expect(style.out).toMatchObject({ stroke: 'rgb(0, 0, 0)', display: 'inline' });
    expect(style.in).toMatchObject({ stroke: 'rgb(255, 239, 0)', display: 'inline' });
    expect(style.plainOut.display).toBe('none');
    // the black on both sides of the yellow is wider than the plain ring's chocolate edge
    expect(parseFloat(style.out.width) - parseFloat(style.in.width)).toBeGreaterThan(4.5 - 2.2);
    const hc = await ringPixels(page);
    console.log(`zone ${zone}: plain ring ${JSON.stringify(plain)}, high-contrast ${JSON.stringify(hc)}`);
    expect(hc.yellow).toBeGreaterThan(150);
    expect(hc.black).toBeGreaterThan(150);
    expect(plain.yellow).toBe(0);
    // the name under it goes black and yellow too
    await expect(page.locator('.reticle-name')).toHaveClass(/contrast/);
  });
}

test('the settings show both options in both languages', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  for (const loc of ['en', 'tr'] as const) {
    await page.evaluate((l) => {
      const h = window.__hts!;
      h.locale(l);
      h.screen(null);
      h.screen('settings');
    }, loc);
    for (const key of ['set.colourBlind', 'set.highContrastReticle'] as const) await expect(page.getByText(tIn(loc, key), { exact: true })).toBeVisible();
  }
});

test('both options start off, are turned on from the settings screen, and are still on after a reload', async ({ page }) => {
  const open = async (): Promise<void> => {
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.locale('en');
      h.screen(null);
      h.screen('settings');
    });
  };
  const sw = (key: 'set.colourBlind' | 'set.highContrastReticle') => page.getByRole('switch', { name: tIn('en', key), exact: true });
  await page.goto('./?test=1&fresh&preset=test');
  await open();
  for (const key of ['set.colourBlind', 'set.highContrastReticle'] as const) {
    await expect(sw(key)).toHaveAttribute('aria-checked', 'false');
    await sw(key).click();
    await expect(sw(key)).toHaveAttribute('aria-checked', 'true');
  }
  await page.reload();
  await open();
  for (const key of ['set.colourBlind', 'set.highContrastReticle'] as const) await expect(sw(key)).toHaveAttribute('aria-checked', 'true');
  // and the game took them up: the patterns are drawn and the reticle is the high-contrast one
  await page.evaluate(() => window.__hts!.screen(null));
  expect(await render(page)).toMatchObject({ patternsNear: TOPPINGS.reduce((n, tp) => n + tp.variants.filter((v) => v.pattern > 0).length, 0) });
  await expect(page.locator('.reticle')).toHaveClass(/contrast/);
});
