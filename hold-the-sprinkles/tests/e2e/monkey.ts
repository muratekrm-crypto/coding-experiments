// The interface monkey (docs/SPEC.md, "Verification", layer 6; VER-036), shared by the monkey test in
// the headless shell (monkey.spec.ts: the pointer refused, looking around by dragging) and in full
// Chromium (monkey.lock.spec.ts: the pointer lock real). The monkey clicks and presses at random: keys
// the game binds and keys it does not, tapped or held; clicks on whatever the page offers (buttons,
// cards, rows, sliders, text, the world) and anywhere at all; drags, right clicks and the wheel; a word
// typed; the window resized; and pauses that let the world run. Every so often Escape is pressed twice
// as a real key, wherever the game is: then no menu may be open and, at work, the world must be running
// with nothing on screen but at most the click-to-resume prompt (docs/SPEC.md, "Screens"). Any uncaught
// error, console error or warning stops it at once, with the actions that led there.
//
// The world runs between the actions, on the test's clock: after each one the game plays on for a moment
// (a few frames, the last one drawn), and longer for a pause. In real time every key and click would wait
// behind a frame, which is drawn in software here and costs up to half a second late in a shift; the
// monkey would then manage a few dozen actions a minute.

import type { Page } from '@playwright/test';
import { expect } from './fixtures.ts';

/** A small seeded generator, so that a run can be repeated (HTS_MONKEY_SEED). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Keys pressed at random: every key the game binds (movement, Interact, the tools, the fork, the
 * gust, the lane lock, auto-walk, the catalog, the map, the tickets, the handbook, pause, fullscreen
 * and the performance panel), the keys a form takes (Tab, Space, Enter, the arrows), and keys nothing
 * binds. Not the browser's own (F5, F11, F12) or chords with Ctrl, Alt or Meta.
 */
export const KEYS = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyE', 'Space', 'ShiftLeft', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
  'KeyF', 'KeyG', 'KeyC', 'KeyZ', 'Tab', 'KeyM', 'KeyT', 'KeyH', 'Escape', 'KeyV', 'Backquote',
  'Enter', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown',
  'KeyQ', 'KeyR', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyJ', 'KeyK', 'KeyL', 'KeyX', 'KeyB', 'KeyN',
  'Digit0', 'Digit7', 'Digit8', 'Digit9', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Comma', 'Period', 'Slash',
];

/** Keys that open, move through or close menus, pressed more often than the rest so that menus are met. */
export const MENU_KEYS = ['Tab', 'KeyM', 'KeyT', 'KeyH', 'Escape', 'KeyE', 'Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Sizes the window is set to now and then. */
const SIZES = [
  { width: 1280, height: 800 },
  { width: 1024, height: 640 },
  { width: 1600, height: 900 },
  { width: 800, height: 600 },
  { width: 1366, height: 768 },
];

/**
 * The menu that is open, or null: a dialog, a screen, or the break card. The title is where the game
 * is when no shift is open, not a menu over one: a screen or a dialog over it is.
 */
export function openMenu(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const h = window.__hts!;
    if (document.querySelector('.dialog:not(.hidden)')) return 'a dialog';
    const screen = h.openScreen();
    if (screen) return `the ${screen} screen`;
    if (h.mode() === 'play' && h.state().overlay === 'resume') return 'the break card';
    return null;
  });
}

/** Where the game is: on the title, or at work and how (for the log). */
function where(page: Page): Promise<string> {
  return page.evaluate(() => {
    const h = window.__hts!;
    if (h.mode() === 'title') return 'title';
    const s = h.state();
    return `play ${String(s.overlay)}${s.screen ? ' ' + String(s.screen) : ''}`;
  });
}

/** Points to click on: the middle of anything the page offers that can be pressed, on screen and not inert. */
function targets(page: Page): Promise<{ x: number; y: number; w: number; h: number; what: string }[]> {
  return page.evaluate(() => {
    const sel = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="tab"], [role="slider"], [role="option"], [tabindex]:not([tabindex="-1"]), canvas';
    const out: { x: number; y: number; w: number; h: number; what: string }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      if (el.closest('[inert], .hidden, [hidden]')) continue;
      if ((el as HTMLButtonElement).disabled) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const x0 = Math.max(0, r.left);
      const y0 = Math.max(0, r.top);
      const what = el.dataset.key ?? el.dataset.action ?? el.dataset.answer ?? el.dataset.id ?? (el.textContent ?? '').trim().slice(0, 24);
      out.push({ x: x0, y: y0, w: Math.min(innerWidth, r.right) - x0, h: Math.min(innerHeight, r.bottom) - y0, what: `${el.tagName.toLowerCase()}.${el.className.split(' ')[0] ?? ''} ${what}` });
    }
    return out;
  });
}

