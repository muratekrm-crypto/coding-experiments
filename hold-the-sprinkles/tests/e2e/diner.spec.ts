// The interface made of diner things, in the page (docs/SPEC.md, "Interface": "The interface is made of things found in
// a diner, and this is what gives the game its own face"; job M6-20). What the source alone shows is
// tests/content/dinerlook.test.ts; here the page is walked, the title and its settings, the break card, the time cards
// and a dialog, the heads-up display and every screen over the game, and at each:
// - every button is an enamel key tag ("rounded rectangle, 10 px radius, 3 px chocolate outline, hard 4 px offset
//   shadow; they shift 1 px on hover and press 3 px into their shadow"): its corners, outline and shadow read from
//   the computed style, then the real mouse put over it (1 px toward its shadow) and held down on it (3 px), the click
//   it would make kept from the game (UI-008);
// - every transition the page computes lasts 120 to 180 ms and eases out, and every animation running is one the
//   motion table names, in its time, with nothing looping forever but the new tab's blink (UI-013);
// - none of the generic looks: no blur, no pill shapes, no purple gradient, no dark-blue panel, no face but the three
//   bundled ones, no "01 / 02 / 03" labels (UI-009).
// Then the focus of the keyboard and the pad, the mechanical counter (UI-004), the sales slip a pour prints, followed
// through a real pour in English and Turkish, and the three receipts' faces (UI-005).
//
// HTS_DINER_SHOTS=1 also writes the pictures of docs/screenshots/m6/diner/interface/ to artifacts/diner/.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { passProp } from '../../src/content/pass.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { SLIP_STAY } from '../../src/ui/slipdata.ts';
import { MOTION, OUT, UI_MS } from '../content/motiontable.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { AT_THE_PASS, SCREENS, openAway, openScreen, openTitle, settle, staged } from './layoutkit.ts';
import { PAD, padPress, plugInPad } from './pad.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the renderer's own counts, and its pictures are looked at by eye.
test.use({ paint: 'looked at' });

const SHOTS_DIR = 'artifacts/diner';
const SHOTS = !!process.env.HTS_DINER_SHOTS;
const CHOC = 'rgb(59, 34, 24)';
const RECEIPT = 'rgb(250, 250, 247)';
const { R_MAJOR, R_TUBE } = geom;
const chute = passProp('chute');

async function shot(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: `${SHOTS_DIR}/${name}.png`, ...(clip ? { clip } : {}) });
}

/** A box around a selector's element, with a margin (CSS px), for a close-up. */
async function around(page: Page, selector: string, margin = 16): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  const vw = page.viewportSize()!;
  const x = Math.max(0, b.x - margin);
  const y = Math.max(0, b.y - margin);
  return { x, y, width: Math.min(vw.width - x, b.width + 2 * margin), height: Math.min(vw.height - y, b.height + 2 * margin) };
}

// --- in the page ------------------------------------------------------------------------------------------------

interface TagScan {
  rest: number;
  held: number;
  flat: number;
  problems: string[];
}
interface MotionScan {
  transitions: number;
  animations: string[];
  problems: string[];
}
interface LooksScan {
  seen: number;
  problems: string[];
}
interface DinerWindow {
  __swallow: boolean;
  __tagScan(root: string): TagScan;
  __motionScan(table: typeof MOTION, out: string, ui: [number, number]): MotionScan;
  __looksScan(): LooksScan;
  __probeKinds(root: string): string[];
  __probeFind(root: string, kind: string): HTMLButtonElement | null;
}

/**
 * Put in every page before it loads: a guard that, while `__swallow` is set, keeps the mouse's presses from the game
 * (the probe holds a button down and lets go without pressing it), and the scans (the gamepad a test can press is
 * tests/e2e/pad.ts's, plugged in beside it).
 */
