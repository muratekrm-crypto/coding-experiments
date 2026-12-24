// Order tickets in the browser (docs/SPEC.md, "Order tickets"; M4). The shift
// opens with the tutorial's first ticket on the rail: a pale green guest check,
// typewritten, torn at the bottom, printed with the printer's chatter, and a
// one-line prompt that goes once the action has been done once; filled, it is
// spiked with the bell and the next prints in six steps over 250 ms. T opens
// the tickets screen from anywhere and T or Escape closes it; Interact at the
// rail opens it too; a click on Swap puts the next ticket in the deck in its
// place, and the button counts down its minute; the compass points at a colour
// ticket's zone. The hooks stage the shift and the plucks; the keys and clicks
// on the screen are real.

import type { Page } from '@playwright/test';
import { SPAWN, passProp } from '../../src/content/pass.ts';
import { fmtDuration, fmtInt, t, zoneNameKey, type StrKey } from '../../src/i18n/index.ts';
import { BTN_USE } from '../../src/sim/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the rail on the page and the state.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  screen: string | null;
  rail: string[];
  filled: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);

/** A tenth of a second of play at a time (the clock is frozen), then the open screen. */
const tick = (page: Page, secs = 0.1): Promise<string | null> =>
  page.evaluate((s) => {
    window.__hts!.advance(s, 10);
    return window.__hts!.openScreen();
  }, secs);

/** The words of a prompt before the key it names. */
const promptStart = (key: StrKey): string => t(key, { key: '\u0000' }).split('\u0000')[0].trim();

/** Back at work: the world has the input (clicking the break card if a screen gave the pointer back). */
async function backToPlay(page: Page): Promise<void> {
  if ((await state(page)).context !== 'play') await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

/**
 * Pluck with the tweezers, aiming at the nearest sprinkle each time, `n` times
 * or, with `until`, until that ticket has left the rail. Runs in the page.
 */
const pluck = (page: Page, n: number, until = ''): Promise<void> =>
  page.evaluate(
    ([count, use, id]) => {
      const h = window.__hts!;
      for (let i = 0; i < count; i++) {
        if (id && !(h.state().rail as string[]).includes(id)) return;
        const tg = h.nearestTarget();
        if (!tg) throw new Error('nothing to pluck within reach');
        h.look(tg.yaw, tg.pitch);
        h.play(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: use }, 0);
      }
      if (id && (h.state().rail as string[]).includes(id)) throw new Error(id + ' is still on the rail');
    },
    [n, BTN_USE, until] as const,
  );

/** Stand `off` metres from a prop of the Pass, on the way to it from where a shift starts, and look at it or at another. */
const standAt = (page: Page, id: 'chute' | 'locker', off: number, at: 'chute' | 'locker' | 'shelf'): Promise<void> => {
  const p = passProp(id);
  const way = Math.hypot(SPAWN.x - p.x, SPAWN.y - p.y);
  const x = p.x + ((SPAWN.x - p.x) / way) * off;
  const y = p.y + ((SPAWN.y - p.y) / way) * off;
  const q = passProp(at);
  return page.evaluate(
    ([u, v, yaw]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.look(yaw, -0.35);
      h.advance(0.2, 10);
    },
    [x / R_MAJOR, y / R_TUBE, Math.atan2(q.y - y, q.x - x)] as const,
  );
};