export interface Monkey {
  /** What it did, oldest first (the last few go into every failure). */
  readonly log: string[];
  /** Escape checks made, and how many of them ended at work on the click-to-resume prompt. */
  checks: number;
  prompt: number;
  actions: number;
  /** Where each check found the game before the first press, counted. */
  readonly from: Map<string, number>;
}

/** Let the game play on for `secs` of game time in frames of a tenth of a second, drawing one in `drawEvery` and the last. */
function pass(page: Page, secs: number, drawEvery = 10): Promise<void> {
  return page.evaluate(([s, d]) => window.__hts!.advance(s, 10, { drawEvery: d }), [secs, drawEvery] as const);
}

/** What is on screen at work, for the Escape check. */
function atWork(page: Page): Promise<{ mode: string; tick: number; overlay: string; screen: string | null }> {
  return page.evaluate(() => {
    const h = window.__hts!;
    const s = h.state();
    return { mode: h.mode(), tick: s.tick as number, overlay: s.overlay as string, screen: (s.screen as string | null) ?? null };
  });
}

/**
 * Escape, sent as a real key twice, wherever the game is: two presses from anywhere close every menu.
 * Then no menu may be open, and at work the world must be running (its ticks go on over a short pass)
 * with nothing on screen but at most the click-to-resume prompt (in test builds the clock-in card is
 * that prompt before the first click). On the title no shift is open, so there is no world to run.
 * Before the first press the open menu is noted, so that the run can show which ones were met.
 */
export async function escapeCheck(page: Page, m: Monkey): Promise<void> {
  const before = (await openMenu(page)) ?? `no menu (${await where(page)})`;
  m.from.set(before, (m.from.get(before) ?? 0) + 1);
  m.checks++;
  m.log.push(`Escape check from ${before}`);
  const last = (): string => `the monkey's last actions: ${m.log.slice(-16).join(' | ')}`;
  await page.keyboard.press('Escape');
  await pass(page, 0.1);
  await page.keyboard.press('Escape');
  await pass(page, 0.1);
  const after = await openMenu(page);
  expect(after, `two presses of Escape from ${before} left ${after} open; ${last()}`).toBeNull();
  let w = await atWork(page);
  if (w.mode !== 'play') return;
  expect(['none', 'prompt', 'start'], `two presses of Escape from ${before} left the ${w.overlay} card on screen; ${last()}`).toContain(w.overlay);
  expect(w.screen, `two presses of Escape from ${before} left the ${w.screen} screen; ${last()}`).toBeNull();
  if (w.overlay === 'prompt') m.prompt++;
  // the world runs: its ticks go on over a short pass (a moment's hit-pause holds them, so a few tries)
  const t0 = w.tick;
  for (let i = 0; i < 5 && w.mode === 'play' && w.tick <= t0; i++) {
    await pass(page, 0.3);
    w = await atWork(page);
  }
  // clocking out (Save and clock out) stops the world while the shift is saved: then the title is next
  if (w.mode === 'play' && w.tick <= t0) {
    await expect.poll(async () => (await atWork(page)).mode, { message: `the world stood still after two presses of Escape from ${before}; ${last()}`, timeout: 5000 }).toBe('title');
  }
}

/**
 * Let the monkey loose for `ms` of wall time, with the game's clock frozen and run by the monkey between
 * its actions, and on past that time until it has made `minChecks` Escape checks, the last one included:
 * on a loaded machine an action takes seconds, and the checks are what the test is for (D382). `problems`
 * is the console watch, checked after every action.
 */