function install(): void {
  const w = window as unknown as DinerWindow;
  w.__swallow = false;
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu']) {
    window.addEventListener(
      type,
      (e) => {
        if (!w.__swallow) return;
        e.stopImmediatePropagation();
        if (type === 'click' || type === 'contextmenu' || type === 'auxclick') e.preventDefault();
      },
      true,
    );
  }

  const seen = (e: Element): boolean => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const label = (b: Element): string => `${typeof b.className === 'string' && b.className ? b.className : b.tagName.toLowerCase()} "${(b.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`;

  // A button lying flat (it cannot be pressed: disabled, a price not yet afforded, a key that cannot be changed), held
  // in (it stands for a choice that is on), pushed by the pointer over the whole break card, or at rest.
  w.__tagScan = (root) => {
    const out: TagScan = { rest: 0, held: 0, flat: 0, problems: [] };
    const scope = document.querySelector(root);
    if (!scope) return { ...out, problems: [`no ${root}`] };
    for (const b of scope.querySelectorAll<HTMLButtonElement>('button')) {
      if (!seen(b)) continue;
      const cs = getComputedStyle(b);
      const name = label(b);
      const flat = b.disabled || (b.matches('.cat-buy') && b.closest('.cat-row:not(.affordable)') !== null) || b.matches('.bind-slot.fixed');
      const held = !flat && b.matches('.current, [aria-checked="true"], [aria-selected="true"]');
      const over = !flat && !held && b.matches('.overlay .btn') && b.closest('.overlay')!.matches(':hover');
      const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
      if (corners.some((c) => c !== '10px')) out.problems.push(`${name}: corners ${corners.join(' ')}`);
      const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth];
      if (widths.some((x) => x !== '3px')) out.problems.push(`${name}: outline ${widths.join(' ')}`);
      const colours = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
      if (colours.some((c) => c !== 'rgb(59, 34, 24)')) out.problems.push(`${name}: outline colour ${colours.join(' ')}`);
      if (![cs.borderTopStyle, cs.borderLeftStyle].every((s) => ['solid', 'dashed', 'dotted'].includes(s))) out.problems.push(`${name}: outline style ${cs.borderTopStyle}`);
      const push = flat ? 0 : held ? 3 : over ? 1 : 0;
      const shadow = flat ? 'none' : `rgb(59, 34, 24) ${4 - push}px ${4 - push}px 0px 0px`;
      const transform = `matrix(1, 0, 0, 1, ${push}, ${push})`;
      if (cs.boxShadow !== shadow) out.problems.push(`${name}: shadow ${cs.boxShadow}, not ${shadow}`);
      if (cs.transform !== transform && !(push === 0 && cs.transform === 'none')) out.problems.push(`${name}: at ${cs.transform}, not ${transform}`);
      if (flat) out.flat++;
      else if (held) out.held++;
      else out.rest++;
    }
    return out;
  };

  // The buttons a mouse can press: seen, and not lying flat; one of each kind (its classes), found again by its kind.
  const pressable = (b: HTMLButtonElement): boolean => seen(b) && !b.disabled && !(b.matches('.cat-buy') && b.closest('.cat-row:not(.affordable)')) && !b.matches('.bind-slot.fixed');
  w.__probeKinds = (root) => [...new Set([...document.querySelectorAll<HTMLButtonElement>(`${root} button`)].filter(pressable).map((b) => b.className))];
  w.__probeFind = (root, kind) => [...document.querySelectorAll<HTMLButtonElement>(`${root} button`)].find((b) => b.className === kind && pressable(b)) ?? null;

  // Every computed transition (each element's, every property's), and every animation running now.
  w.__motionScan = (table, ease, ui) => {
    const out: MotionScan = { transitions: 0, animations: [], problems: [] };
    const splitTop = (v: string): string[] => {
      const parts: string[] = [];
      let depth = 0;
      let cur = '';
      for (const c of v) {
        if (c === '(') depth++;
        if (c === ')') depth--;
        if (c === ',' && depth === 0) {
          parts.push(cur.trim());
          cur = '';
        } else cur += c;
      }
      parts.push(cur.trim());
      return parts;
    };
    const ms = (t: string): number => parseFloat(t) * (t.endsWith('ms') ? 1 : 1000);
    for (const e of document.querySelectorAll('*')) {
      const cs = getComputedStyle(e);
      const durs = splitTop(cs.transitionDuration);
      const eases = splitTop(cs.transitionTimingFunction);
      const props = splitTop(cs.transitionProperty);
      durs.forEach((d, i) => {
        const t = ms(d);
        if (t === 0) return;
        out.transitions++;
        const how = eases[i % eases.length];
        if (t < ui[0] || t > ui[1] || (how !== 'ease-out' && how !== ease)) out.problems.push(`${label(e)}: ${props[i % props.length]} ${t} ms ${how}`);
      });
    }
    for (const a of document.getAnimations()) {
      const timing = a.effect?.getTiming();
      const dur = typeof timing?.duration === 'number' ? timing.duration : NaN;
      const target = (a.effect as KeyframeEffect | null)?.target;
      const who = target ? label(target) : '?';
      if (a instanceof CSSTransition) {
        // its own time is the computed one, read above; one turned back halfway runs shorter (CSS Transitions, "reversing")
        if (dur > ui[1]) out.problems.push(`${who}: a ${a.transitionProperty} transition of ${dur} ms`);
        continue;
      }
      if (!(a instanceof CSSAnimation)) {
        out.problems.push(`${who}: an animation made by script`);
        continue;
      }
      const name = a.animationName;
      out.animations.push(name);
      const m = table[name];
      if (!m) {
        out.problems.push(`${who}: ${name} is not in the motion table`);
        continue;
      }
      const runs = timing?.iterations ?? 1;
      if (runs !== (m.runs ?? 1)) out.problems.push(`${who}: ${name} runs ${runs} times`);
      const long = name === 'banner-drop' && dur === 7000;
      if (m.timings.length > 0 && !long && !m.timings.some((x) => x.ms === dur)) out.problems.push(`${who}: ${name} for ${dur} ms`);
    }
    return out;
  };

  // The generic looks: blur, pills, purple gradients, dark-blue panels, a face that is not bundled, numbered labels.
  w.__looksScan = () => {
    const out: LooksScan = { seen: 0, problems: [] };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const FACES = new Set(['Barlow Condensed', 'Atkinson Hyperlegible Next', 'IBM Plex Mono']);
    const rgbs = (v: string): number[][] => [...v.matchAll(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]);
    const hsl = ([r, g, b]: number[]): number[] => {
      const [R, G, B] = [r / 255, g / 255, b / 255];
      const max = Math.max(R, G, B);
      const min = Math.min(R, G, B);
      const l = (max + min) / 2;
      const d = max - min;
      if (d === 0) return [0, 0, l];
      const s = d / (1 - Math.abs(2 * l - 1));
      const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
      return [h * 60, s, l];
    };
    const purple = (c: number[]): boolean => {
      const [h, s, l] = hsl(c);
      return c[3] > 0.2 && h >= 255 && h <= 310 && s > 0.25 && l > 0.1 && l < 0.9;
    };
    const darkBlue = (c: number[]): boolean => {
      const [h, s, l] = hsl(c);
      return c[3] > 0.5 && h >= 200 && h <= 250 && s > 0.2 && l < 0.35;
    };
    for (const e of document.querySelectorAll<HTMLElement>('body *')) {
      if (e instanceof SVGElement || e.closest('svg') || !seen(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
      out.seen++;
      const cs = getComputedStyle(e);
      const name = label(e);
      if (cs.backdropFilter !== 'none' || /blur\(/.test(cs.filter)) out.problems.push(`${name}: blurred (${cs.backdropFilter} ${cs.filter})`);
      const short = Math.min(r.width, r.height);
      const long = Math.max(r.width, r.height);
      const rad = cs.borderTopLeftRadius;
      const radPx = rad.endsWith('%') ? (parseFloat(rad) / 100) * short : parseFloat(rad);
      if (short >= 8 && long / short > 1.4 && radPx >= short / 2 - 0.5) out.problems.push(`${name}: a pill (${Math.round(r.width)} x ${Math.round(r.height)}, corners ${rad})`);
      if (/gradient\(/.test(cs.backgroundImage) && rgbs(cs.backgroundImage).some(purple)) out.problems.push(`${name}: a purple gradient`);
      if (r.width * r.height > 0.01 * vw * vh && rgbs(cs.backgroundColor).some(darkBlue)) out.problems.push(`${name}: a dark-blue panel`);
      const own = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
      if (own.length === 0) continue;
      const face = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      if (!FACES.has(face)) out.problems.push(`${name}: in ${face}`);
      const text = own.map((n) => n.textContent ?? '').join('').trim();
      if (!e.closest('.hud-counter') && /^0\d(?:$|[\s./·)-])/.test(text) && !/^\d{1,2}:\d{2}/.test(text)) out.problems.push(`${name}: a numbered label "${text}"`);
    }
    return out;
  };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(install);
  await page.addInitScript(plugInPad);
});

/** Every result, by where it was found. */
interface Walk {
  tags: { where: string; rest: number; held: number; flat: number; probed: number }[];
  motion: { where: string; transitions: number; animations: string[] }[];
  looks: { where: string; seen: number }[];
  problems: string[];
}

const newWalk = (): Walk => ({ tags: [], motion: [], looks: [], problems: [] });

/**
 * Read where the button under the mouse stands and its shadow, its transitions run to their end (null: none is). The
 * one under the mouse, not the one first pressed: a tab pressed may turn its page, and the index is drawn again.
 */
function readProbe(page: Page, x: number, y: number): Promise<{ t: string; s: string; name: string } | null> {
  return page.evaluate(
    ({ x, y }) => {
      const b = document.elementFromPoint(x, y)?.closest('button');
      if (!b) return null;
      for (const a of b.getAnimations()) if (a instanceof CSSTransition) a.finish();
      const cs = getComputedStyle(b);
      return { t: cs.transform, s: cs.boxShadow, name: b.className };
    },
    { x, y },
  );
}

/**
 * The real mouse over a button of each kind under `root` that can be pressed (each set of classes: a tab shown and a
 * tab not shown are two kinds), then held down on it and let go there: 1 px toward its shadow under the pointer, 3 px
 * into it held down (a button held in stays there). The game hears none of it. Every button's shape is read by the
 * scan; one rule gives every button its motion, and no button's class may set its own (tests/content/dinerlook.test.ts).
 */
async function probe(page: Page, root: string): Promise<{ probed: number; problems: string[] }> {
  const problems: string[] = [];
  await page.mouse.move(1, 1);
  const kinds = await page.evaluate((root) => {
    const w = window as unknown as DinerWindow;
    w.__swallow = true;
    return w.__probeKinds(root);
  }, root);
  let probed = 0;
  try {
    for (const kind of kinds) {
      const at = await page.evaluate(
        ({ root, kind }) => {
          const b = (window as unknown as DinerWindow).__probeFind(root, kind);
          if (!b) return null;
          b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = b.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          const hit = document.elementFromPoint(x, y);
          return { x, y, hit: hit !== null && b.contains(hit), held: b.matches('.current, [aria-checked="true"], [aria-selected="true"]'), name: `${b.className} "${(b.textContent ?? '').trim().slice(0, 28)}"` };
        },
        { root, kind },
      );
      if (!at) {
        problems.push(`${kind}: gone before the mouse came`);
        continue;
      }
      if (!at.hit) {
        problems.push(`${at.name}: the mouse cannot reach it`);
        continue;
      }
      await page.mouse.move(at.x, at.y);
      const over = await readProbe(page, at.x, at.y);
      await page.mouse.down();
      const down = await readProbe(page, at.x, at.y);
      await page.mouse.up();
      if (!over || !down) {
        problems.push(`${at.name}: gone under the pointer`);
        continue;
      }
      const hover = at.held ? 3 : 1;
      const want = (p: number): { t: string; s: string } => ({ t: `matrix(1, 0, 0, 1, ${p}, ${p})`, s: `${CHOC} ${4 - p}px ${4 - p}px 0px 0px` });
      if (over.t !== want(hover).t || over.s !== want(hover).s) problems.push(`${at.name}: under the pointer ${over.t} ${over.s}`);
      if (down.t !== want(3).t || down.s !== want(3).s) problems.push(`${at.name}: held down ${down.t} ${down.s}`);
      probed++;
    }
  } finally {
    await page.mouse.move(1, 1);
    await page.evaluate(() => {
      (window as unknown as DinerWindow).__swallow = false;
    });
  }
  return { probed, problems };
}

/** At one place in the walk: the buttons under `root` scanned and probed, then the motion and the looks of the page. */
async function look(page: Page, walk: Walk, where: string, root: string, opts: { probe?: boolean } = {}): Promise<void> {
  await page.mouse.move(1, 1);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });
  const tags = await page.evaluate((root) => (window as unknown as DinerWindow).__tagScan(root), root);
  walk.problems.push(...tags.problems.map((p) => `${where}: ${p}`));
  const pr = opts.probe === false ? { probed: 0, problems: [] } : await probe(page, root);
  walk.problems.push(...pr.problems.map((p) => `${where}: ${p}`));
  walk.tags.push({ where, rest: tags.rest, held: tags.held, flat: tags.flat, probed: pr.probed });
  const motion = await page.evaluate(({ t, o, u }) => (window as unknown as DinerWindow).__motionScan(t, o, u), { t: MOTION, o: OUT, u: UI_MS });
  walk.problems.push(...motion.problems.map((p) => `${where}: ${p}`));
  walk.motion.push({ where, transitions: motion.transitions, animations: motion.animations });
  const looks = await page.evaluate(() => (window as unknown as DinerWindow).__looksScan());
  walk.problems.push(...looks.problems.map((p) => `${where}: ${p}`));
  walk.looks.push({ where, seen: looks.seen });
}