test("the tutorial's lines lead at the Pass, where some prop is in reach nearly everywhere: they go before what Interact would open there, but not before a prop that is looked at", async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await backToPlay(page);
  await tick(page, 0.3);
  const prompt = page.locator('.hud-prompt');
  const onRail = (id: string): Promise<void> =>
    page.evaluate((want) => {
      const h = window.__hts!;
      for (let i = 0; i < 20 && !(h.state().rail as string[]).includes(want); i++) h.advance(0.1, 10);
      if (!(h.state().rail as string[]).includes(want)) throw new Error('no ' + want + ' on the rail');
    }, id);

  // clocked in, facing the chute: the first ticket's line, though the shelf beside it is what Interact would open; the
  // shelf says so to who looks at it, and to anyone there once a sprinkle has been plucked and the line has gone
  const shelf = t('hud.openLostFound', { key: 'E' });
  await standAt(page, 'chute', 1.2, 'chute');
  await expect(prompt).toContainText(promptStart('ticket.tut.pluck.prompt'));
  await standAt(page, 'chute', 1.2, 'shelf');
  await expect(prompt).toHaveText(shelf);
  await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE] as const);
  await pluck(page, 1);
  await standAt(page, 'chute', 1.2, 'chute');
  await expect(prompt).toHaveText(shelf);
  await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE] as const);
  await pluck(page, 30, 'tut.pluck');
  await onRail('tut.pour');
  // (the one plucked first went down the chute just now, before this ticket asked for ten)
  await pluck(page, 3);
  // the second ticket's tip is worth less than a cent: "no tip", and not "$0.00"
  const tip = await page.evaluate(() => (window.__hts!.state().railTips as number[])[0]);
  expect(tip).toBeGreaterThan(0);
  expect(tip).toBeLessThan(1000);
  await expect(page.locator('.hud-rail .check:not(.leaving) .check-tip')).toHaveText(t('ticket.noTip'));

  // the ten sold at the chute, and still there, facing it: the Lost & Found's shelf is what Interact would open, and
  // the third ticket's line is what the prompt says, naming the Supply Locker's key; at the locker, its own prompt
  await standAt(page, 'chute', 1.2, 'chute');
  await page.evaluate(() => {
    const h = window.__hts!;
    for (let i = 0; i < 40 && Number(h.state().pouchN) > 0; i++) h.advance(0.2, 10);
  });
  await onRail('tut.buy');
  await tick(page, 0.5);
  const buy = t('ticket.tut.buy.prompt', { key: 'Tab' });
  await expect(prompt).toHaveText(buy);
  await standAt(page, 'chute', 1.2, 'shelf');
  await expect(prompt).toHaveText(shelf);
  await standAt(page, 'locker', 1, 'locker');
  await expect(prompt).toHaveText(t('hud.openCatalog', { key: 'E' }));

  // something bought: the tile's line, in the same way
  await page.evaluate(() => {
    const h = window.__hts!;
    h.grant(1_000_000);
    h.command({ t: 'buy', item: 'tweezers.snap' });
  });
  await onRail('tut.tile');
  await tick(page, 0.5);
  const tile = t('ticket.tut.tile.prompt');
  await standAt(page, 'chute', 1.2, 'chute');
  await expect(prompt).toHaveText(tile);
  await standAt(page, 'chute', 1.2, 'shelf');
  await expect(prompt).toHaveText(shelf);
  // in the middle of the Pass, out of every prop's reach, it goes before the reminder of the Supply Locker's key
  await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE] as const);
  await tick(page, 0.3);
  await expect(prompt).toHaveText(tile);
});