export async function loose(page: Page, m: Monkey, r: () => number, ms: number, problems: string[], minChecks = 0): Promise<void> {
  await page.evaluate(() => window.__hts!.freeze(true));
  const end = Date.now() + ms;
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  while (Date.now() < end || m.checks + 1 < minChecks) {
    const roll = r() * 100;
    const vp = page.viewportSize() ?? { width: 1280, height: 800 };
    if (roll < 28) {
      const key = r() < 0.4 ? pick(MENU_KEYS) : pick(KEYS);
      if (r() < 0.25) {
        const held = Math.floor(100 + r() * 1400);
        m.log.push(`hold ${key} ${held} ms`);
        await page.keyboard.down(key);
        await pass(page, held / 1000, 5);
        await page.keyboard.up(key);
      } else {
        m.log.push(`press ${key}`);
        await page.keyboard.press(key);
      }
    } else if (roll < 60) {
      const ts = await targets(page);
      if (ts.length > 0) {
        const tg = pick(ts);
        const x = tg.x + (0.2 + 0.6 * r()) * tg.w;
        const y = tg.y + (0.2 + 0.6 * r()) * tg.h;
        const double = r() < 0.08;
        m.log.push(`${double ? 'double-click' : 'click'} ${tg.what}`);
        if (double) await page.mouse.dblclick(x, y);
        else await page.mouse.click(x, y);
      }
    } else if (roll < 72) {
      const x = r() * vp.width;
      const y = r() * vp.height;
      const button = r() < 0.8 ? 'left' : r() < 0.75 ? 'right' : 'middle';
      m.log.push(`${button} click at ${Math.round(x)},${Math.round(y)}`);
      await page.mouse.click(x, y, { button });
    } else if (roll < 80) {
      let x = r() * vp.width;
      let y = r() * vp.height;
      m.log.push(`drag from ${Math.round(x)},${Math.round(y)}`);
      await page.mouse.move(x, y);
      await page.mouse.down({ button: r() < 0.85 ? 'left' : 'right' });
      const steps = 2 + Math.floor(r() * 6);
      for (let i = 0; i < steps; i++) {
        x = Math.min(vp.width - 1, Math.max(0, x + (r() - 0.5) * 300));
        y = Math.min(vp.height - 1, Math.max(0, y + (r() - 0.5) * 200));
        await page.mouse.move(x, y, { steps: 3 });
      }
      await page.mouse.up();
      await page.mouse.up({ button: 'right' });
    } else if (roll < 86) {
      const dy = (r() < 0.5 ? -1 : 1) * Math.floor(100 + r() * 500);
      m.log.push(`wheel ${dy}`);
      await page.mouse.move(r() * vp.width, r() * vp.height);
      await page.mouse.wheel(0, dy);
    } else if (roll < 88) {
      const word = Array.from({ length: 1 + Math.floor(r() * 6) }, () => 'abcdefghijklmnopqrstuvwxyz0123456789 '[Math.floor(r() * 37)]).join('');
      m.log.push(`type "${word}"`);
      await page.keyboard.type(word);
    } else if (roll < 89.5) {
      const size = pick(SIZES);
      m.log.push(`window ${size.width}x${size.height}`);
      try {
        await page.setViewportSize(size);
      } catch (e) {
        // the browser resizes no window that is fullscreen, or still leaving it (the fullscreen key)
        if (!/fullscreen window/.test(String(e))) throw e;
        m.log.push('(the browser kept the fullscreen window as it was)');
      }
    } else if (roll < 92) {
      const secs = Math.round(1 + r() * 5);
      m.log.push(`play on ${secs} s`);
      await pass(page, secs);
    } else {
      await escapeCheck(page, m);
    }
    m.actions++;
    // the game plays on for a moment after each action, and the last frame is drawn
    await pass(page, 0.1 + Math.floor(r() * 4) / 10);
    expect(problems, `uncaught errors, console errors or warnings; the monkey's last actions: ${m.log.slice(-16).join(' | ')}`).toEqual([]);
  }
  await escapeCheck(page, m);
}

export function newMonkey(): Monkey {
  return { log: [], checks: 0, prompt: 0, actions: 0, from: new Map() };
}

/** One line for the test's output: what the monkey did and which menus it met. */
export function report(name: string, m: Monkey): string {
  const met = [...m.from.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
  return `${name}: ${m.actions} actions, ${m.checks} Escape checks (${m.prompt} ended on the click-to-resume prompt); started from: ${met}`;
}