function report(walk: Walk): void {
  const t = walk.tags.reduce((a, x) => ({ rest: a.rest + x.rest, held: a.held + x.held, flat: a.flat + x.flat, probed: a.probed + x.probed }), { rest: 0, held: 0, flat: 0, probed: 0 });
  console.log(`buttons: ${t.rest + t.held + t.flat} (${t.rest} at rest, ${t.held} held in, ${t.flat} flat), ${t.probed} kinds hovered and held down with the mouse, in ${walk.tags.length} places`);
  for (const x of walk.tags) console.log(`  ${x.where}: ${x.rest} at rest, ${x.held} held in, ${x.flat} flat; ${x.probed} kinds probed`);
  const names = [...new Set(walk.motion.flatMap((m) => m.animations))].sort();
  console.log(`motion: ${walk.motion.reduce((a, m) => a + m.transitions, 0)} computed transitions read; animations seen running: ${names.join(', ') || 'none'}`);
  console.log(`looks: ${walk.looks.reduce((a, l) => a + l.seen, 0)} elements looked at`);
}

// --- every button, every transition, the looks: the title side ------------------------------------------------------

test('the title, its settings (both tabs), the break card, the time cards and a dialog: every button a key tag, the motion in its times, no generic look (UI-008, UI-013, UI-009)', async ({ page }) => {
  test.setTimeout(300_000);
  const walk = newWalk();
  await openTitle(page);
  await look(page, walk, 'title', '.title-screen');
  await shot(page, 'title');
  await openTitle(page, 100, 0);
  await look(page, walk, 'settings (options), from the title', '.screen.settings');
  await shot(page, 'settings-options');
  await page.locator('.screen.settings .menu-tab').nth(1).click();
  await page.waitForTimeout(300);
  await look(page, walk, 'settings (controls), from the title', '.screen.settings');
  await shot(page, 'settings-controls');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // a shift, saved; a break (the break card); clocked out to the title (its time card); clearing it asks (a dialog)
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    h.advance(0.2, 10);
    if (!(await h.save())) throw new Error('the save failed');
  });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__hts!.advance(0.2, 10));
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  await settle(page);
  await look(page, walk, 'the break card', '.overlay');
  await shot(page, 'break-card');
  await page.click('.overlay-action[data-pause="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  await page.waitForTimeout(300);
  await look(page, walk, 'title with a time card', '.title-screen');
  await shot(page, 'title-timecard');
  await page.click('[data-key="1:clear"]');
  await expect(page.locator('.dialog:not(.hidden)')).toBeVisible();
  await page.waitForTimeout(300);
  await look(page, walk, 'a dialog', '.dialog');
  await shot(page, 'dialog');
  await page.click('.dialog-btn[data-answer="cancel"]');
  await expect(page.locator('.dialog:not(.hidden)')).toBeHidden();

  report(walk);
  expect(walk.problems).toEqual([]);
  // the title's buttons, the settings' (choices, switches, key slots, tabs), the card's, the time card's, the dialog's
  const total = walk.tags.reduce((a, x) => a + x.rest + x.held + x.flat, 0);
  expect(total).toBeGreaterThan(60);
  expect(walk.tags.every((x) => x.rest + x.held + x.flat > 0)).toBe(true);
  expect(walk.tags.reduce((a, x) => a + x.held, 0)).toBeGreaterThan(3);
  expect(walk.tags.reduce((a, x) => a + x.probed, 0)).toBeGreaterThan(15);
});

