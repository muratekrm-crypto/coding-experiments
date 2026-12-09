// Verification layer 7 (screens): fixture moments rendered to images, with
// automated layout checks on the interface around them. The images are written
// to artifacts/screens/ (not committed) for a person (or the agent building the game) to
// open and look at; selected ones are copied into docs/screenshots/.
//
// The fixtures are staged through the test hooks with the display clock frozen:
// the world is set up, the game is ticked with scripted inputs through its own
// path (so effects and sounds fire), and frames are drawn on demand.
//
// The M1 moments (the toy) and the M2 moments (the catalog, placing, ants, the
// brush, the scraper, the Time Clock) at 1280 x 800; the full matrix of sizes,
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

/** Buy through the rules, failing the fixture if a purchase is refused. Runs in the page. */
const BUY = `
  const buy = (id, n = 1) => {
    for (let i = 0; i < n; i++) if (!h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
  };
`;

/** A few purchases from the first minutes, then the Supply Locker open on its first page. */
const CATALOG = `${BUY}
  h.grant(3_000_000);
  buy('tweezers.speed', 2); buy('carry.apron', 3); buy('carry.funnel'); buy('brush.unlock'); buy('brush.radius');
  h.overlay('none');
  h.screen('catalog');
  h.advance(1.2, 4);`;

/** Stand 7 m out from the Pass and look down the slope. Runs in the page. */
const OUT_THERE = `
  const s0 = h.state();
  const u0 = s0.player.u + 7 / ${R_MAJOR};
  const v0 = s0.player.v + 1.5 / ${R_TUBE};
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
  // --- M2: the economy ---------------------------------------------------------
  { name: 'catalog', stage: CATALOG },
  { name: 'catalog-tr', locale: 'tr', stage: CATALOG },
  {
    name: 'placing',
    stage: `${BUY}${OUT_THERE}
      h.grant(5_000_000);
      buy('carry.apron', 4); buy('legs.permits');
      h.teleport(u0, v0);
      h.look(0, -0.55);
      h.overlay('none');
      h.startPlacing('inlet');
      h.advance(0.3, 6);
      if (!h.placed().ghost) throw new Error('no placement ghost');`,
  },
  {
    name: 'inlet',
    stage: `${BUY}${OUT_THERE}
      h.grant(5_000_000);
      buy('carry.apron', 4); buy('legs.permits');
      if (!h.command({ t: 'place', kind: 'inlet', u: u0 + 3 / ${R_MAJOR}, v: v0 })) throw new Error('inlet refused');
      h.teleport(u0, v0);
      h.look(0, -0.3);
      h.overlay('none');
      h.advance(0.3, 6);`,
  },
  {
    name: 'ants',
    stage: `${BUY}
      h.grant(50_000_000);
      buy('paper.cert'); buy('crew.ants');
      const s0 = h.state();
      const u0 = s0.player.u + 5 / ${R_MAJOR};
      const v0 = s0.player.v - 3 / ${R_TUBE};
      if (!h.command({ t: 'place', kind: 'colony', u: u0, v: v0 })) throw new Error('colony refused');
      h.stepTicks(600, {});
      h.teleport(u0 - 3 / ${R_MAJOR}, v0 + 0.6 / ${R_TUBE});
      h.look(-0.2, -0.45);
      h.overlay('none');
      // past one refresh of the heads-up rates panel (once a second), which shows once there is a crew
      h.advance(1.2, 5);
      if (h.placed().trails < 1) throw new Error('no ant trail drawn');
      if (document.querySelector('.hud-panel')?.classList.contains('hidden') !== false) throw new Error('no rates panel');`,
  },
  {
    name: 'brush',
    stage: `${BUY}
      h.grant(3_000_000);
      buy('tweezers.speed'); buy('carry.apron'); buy('brush.unlock');
      if (!h.command({ t: 'tool', tool: 1 })) throw new Error('brush refused');
      h.look(0.3, -0.62);
      h.overlay('none');
      for (let i = 0; i < 4; i++) h.play(10, { aimYaw: 0.3, aimPitch: -0.62, buttons: ${BTN_USE} }, 1 / 6);
      h.play(1, { aimYaw: 0.3, aimPitch: -0.62, buttons: ${BTN_USE} }, 0.05);`,
  },
  {
    name: 'scraper',
    stage: `${BUY}
      h.grant(900_000_000);
      buy('paper.cert'); buy('carry.apron', 5); buy('carry.tub', 4); buy('tweezers.speed');
      buy('brush.unlock'); buy('brush.radius', 4); buy('scraper.unlock');
      if (!h.command({ t: 'tool', tool: 2 })) throw new Error('scraper refused');
      const s0 = h.state();
      h.teleport(s0.player.u + 6 / ${R_MAJOR}, s0.player.v + 4 / ${R_TUBE});
      h.overlay('none');
      // one lane along +u (a frame at the start, two on the way, one at the end) ...
      const push = { yaw: 0, aimYaw: 0, aimPitch: -0.5, mf: 1, buttons: ${BTN_USE} };
      h.play(1, push, 0.05);
      for (let i = 0; i < 3; i++) h.play(56, push, 0.2);
      h.play(20, { yaw: 0, aimYaw: 0, aimPitch: -0.5 }, 0.05);
      if (h.placed().lane < 3) throw new Error('the lane guide remembers no lane');
      // ... then a step across and back the other way, looking down at the blade
      const s1 = h.state();
      h.teleport(s1.player.u, s1.player.v + 1.0 / ${R_TUBE});
      h.look(Math.PI, -0.95);
      for (let i = 0; i < 3; i++) h.play(6, { yaw: Math.PI, aimYaw: Math.PI, aimPitch: -0.95, mf: 1, buttons: ${BTN_USE} }, 0.1);`,
  },
  {
    // Two minutes that differ: the player plucks a pouchful and stops, the ants
    // start a minute in. Both trend arrows show (you down, ants up).
    name: 'timeclock',
    stage: `${PLUCK_N}${BUY}
      h.grant(50_000_000);
      buy('paper.cert'); buy('crew.ants');
      const s0 = h.state();
      pluckN(20);
      h.stepTicks(65 * 60 - (h.state().tick - s0.tick), {});
      if (!h.command({ t: 'place', kind: 'colony', u: s0.player.u + 5 / ${R_MAJOR}, v: s0.player.v - 3 / ${R_TUBE} })) throw new Error('colony refused');
      h.stepTicks(60 * 60, {});
      h.overlay('none');
      h.screen('clock');
      h.advance(1.2, 4);
      if (document.querySelectorAll('.clock-trend.trend-up svg, .clock-trend.trend-down svg').length !== 2) throw new Error('no trend arrows');`,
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
      // What of it can be seen: its box cut by every ancestor that clips (a
      // scrolling list, a card). Rows scrolled out of a list are not off-screen.
      let l = r.left;
      let t = r.top;
      let rr = r.right;
      let b = r.bottom;
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (acs.overflowX === 'visible' && acs.overflowY === 'visible') continue;
        const ar = a.getBoundingClientRect();
        l = Math.max(l, ar.left);
        t = Math.max(t, ar.top);
        rr = Math.min(rr, ar.right);
        b = Math.min(b, ar.bottom);
      }
      const seen = rr > l && b > t;
      if (seen && (l < -1 || t < -1 || rr > vw + 1 || b > vh + 1)) out.push(`off-screen: ${label}`);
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
