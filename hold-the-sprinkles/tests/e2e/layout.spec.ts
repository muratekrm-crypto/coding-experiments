// The layout check itself (layoutProblems in fixtures.ts, verification layer 7): text that rests past the
// edge of the window is found, also while an animation runs on it; a card that is on its way in, or at
// either end of its slide (at opacity 0), is not taken for it. The card is the real plaque card, earned
// with the first pluck; its slide is put at each moment through the Web Animations API.

import type { Page } from '@playwright/test';
import { BTN_USE } from '../../src/sim/index.ts';
import { expect, layoutProblems, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): what is measured is the page's boxes.
test.use({ paint: 'looked at' });

/** Put the plaque card's slide at `ms`: held there (rate 0), or running on from there at `rate`. */
const slide = (page: Page, ms: number, rate: number): Promise<void> =>
  page.evaluate(
    ([ms, rate]) => {
      const a = document.querySelector('.plaque-card')!.getAnimations()[0];
      if (!a) throw new Error('the plaque card is not sliding');
      a.pause();
      a.currentTime = ms;
      if (rate > 0) {
        a.playbackRate = rate;
        a.play();
      }
    },
    [ms, rate] as const,
  );

/** The card's lines that can be seen and lie past the window's right edge just now. */
const pastTheEdge = (page: Page): Promise<number> =>
  page.evaluate(() => [...document.querySelectorAll('.plaque-card .plaque-plate > *')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().right > window.innerWidth + 1).length);

test('the layout check finds text resting past the edge, also while an animation runs, and passes over a card on its way in or out', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate((use) => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    const t = h.nearestTarget()!;
    h.look(t.yaw, t.pitch);
    h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
    h.advance(0.1, 10);
  }, BTN_USE);
  await expect(page.locator('.plaque-card')).toHaveClass(/\bshow\b/);
  const card = /^off-screen: plaque-/;

  // in place, a second and a half in: nothing to find
  await slide(page, 1500, 0);
  expect(await layoutProblems(page)).toEqual([]);

  // at the start of its slide and at its end it is past the edge at opacity 0: not seen, so not off-screen
  for (const ms of [0, 4500]) {
    await slide(page, ms, 0);
    expect(await layoutProblems(page), `at ${ms} ms`).toEqual([]);
  }

  // on its way in, slowed to a fifth: seen past the edge at the first look, in place before the check ends
  await slide(page, 60, 0.2);
  expect(await pastTheEdge(page)).toBeGreaterThan(0);
  expect(await layoutProblems(page)).toEqual([]);

  // stopped on its way in: it rests past the edge, and is found
  await slide(page, 60, 0);
  const held = await layoutProblems(page);
  expect(held.length).toBeGreaterThan(0);
  for (const p of held) expect(p).toMatch(card);

  // resting past the edge while its animation runs (in place on the slide, the card itself out of place)
  await slide(page, 1500, 0.1);
  await page.evaluate(() => document.querySelector<HTMLElement>('.plaque-card')!.style.setProperty('right', '-10rem'));
  const out = await layoutProblems(page);
  expect(out.length).toBeGreaterThan(0);
  for (const p of out) expect(p).toMatch(card);
  await page.evaluate(() => document.querySelector<HTMLElement>('.plaque-card')!.style.removeProperty('right'));
});

test('the layout check finds text under 12 px; at a smaller text size, under 12 px times the text size (D349)', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    window.__hts!.overlay('none');
  });
  /** The problems found with a line of text at `size` put in the middle of the window. */
  const withText = async (size: string): Promise<string[]> => {
    await page.evaluate((size) => {
      const e = document.createElement('div');
      e.className = 'probe';
      e.textContent = 'small print';
      e.style.cssText = `position: absolute; left: 40%; top: 40%; font-size: ${size}`;
      document.getElementById('ui')!.append(e);
    }, size);
    const found = await layoutProblems(page);
    await page.evaluate(() => document.querySelector('.probe')!.remove());
    return found.filter((p) => p.includes('"small print"'));
  };
  // at 100%: 12 px passes, 11.5 px is found
  expect(await withText('12px')).toEqual([]);
  expect(await withText('11.5px')).toEqual(['text smaller than 12 px (11.5): probe "small print"']);
  // at 80% the floor is 9.6 px: the smallest text the game sets (0.75 rem, 12 px at 100%) passes, 9 px is found
  await page.evaluate(() => window.__hts!.settings({ textScale: 80 }));
  await page.waitForTimeout(100);
  expect(await withText('0.75rem')).toEqual([]);
  expect(await withText('9px')).toEqual(['text smaller than 9.6 px (9): probe "small print"']);
  // above 100% the floor stays 12 px (text that is larger by the text size is checked by smallText)
  await page.evaluate(() => window.__hts!.settings({ textScale: 150 }));
  await page.waitForTimeout(100);
  expect(await withText('12px')).toEqual([]);
  expect(await withText('11.5px')).toEqual(['text smaller than 12 px (11.5): probe "small print"']);
});