// --- every button, every transition, the looks: over the game --------------------------------------------------------

test('the heads-up display and every screen over the game: every button a key tag, the motion in its times, no generic look (UI-008, UI-013, UI-009)', async ({ page }) => {
  test.setTimeout(420_000);
  const walk = newWalk();
  await staged(page, AT_THE_PASS, { preset: 'test' });
  // the display with everything that moves on it at once: a plaque's and a find's cards, a milestone's banner, a hint,
  // a sale's slip printing, a purchase's stat; read while they run, and held meanwhile: the slip prints in 250 ms, which
  // the questions below can outlast (what is read is which animations there are and the times they are given, not how far they are)
  await page.evaluate(() => {
    const h = window.__hts!;
    h.owe(25_000_000);
    h.hudShow({ plaque: 0, find: 0, stars: 2, mc: 120_000, milestone: 2, hint: 'A hint.', secs: 5, sale: { n: 120, mc: 150_000, credit: 'half' } });
    const held = document.getAnimations().filter((a) => a instanceof CSSAnimation);
    for (const a of held) a.pause();
    const from = performance.now();
    (window as unknown as { __letGo: () => void }).__letGo = () => {
      for (const a of held) {
        const at = Number(a.currentTime) + performance.now() - from;
        // (played from past its end, one would begin again)
        if (at >= Number(a.effect!.getComputedTiming().endTime)) a.finish();
        else {
          a.currentTime = at;
          a.play();
        }
      }
    };
  });
  await look(page, walk, 'the heads-up display', '.hud', { probe: false });
  await page.evaluate(() => (window as unknown as { __letGo: () => void }).__letGo());
  const hudNames = walk.motion[0].animations;
  for (const n of ['banner-drop', 'plaque-slide', 'find-slide', 'slip-print']) expect(hudNames, n).toContain(n);
  await settle(page);
  await shot(page, 'hud');

  for (const [name, sel] of SCREENS) {
    await openScreen(page, name);
    await look(page, walk, name, sel);
    await shot(page, name);
  }
  await openAway(page);
  await look(page, walk, 'the away receipt', '.screen.away');
  await shot(page, 'away');
  await openScreen(page, 'settings');
  await look(page, walk, 'settings (options)', '.screen.settings');
  await page.locator('.screen.settings .menu-tab').nth(1).click();
  await page.waitForTimeout(300);
  await look(page, walk, 'settings (controls)', '.screen.settings');
  await openScreen(page, 'ending');
  await look(page, walk, 'the ending', '.screen.ending');
  await shot(page, 'ending');
  await openScreen(page, 'credits');
  await look(page, walk, 'the credits', '.screen.credits');
  await shot(page, 'credits');

  report(walk);
  expect(walk.problems).toEqual([]);
  expect(walk.tags.reduce((a, x) => a + x.rest + x.held + x.flat, 0)).toBeGreaterThan(80);
  expect(walk.tags.reduce((a, x) => a + x.probed, 0)).toBeGreaterThan(25);
  // every screen has its close tag at least
  expect(walk.tags.filter((x) => x.where !== 'the heads-up display').every((x) => x.rest + x.held + x.flat > 0)).toBe(true);
});