test('order tickets: the tutorial on the rail, spiked and printed; the screen by T, Escape and Interact; a swap and its minute; the compass', async ({ page }) => {
  // it plays the tutorial frame by frame: 3.8 minutes alone in software rendering (2026-12-21), too close to the
  // default 4 to finish beside another worker (D381); 4.9 minutes of its 8 in the M6 exit's first verify, beside a
  // second worker (2026-12-22): about twice that (D438)
  test.setTimeout(600_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await backToPlay(page);
  await tick(page, 0.3);

  // --- the tutorial --------------------------------------------------------------------------
  // the shift opens with its first ticket on the rail, printed with the printer's chatter
  expect((await state(page)).rail).toEqual(['tut.pluck']);
  expect((await sounds(page)).printer).toBe(1);
  const live = page.locator('.hud-rail .check:not(.leaving)');
  await expect(live).toHaveCount(1);
  await expect(live.locator('.check-table')).toHaveText(t('ticket.mgmt'));
  await expect(live.locator('.check-order')).toHaveText(t('ticket.tut.pluck.order', { n: fmtInt(10) }));
  await expect(live.locator('.check-tip')).toHaveText(t('ticket.noTip'));
  await expect(live.locator('.check-count')).toHaveText('0 / 10');
  // a pale green guest check with red rules, typewritten, its bottom edge torn
  const look = await live.evaluate((e) => {
    const cs = getComputedStyle(e);
    const head = getComputedStyle(e.querySelector('.check-head')!);
    return { bg: cs.backgroundColor, font: cs.fontFamily, mask: cs.maskImage, rule: head.borderBottomColor, ruleStyle: head.borderBottomStyle };
  });
  const [r, g, b] = (look.bg.match(/\d+/g) ?? []).map(Number);
  expect(g > r && g > b && r > 180, `a pale green check, not ${look.bg}`).toBe(true);
  const [rr, rg, rb] = (look.rule.match(/\d+/g) ?? []).map(Number);
  expect(rr > 150 && rg < 90 && rb < 90, `red rules, not ${look.rule}`).toBe(true);
  expect(look.ruleStyle).toBe('double');
  expect(look.font).toContain('IBM Plex Mono');
  expect(look.mask).toContain('conic-gradient');
  // its one-line prompt names the button, and goes once the first sprinkle is plucked; the ticket stays
  await expect(page.locator('.hud-prompt')).toContainText(promptStart('ticket.tut.pluck.prompt'));
  await pluck(page, 1);
  await tick(page);
  expect((await state(page)).rail).toEqual(['tut.pluck']);
  await expect(page.locator('.hud-prompt')).not.toContainText(promptStart('ticket.tut.pluck.prompt'));
  // filled: stamped and spiked, with the bell. The deck deals at each whole second, which can fall
  // inside the last pluck's ticks, so the next check may already be printing when the pluck returns:
  // an observer notes each check as it starts to print, styles and all, whenever that is.
  await page.evaluate(() => {
    const w = window as unknown as { __prints: { name: string; duration: string; timing: string; order: string }[] };
    w.__prints = [];
    const seen = new WeakSet<Element>();
    new MutationObserver(() => {
      for (const c of document.querySelectorAll('.hud-rail .check.print')) {
        if (seen.has(c)) continue;
        seen.add(c);
        const cs = getComputedStyle(c);
        w.__prints.push({ name: cs.animationName, duration: cs.animationDuration, timing: cs.animationTimingFunction, order: c.querySelector('.check-order')!.textContent ?? '' });
      }
    }).observe(document.querySelector('.hud-rail')!, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await pluck(page, 30, 'tut.pluck');
  expect([[], ['tut.pour']]).toContainEqual((await state(page)).rail);
  await expect(page.locator('.hud-rail .check.leaving.spiked')).toHaveCount(1);
  expect((await sounds(page)).bell).toBe(1);
  // the next prints at the next second's check: in from the top, six steps over 250 ms, with the printer
  await page.evaluate(() => {
    const h = window.__hts!;
    for (let i = 0; i < 15 && !(h.state().rail as string[]).includes('tut.pour'); i++) h.advance(0.1, 10);
  });
  const prints = await page.evaluate(() => (window as unknown as { __prints: { name: string; duration: string; timing: string; order: string }[] }).__prints);
  expect(prints).toHaveLength(1);
  const printed = prints[0];
  expect(printed.name).toBe('check-print');
  expect(printed.duration).toBe('0.25s');
  expect(printed.timing).toMatch(/^steps\(6(, end)?\)$/);
  expect(printed.order).toBe(t('ticket.tut.pour.order', { n: fmtInt(10) }));
  expect((await sounds(page)).printer).toBe(2);
  expect((await state(page)).rail).toEqual(['tut.pour']);
  // pouring on arrival is on by default, and the prompt says so; with it off, it names the button
  await expect(page.locator('.hud-prompt')).toHaveText(t('ticket.tut.pour.auto'));
  await page.evaluate(() => {
    window.__hts!.settings({ autoPour: false });
    window.__hts!.advance(0.1, 10);
  });
  await expect(page.locator('.hud-prompt')).toContainText(promptStart('ticket.tut.pour.prompt'));

  // --- the screen and a swap -------------------------------------------------------------------
  // staging: the reference shift to its first ticket after the tutorial
  await page.evaluate(() => {
    const h = window.__hts!;
    h.fixture('5min', undefined, { ticket: true });
    h.advance(0.3, 10);
  });
  expect((await state(page)).rail).toEqual(['hand50']);
  await backToPlay(page);

  // T opens the screen; the rail on the HUD is hidden under it
  await page.keyboard.press('KeyT');
  expect(await tick(page)).toBe('tickets');
  await expect(page.locator('.hud-rail')).toBeHidden();
  const card = page.locator('.ticket-card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.card-order')).toHaveText(t('ticket.hand50.order', { n: fmtInt(50) }));
  await expect(card.locator('.card-note')).toHaveText(t('ticket.hand50.note'));
  const swap = card.locator('.card-swap');
  await expect(swap).toBeEnabled();
  // no other ticket is ready to print yet: the button says that the new one comes later (D549)
  await expect(swap).toHaveText(t('tickets.swapLater'));
  // the crew a little further: the next ticket in the deck can be dealt, and a swap has something to give
  await page.evaluate(() => {
    window.__hts!.crewRemove(5_000);
    window.__hts!.advance(0.5, 10);
  });
  await expect(swap).toHaveText(t('tickets.swap'));

  // a click swaps: the next ticket prints in its place, and the button waits a minute
  await swap.click();
  await tick(page, 0.3);
  expect((await state(page)).rail).toEqual(['red200']);
  await expect(card.locator('.card-order')).toHaveText(t('ticket.red200.order', { n: fmtInt(200) }));
  await expect(card.locator('.card-where')).toHaveText(t(zoneNameKey(1)));
  await expect(card.locator('.card-swap')).toBeDisabled();
  await expect(card.locator('.card-swap')).toHaveText(t('tickets.swapIn', { t: fmtDuration(60) }));
  // the world runs under the screen: half a minute later it reads half a minute
  await tick(page, 30);
  await expect(card.locator('.card-swap')).toHaveText(t('tickets.swapIn', { t: fmtDuration(30) }));

  // T closes it, straight back to play, the rail on the HUD again
  await page.keyboard.press('KeyT');
  expect(await tick(page)).toBeNull();
  await expect(page.locator('.hud-rail .check:not(.leaving) .check-order')).toHaveText(t('ticket.red200.order', { n: fmtInt(200) }));
  await backToPlay(page);

  // the compass points at the nearest unfinished tile of the red ticket's zone, turning to find it.
  // Forty metres out along the donut, in a later zone: inside the zone the nearest unfinished tile
  // is underfoot, and a mark within 2 m is hidden, like every other mark on the strip.
  const mark = await page.evaluate(
    ([u, v]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      for (let i = 0; i < 16; i++) {
        h.look((i / 16) * 2 * Math.PI - Math.PI, -0.2);
        h.advance(0.6, 10);
        const m = document.querySelector('.compass-mark.ticket:not(.hidden)');
        if (m) return m.textContent;
      }
      return null;
    },
    [(SPAWN.x + 40) / R_MAJOR, SPAWN.y / R_TUBE] as const,
  );
  const N = '\u0001';
  const escape = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  expect(mark).toMatch(new RegExp('^' + escape(t('hud.compass.ticket', { d: t('unit.m', { v: N }) })).replace(N, '\\d+') + '$'));

  // T and Escape
  await page.keyboard.press('KeyT');
  expect(await tick(page)).toBe('tickets');
  await page.keyboard.press('Escape');
  expect(await tick(page)).toBeNull();
  await backToPlay(page);

  // at the rail, Interact offers the tickets (not the locker beside it) and opens them
  const rail = passProp('rail');
  await page.evaluate(
    ([u, v]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.look(-Math.PI / 2, -0.1);
      h.advance(0.3, 10);
    },
    [rail.x / R_MAJOR, (rail.y + 1.1) / R_TUBE] as const,
  );
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.openTickets', { key: '' }).trim());
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('tickets');
  await page.keyboard.press('Escape');
  expect(await tick(page)).toBeNull();
});