test('the layout check finds two controls that meet, and passes over a control and what is inside it, a label and its field, a disabled or hidden one (VER-038)', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    h.advance(0.1, 10);
  });
  /** The problems about controls found with `html` put in a box at the middle of the window. */
  const withControls = async (html: string): Promise<string[]> => {
    await page.evaluate((html) => {
      const e = document.createElement('div');
      e.className = 'probe';
      e.style.cssText = 'position: absolute; left: 30%; top: 30%; width: 30rem; height: 10rem';
      e.innerHTML = html;
      document.getElementById('ui')!.append(e);
    }, html);
    const found = await layoutProblems(page);
    await page.evaluate(() => document.querySelector('.probe')!.remove());
    return found.filter((p) => p.startsWith('controls meet'));
  };
  const at = (l: number, t: number, w = 8): string => `position: absolute; box-sizing: border-box; margin: 0; padding: 0; left: ${l}rem; top: ${t}rem; width: ${w}rem; height: 2.5rem`;
  // two buttons side by side with a gap, and two that touch by a pixel: nothing
  expect(await withControls(`<button style="${at(0, 0)}">one</button><button style="${at(9, 0)}">two</button>`)).toEqual([]);
  expect(await withControls(`<button style="${at(0, 0)}">one</button><button style="${at(0, 0).replace('left: 0rem', 'left: calc(8rem - 1px)')}">two</button>`)).toEqual([]);
  // one over the other by half its width: found, with both named
  const both = await withControls(`<button class="a" style="${at(0, 0)}">one</button><button class="b" style="${at(4, 1)}">two</button>`);
  expect(both).toHaveLength(1);
  expect(both[0]).toMatch(/^controls meet \(\d+x\d+ px\): a "one" and b "two"$/);
  // a slider over a link, a tab over a field: found
  expect(await withControls(`<input type="range" style="${at(0, 0, 12)}"><a href="#x" style="${at(2, 0)}">link</a>`)).toHaveLength(1);
  expect(await withControls(`<div role="tab" tabindex="0" style="${at(0, 0)}">tab</div><input type="text" style="${at(1, 0.5)}">`)).toHaveLength(1);
  // a control and what is inside it; a label and the field it names; a disabled button; a hidden one; an inert one
  expect(await withControls(`<button style="${at(0, 0, 12)}">outer <span role="button" tabindex="0">inner</span></button>`)).toEqual([]);
  expect(await withControls(`<label for="f" tabindex="0" style="${at(0, 0, 12)}">name</label><input id="f" style="${at(2, 0)}">`)).toEqual([]);
  expect(await withControls(`<button style="${at(0, 0)}">one</button><button disabled style="${at(4, 1)}">two</button>`)).toEqual([]);
  expect(await withControls(`<button style="${at(0, 0)}">one</button><button class="hidden" style="${at(4, 1)}">two</button>`)).toEqual([]);
  expect(await withControls(`<button style="${at(0, 0)}">one</button><div inert><button style="${at(4, 1)}">two</button></div>`)).toEqual([]);
  // scrolled out of a list that clips it, a control does not meet what lies beyond the list's edge
  expect(
    await withControls(`<div style="position: absolute; left: 0; top: 0; width: 10rem; height: 3rem; overflow: auto"><button style="display: block; box-sizing: border-box; margin: 0; width: 8rem; height: 2.5rem">in</button><button style="display: block; box-sizing: border-box; margin: 0; width: 8rem; height: 2.5rem">out</button></div><button style="${at(0, 3.2)}">below</button>`),
  ).toEqual([]);
});
