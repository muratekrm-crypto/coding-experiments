// Verification layer 7 (screens): fixture moments rendered to images, with
// automated layout checks on the interface around them. The images are written
// to artifacts/screens/ (not committed) for a person (or the agent building the game) to
// open and look at; selected ones are copied into docs/screenshots/.
//
// The fixtures are staged through the test hooks with the display clock frozen:
// the world is set up, the game is ticked with scripted inputs through its own
// path (so effects and sounds fire), and frames are drawn on demand.
//
// This file starts with the M1 moments at 1280 x 800; the full matrix of sizes,
// languages and screens grows into it as the screens are built.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { passProp } from '../../src/content/pass.ts';
import { expect, test } from './fixtures.ts';

// Not under test-results/: Playwright empties that folder at the start of every run.
const OUT = 'artifacts/screens';

interface Fixture {
  name: string;
  locale?: 'en' | 'tr';
  /** Runs in the page after a fresh house donut is loaded and the clock is frozen. */
  stage: string;
  /** Let the interface settle afterwards (the counter's wheels roll for about 0.4 s); the game idles meanwhile. */
  settle?: boolean;
}

const { R_MAJOR, R_TUBE, V_MAX } = geom;
const chute = passProp('chute');

/** Pluck n sprinkles, re-aiming at the nearest one before each. Runs in the page. */
const PLUCK_N = `
  const pluckN = (n) => {
    for (let i = 0; i < n; i++) {
      const t = h.nearestTarget();
      if (!t) break;
      h.look(t.yaw, t.pitch);
      h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: ${BTN_USE} }, 0);
    }
  };
`;

const FIXTURES: Fixture[] = [
  { name: 'clock-in', stage: `h.overlay('start'); h.draw();` },
  { name: 'spawn', stage: `h.overlay('none'); h.draw();` },
  {
    name: 'pluck',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(6);
      const t = h.nearestTarget();
      h.look(t.yaw, t.pitch);
      // the pluck fires on the first tick; draw 70 ms later, mid-flight
      h.play(1, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: ${BTN_USE} }, 0.07);`,
  },
  {
    name: 'pouch-full',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.draw();`,
    settle: true,
  },
  {
    name: 'pouring',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.teleport(${(chute.x + 1.05) / R_MAJOR}, ${(chute.y + 0.75) / R_TUBE});
      // face the funnel's mouth, a little below eye height
      h.look(${Math.atan2(-0.75, -1.05)}, -0.22);
      // pour in short steps with a frame after each, so the stream is in the air
      for (let i = 0; i < 16; i++) h.play(3, { buttons: ${BTN_POUR} }, 0.05);`,
  },
  {
    name: 'horizon',
    stage: `h.overlay('none');
      h.teleport(0.25, 0.02);
      h.look(0.0, -0.06);
      h.draw();`,
  },
  {
    name: 'edge',
    stage: `h.overlay('none');
      const v0 = ${V_MAX} - 4.5 / ${R_TUBE};
      const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(${V_MAX});
      const count = Math.round((2 * Math.PI * ring) / 45);
      h.teleport((0.5 / count) * 2 * Math.PI + 1.2 / ring, v0);
      h.look(Math.PI / 2 + 0.15, -0.12);
      h.draw();`,
  },
  {
    name: 'shift-tr',
    locale: 'tr',
    stage: `${PLUCK_N}
      h.overlay('none');
      pluckN(20);
      h.teleport(${(chute.x + 1.0) / R_MAJOR}, ${(chute.y + 0.7) / R_TUBE});
      h.play(200, { buttons: ${BTN_POUR} }, 0);
      pluckN(4);
      h.look(-2.4, -0.25);
      h.draw();`,
    settle: true,
  },
];

/** Layout problems in the interface: text that overflows its box, or anything visible off-screen. */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const root = document.getElementById('ui');
    if (!root) return ['no #ui root'];
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      if (el.closest('.hidden, [aria-hidden="true"], .sr-only')) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
      if (!hasText) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const label = `${el.className || el.tagName} "${(el.textContent ?? '').trim().slice(0, 30)}"`;
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.push(`off-screen: ${label}`);
      if (cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
        out.push(`overflows its box (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}): ${label}`);
      }
      const size = parseFloat(cs.fontSize);
      if (size < 12) out.push(`text smaller than 12 px (${size}): ${label}`);
    }
    return out;
  });
}

for (const f of FIXTURES) {
  test(`screen: ${f.name} at 1280 x 800${f.locale === 'tr' ? ', Turkish' : ''}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.goto('./?test=1&fresh&preset=high');
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.evaluate(
      ({ stage, locale }) => {
        const h = window.__hts!;
        h.freeze(true);
        h.locale(locale);
        h.draw();
        new Function('h', stage)(h);
      },
      { stage: f.stage, locale: f.locale ?? 'en' },
    );
    // let the DOM settle (fonts, transitions)
    await page.waitForTimeout(400);
    await page.evaluate((settle) => {
      const h = window.__hts!;
      if (settle) h.advance(0.75, 4);
      else h.draw();
    }, !!f.settle);
    await page.screenshot({ path: `${OUT}/${f.name}-1280x800${f.locale ? '-' + f.locale : ''}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