// --- the focus -------------------------------------------------------------------------------------------------------

/** The focused element and its ring. */
const focusRing = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement;
    const cs = getComputedStyle(a);
    return { tag: a.tagName, cls: a.className, style: cs.outlineStyle, width: cs.outlineWidth, colour: cs.outlineColor, offset: cs.outlineOffset, pad: document.documentElement.classList.contains('pad-nav') };
  });

test('a focus the keyboard or the pad moves is ringed plainly on the tag, after a click too (UI-008)', async ({ page }) => {
  await staged(page, AT_THE_PASS, { preset: 'test' });
  await openScreen(page, 'catalog');
  // a click first (the game does not hear it): from then on the browser rings only a focus a key moved
  const click = async (): Promise<void> => {
    await page.evaluate(() => {
      (window as unknown as DinerWindow).__swallow = true;
    });
    await page.mouse.click(640, 120);
    await page.evaluate(() => {
      (window as unknown as DinerWindow).__swallow = false;
    });
  };
  await click();
  await page.keyboard.press('ArrowDown');
  await page.evaluate(() => window.__hts!.advance(1 / 60, 60));
  const key = await focusRing(page);
  expect(key).toMatchObject({ tag: 'BUTTON', style: 'solid', width: '3px', offset: '5px', pad: false });
  // on the teal head the tabs ring in butter, elsewhere in cherry
  expect(['rgb(215, 38, 61)', 'rgb(255, 210, 90)']).toContain(key.colour);

  await click();
  const rings: Awaited<ReturnType<typeof focusRing>>[] = [];
  for (let i = 0; i < 3; i++) {
    await padPress(page, PAD.DOWN);
    rings.push(await focusRing(page));
  }
  for (const r of rings) expect(r).toMatchObject({ tag: 'BUTTON', style: 'solid', width: '3px', offset: '5px', pad: true });
  for (const r of rings) expect(['rgb(215, 38, 61)', 'rgb(255, 210, 90)']).toContain(r.colour);
  if (SHOTS) await shot(page, 'focus-pad', await around(page, ':focus', 40));
  // the mouse again: the page no longer rings a focus it did not see a key move
  await page.mouse.click(1, 1);
  expect((await focusRing(page)).pad).toBe(false);
  expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('catalog');
});

// --- the counter -----------------------------------------------------------------------------------------------------

test('the counter is a mechanical counter: drums in a chrome plate, darkening top and bottom, the signage face in tabular figures, the language\'s grouping, the number read out (UI-004)', async ({ page }) => {
  for (const lang of ['en', 'tr'] as const) {
    await staged(page, `h.overlay('none'); h.draw();`, { lang, preset: 'test' });
    const c = await page.evaluate(() => {
      const plate = document.querySelector('.hud-counter')!;
      const strip = plate.querySelector('.wheels')!;
      const wheels = [...strip.querySelectorAll('.wheel')];
      const ps = getComputedStyle(plate);
      const ss = getComputedStyle(strip);
      const ws = getComputedStyle(wheels[0]);
      const after = getComputedStyle(wheels[0], '::after');
      const r = plate.getBoundingClientRect();
      const compass = document.querySelector('.hud-compass')!.getBoundingClientRect();
      const lum = (c: string): number => {
        const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(c)!;
        return 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
      };
      const stops = [...ws.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map((m) => lum(m[0]));
      return {
        read: plate.querySelector('.sr-only')!.textContent,
        hidden: strip.getAttribute('aria-hidden') ?? strip.closest('[aria-hidden]')?.getAttribute('aria-hidden') ?? null,
        seps: [...strip.querySelectorAll('.wheel-sep')].map((s) => s.textContent),
        wheels: wheels.length,
        face: ss.fontFamily.split(',')[0].replace(/["']/g, ''),
        nums: ss.fontVariantNumeric,
        plateBorder: [ps.borderTopWidth, ps.borderTopColor, ps.borderTopStyle],
        plateLook: ps.backgroundImage,
        strip: ss.backgroundColor,
        gap: parseFloat(ss.columnGap),
        drumEdge: stops[0],
        drumMiddle: Math.max(...stops),
        drumBottom: stops[stops.length - 1],
        shade: after.backgroundImage,
        pct: document.querySelector('.counter-caption .pct')!.textContent,
        // the plate and its 4 px shadow stand clear of the compass under it
        clear: compass.top - (r.bottom + 4),
        figures: parseFloat(ss.fontSize),
      };
    });
    expect(c.read).toBe(lang === 'en' ? '31,415,926' : '31.415.926');
    expect(c.seps).toEqual(lang === 'en' ? [',', ','] : ['.', '.']);
    expect(c.wheels).toBe(8);
    expect(c.face).toBe('Barlow Condensed');
    expect(c.nums).toContain('tabular-nums');
    expect(c.plateBorder).toEqual(['3px', CHOC, 'solid']);
    expect(c.plateLook).toContain('linear-gradient');
    expect(c.strip).toBe(CHOC);
    expect(c.gap).toBeGreaterThan(0);
    // a cylinder: dark at the top and bottom edges, light in the middle; the figures shaded over it too
    expect(c.drumEdge).toBeLessThan(c.drumMiddle * 0.6);
    expect(c.drumBottom).toBeLessThan(c.drumMiddle * 0.6);
    expect(c.shade).toContain('linear-gradient');
    expect(c.pct).toBe(lang === 'en' ? '0% cleared' : '%0 temizlendi');
    expect(c.clear).toBeGreaterThanOrEqual(0);
    expect(c.figures).toBeCloseTo(44, 0);
    console.log(`counter (${lang}): ${c.read}, ${c.wheels} drums, figures ${c.figures} px, ${c.clear.toFixed(1)} px clear of the compass`);
    if (SHOTS) {
      await shot(page, `counter-${lang}`, await around(page, '.hud-counter', 24));
      if (lang === 'en') await shot(page, 'counter-on-display');
    }
  }
});

// --- the sales slip --------------------------------------------------------------------------------------------------

/** Pluck through the rules where the shift began (about `plucks` sprinkles), walk to the chute and pour it all (`pourTicks` ticks). */
async function pluckAndPour(page: Page, spawn: { u: number; v: number }, plucks: number, pourTicks = 400): Promise<{ n: number; mc: number }> {
  return page.evaluate(
    ({ use, pour, ticks, plucks, at }) => {
      const h = window.__hts!;
      h.teleport(at.u0, at.v0);
      for (let i = 0; i < plucks; i++) {
        const t = h.nearestTarget();
        if (!t) break;
        h.look(t.yaw, t.pitch);
        h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
      }
      const mid = h.state();
      h.teleport(at.u, at.v);
      h.play(ticks, { buttons: pour }, 0);
      const after = h.state();
      // what went down the tube and what it was worth (a tip paid meanwhile is the wages', not the pour's)
      return { n: (mid.pouchN as number) - (after.pouchN as number), mc: (mid.pouchMc as number) - (after.pouchMc as number) };
    },
    { use: BTN_USE, pour: BTN_POUR, ticks: pourTicks, plucks, at: { u: (chute.x + 1.0) / R_MAJOR, v: (chute.y + 0.7) / R_TUBE, u0: spawn.u, v0: spawn.v } },
  );
}

const fill = (s: string, vars: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]));

test('a pour paid prints a thermal sales slip over the pouch: what was poured, the price a sprinkle, the total, the credit\'s share; quick pours merge; it follows a change of language and goes (UI-005)', async ({ page }) => {
  // 2.5 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(300_000);
  await staged(page, `h.overlay('none'); h.draw();`, { preset: 'test' });
  const slip = page.locator('.hud-slip');
  await expect(slip).toBeHidden();
  const spawn = (await page.evaluate(() => window.__hts!.state().player)) as { u: number; v: number };

  // the first pour: its slip, and no money pop
  const a = await pluckAndPour(page, spawn, 12);
  expect(a.n).toBeGreaterThan(0);
  await expect(slip).toBeVisible();
  const money = (mc: number, tr = false): string => {
    const cents = Math.floor(mc / 1000);
    const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, tr ? '.' : ',');
    return `$${whole}${tr ? ',' : '.'}${String(cents % 100).padStart(2, '0')}`;
  };
  await expect(slip.locator('.slip-head')).toHaveText(EN['slip.head']);
  await expect(slip.locator('.slip-qty')).toHaveText(a.n === 1 ? EN['slip.qtyOne'] : fill(EN['slip.qty'], { n: a.n }));
  await expect(slip.locator('.slip-total-value')).toHaveText(money(a.mc));
  await expect(slip.locator('.slip-each')).toHaveText(/^at \$0\.\d{2,4} each$/);
  await expect(slip.locator('.slip-credit')).toBeHidden();
  await expect(page.locator('.money-pop.show')).toHaveCount(0);
  // where: at the right, over the pouch, never near the middle; thermal paper in the monospace face
  const where = await page.evaluate(() => {
    const s = document.querySelector('.hud-slip')!.getBoundingClientRect();
    const p = document.querySelector('.hud-pouch')!.getBoundingClientRect();
    const paper = getComputedStyle(document.querySelector('.slip-paper')!);
    return { gap: p.top - s.bottom, right: Math.abs(s.right - p.right), left: s.left, mid: window.innerWidth / 2, face: paper.fontFamily.split(',')[0].replace(/["']/g, ''), bg: paper.backgroundColor };
  });
  expect(where.gap).toBeGreaterThan(2);
  expect(where.right).toBeLessThan(1);
  expect(where.left).toBeGreaterThan(where.mid + 16 * 4);
  expect(where.face).toBe('IBM Plex Mono');
  expect(where.bg).toBe(RECEIPT);
  expect(await layoutProblems(page)).toEqual([]);
  if (SHOTS) await shot(page, 'slip-en', await around(page, '.hud-slip', 20));

  // a second pour while it is up: added to it
  const b = await pluckAndPour(page, spawn, 8);
  expect(b.n).toBeGreaterThan(0);
  await expect(slip.locator('.slip-qty')).toHaveText(fill(EN['slip.qty'], { n: (a.n + b.n).toLocaleString('en-US') }));
  await expect(slip.locator('.slip-total-value')).toHaveText(money(a.mc + b.mc));
  // it goes SLIP_STAY seconds after the last
  await page.evaluate((s) => window.__hts!.advance(s - 0.5, 10), SLIP_STAY);
  await expect(slip).toBeVisible();
  await page.evaluate(() => window.__hts!.advance(0.7, 10));
  await expect(slip).toBeHidden();

  // on credit: the share is said, and the slip follows a change of language while it shows
  await page.evaluate(() => {
    const h = window.__hts!;
    h.owe(25_000_000);
    h.draw();
  });
  const c = await pluckAndPour(page, spawn, 10);
  expect(c.n).toBeGreaterThan(0);
  await expect(slip.locator('.slip-credit')).toHaveText(EN['slip.credit']);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.locale('tr');
    h.draw();
  });
  await expect(slip.locator('.slip-head')).toHaveText(TR['slip.head']);
  await expect(slip.locator('.slip-qty')).toHaveText(fill(TR['slip.qty'], { n: c.n.toLocaleString('tr-TR') }));
  await expect(slip.locator('.slip-each')).toHaveText(/^tanesi \$0,\d{2,4}$/);
  await expect(slip.locator('.slip-total-label')).toHaveText(TR['slip.total']);
  await expect(slip.locator('.slip-total-value')).toHaveText(money(c.mc, true));
  await expect(slip.locator('.slip-credit')).toHaveText(TR['slip.credit']);
  if (SHOTS) await shot(page, 'slip-tr', await around(page, '.hud-slip', 20));
  if (SHOTS) await shot(page, 'slip-on-display');
  await page.evaluate(() => window.__hts!.locale('en'));

  // with reduced motion it shows and goes at once: no print, no fade
  await page.evaluate((s) => {
    const h = window.__hts!;
    h.advance(s + 0.5, 10);
    h.settings({ reducedMotion: true });
    h.draw();
  }, SLIP_STAY);
  await expect(slip).toBeHidden();
  await pluckAndPour(page, spawn, 6);
  await expect(slip).toBeVisible();
  const still = await page.evaluate(() => {
    const s = document.querySelector('.hud-slip')!;
    return { running: s.getAnimations().length, transition: getComputedStyle(s).transitionDuration };
  });
  expect(still).toEqual({ running: 0, transition: '0s' });
});

test('the three receipts, the sales slip, the away receipt and the ending\'s, are thermal paper in the monospace face (UI-005)', async ({ page }) => {
  await staged(page, AT_THE_PASS, { preset: 'test' });
  const face = (sel: string) =>
    page.evaluate((sel) => {
      const e = document.querySelector(sel)!;
      const cs = getComputedStyle(e);
      return { face: cs.fontFamily.split(',')[0].replace(/["']/g, ''), bg: cs.backgroundColor };
    }, sel);
  await page.evaluate(() => window.__hts!.hudShow({ sale: { n: 40, mc: 50_000 } }));
  await settle(page);
  expect(await face('.hud-slip .slip-paper')).toEqual({ face: 'IBM Plex Mono', bg: RECEIPT });
  await openAway(page);
  expect(await face('.screen.away .receipt')).toEqual({ face: 'IBM Plex Mono', bg: RECEIPT });
  if (SHOTS) await shot(page, 'receipt-away', await around(page, '.screen.away .receipt', 12));
  await openScreen(page, 'ending');
  expect(await face('.screen.ending .receipt')).toEqual({ face: 'IBM Plex Mono', bg: RECEIPT });
  if (SHOTS) await shot(page, 'receipt-ending', await around(page, '.screen.ending .receipt', 12));
});

// --- a button, close up ----------------------------------------------------------------------------------------------

test('a key tag at rest, under the pointer and held down, as the mouse makes it (UI-008)', async ({ page }) => {
  await staged(page, AT_THE_PASS, { preset: 'test' });
  await openScreen(page, 'catalog');
  const close = page.locator('.screen.catalog .menu-close');
  const box = (await close.boundingBox())!;
  const clip = { x: box.x - 24, y: box.y - 20, width: box.width + 48, height: box.height + 40 };
  const read = () => close.evaluate((b) => [getComputedStyle(b).transform, getComputedStyle(b).boxShadow]);
  await page.mouse.move(1, 1);
  await page.waitForTimeout(250);
  expect(await read()).toEqual(['matrix(1, 0, 0, 1, 0, 0)', `${CHOC} 4px 4px 0px 0px`]);
  await shot(page, 'tag-rest', clip);
  await page.evaluate(() => {
    (window as unknown as DinerWindow).__swallow = true;
  });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(250);
  expect(await read()).toEqual(['matrix(1, 0, 0, 1, 1, 1)', `${CHOC} 3px 3px 0px 0px`]);
  await shot(page, 'tag-hover', clip);
  await page.mouse.down();
  await page.waitForTimeout(250);
  expect(await read()).toEqual(['matrix(1, 0, 0, 1, 3, 3)', `${CHOC} 1px 1px 0px 0px`]);
  await shot(page, 'tag-pressed', clip);
  await page.mouse.up();
  await page.mouse.move(1, 1);
  await page.evaluate(() => {
    (window as unknown as DinerWindow).__swallow = false;
  });
  // the transition between, 150 ms easing out
  expect(await close.evaluate((b) => [getComputedStyle(b).transitionDuration, getComputedStyle(b).transitionTimingFunction])).toEqual(['0.15s, 0.15s', `${OUT}, ${OUT}`]);
  expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('catalog');
});
