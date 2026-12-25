// Layer 8, performance and soak (docs/SPEC.md, "Budgets (measure them; they are part of "done")"): the rows of the
// brief's table that need the page. The rest are timed in Node (tests/budgets/), and the last step of `npm run verify`
// prints them all (tools/budgets.ts), which also holds the limits. Tagged @budget: verify runs these alone, on one worker (D88).
//
// There is no graphics card here: a processor paints, and takes most of a second for a frame of a late shift at High.
// So nothing is painted while a figure is taken (paint.ts, noPainting): the whole game runs, three.js sorts, sets its
// uniforms and makes every draw call, with nothing to draw in it. What is counted (draw calls, triangles, instances) is
// what the game asked for, and what is timed is the page's own thread, which is what the brief's "script time" is. What a
// graphics card would then need is not measured here and cannot be: the counts stand in for it, as the brief says.

import { CATALOG, levelCount } from '../../src/content/catalog.ts';
import { HOUSE_SEED, ZONES } from '../../src/content/zones.ts';
import { TILES, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { generateWorld } from '../../src/sim/index.ts';
import { BTN_GUST, BTN_USE } from '../../src/sim/state.ts';
import { TOOL_RIDE } from '../../src/content/tools.ts';
import { median, record, shown, type BudgetId, type Measured } from '../../tools/budgets.ts';
import type { FixtureName, PointName } from '../../tools/balance/fixtures.ts';
import { aroundPass } from '../rules/helpers.ts';
import { PROD_URL, expect, refusePointerLock, test } from './fixtures.ts';
import { noPainting } from './paint.ts';
import { asScript, play } from './played.ts';
import { LAST_ONE, PLUCK, plan } from './stage.ts';
import type { Page } from '@playwright/test';

/** The figure in the log, and a miss (a browser timing over its budget, and not by double) in the test's notes. */
function note(m: Measured, budget: number): void {
  console.log(shown(m));
  if (m.figure > budget) test.info().annotations.push({ type: 'budget miss (record it in docs/KNOWN_ISSUES.md)', description: shown(m) });
}

/** The test build at work at a preset, the display's clock in the test's hands and nothing painted from the start. */
async function openAt(page: Page, preset: 'high' | 'low'): Promise<void> {
  await noPainting(page, { fromTheStart: true });
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.click('.overlay');
  await page.evaluate(() => window.__hts!.freeze(true));
}

// ---------------------------------------------------------------------------
// Draw calls, triangles, live instances

/** Every purchase there is, each after what it needs, and spots round the Pass to try for the crew's posts. */
const EVERYTHING = plan(CATALOG.filter((c) => !c.planned).map((c) => [c.id, levelCount(c)] as const));
const SPOTS = Array.from({ length: 320 }, (_, i) => aroundPass(8 + (i >> 3) * 6, (i & 7) * 0.7 + (i >> 3) * 0.3));

/** The reference player's shift at `name`, then everything bought and every unit of the crew out. */
async function everythingOut(page: Page, name: FixtureName): Promise<void> {
  const out = await page.evaluate(
    ([name, ids, mc, spots]) => {
      const h = window.__hts!;
      h.fixture(name);
      h.grant(mc);
      const had = h.state().levels as Record<string, number>;
      const seen: Record<string, number> = {};
      for (const id of ids) {
        // (a share of the donut to be cleared first: long since)
        if (id.startsWith('clear ')) continue;
        seen[id] = (seen[id] ?? 0) + 1;
        if (seen[id] > (had[id] ?? 0) && !h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
      }
      // (refused once all of a kind are out, and wherever something stands already)
      for (const kind of ['colony', 'post', 'inlet', 'flag'] as const) for (const at of spots) h.command({ t: 'place', kind, ...at });
      const s = h.state() as { inlets: number; colonies: unknown[]; flag: unknown };
      return { inletsAndPosts: s.inlets, colonies: s.colonies.length, busbots: h.crew().bots.length, flag: s.flag !== null };
    },
    [name, EVERYTHING.ids, EVERYTHING.mc + 10_000_000, SPOTS] as const,
  );
  expect(out, 'everything out').toEqual({ inletsAndPosts: 17, colonies: 8, busbots: 8, flag: true });
}

type Spot = readonly [u: number, v: number];

/**
 * A zone as the reference player first comes to it: every sprinkle of it still there, with the crew of that time, all of it
 * moved to the heart of the zone (the tile farthest from any other zone). Returns tiles to stand on, half of them round the
 * heart and half from anywhere in the zone.
 */
async function newZone(page: Page, zone: number): Promise<Spot[]> {
  const world = generateWorld(HOUSE_SEED);
  const tiles = Array.from({ length: TILES }, (_, t) => t).filter((t) => world.tileZone[t] === zone);
  const at = (t: number): Spot => [tileCenterU(t), tileCenterV(t)];
  // the deepest of a few hundred: its nearest tile of another zone (looked for on a grid of every third tile) is the farthest off
  const others = Array.from({ length: TILES }, (_, t) => t).filter((t) => world.tileZone[t] !== zone && t % 3 === 0);
  let heart = at(tiles[0]);
  let deepest = -1;
  for (let i = 0; i < 200; i++) {
    const [u, v] = at(tiles[Math.floor((i * tiles.length) / 200)]);
    let d = Infinity;
    for (const o of others) d = Math.min(d, surfDist(u, v, tileCenterU(o), tileCenterV(o)));
    if (d > deepest) [deepest, heart] = [d, [u, v]];
  }
  const ring = SPOTS.map(({ u, v }): Spot => [heart[0] + (u - SPOTS[0].u), heart[1] + (v - SPOTS[0].v)]);
  const near = tiles.filter((t) => surfDist(...heart, ...at(t)) < 25);
  const [left, all] = await page.evaluate(
    ([name, [u, v], ring, near]) => {
      const h = window.__hts!;
      h.fixture(name);
      h.teleport(u, v);
      // (what is in hand is put down, what stands elsewhere is moved; refused where something stands already)
      let i = 0;
      const next = (): { u: number; v: number } => ({ u: ring[i % ring.length][0], v: ring[i++ % ring.length][1] });
      for (const kind of ['colony', 'post', 'inlet', 'flag'] as const) {
        for (let tries = 0; tries < 40; tries++) h.command({ t: 'place', kind, ...next() });
        for (let index = 0; index < 20; index++) for (let tries = 0; tries < 12; tries++) if (h.command({ t: 'move', kind, index, ...next() })) break;
      }
      return h.tiles(near).reduce((sum, [left, all]) => [sum[0] + left, sum[1] + all], [0, 0]);
    },
    [(zone === 1 ? '5min' : `zone${zone}`) as PointName, heart, ring, near] as const,
  );
  expect(left / all, `zone ${zone} is all but untouched round its heart`).toBeGreaterThan(0.97);
  const some = (from: readonly number[], n: number): Spot[] => Array.from({ length: n }, (_, i) => at(from[Math.floor((i * from.length) / n)]));
  return [...some(near, 30), ...some(tiles, 30)];
}

interface Dense {
  /** The most of each found, and the view it was found in. */
  most: Record<'calls' | 'triangles' | 'instances', { n: number; at: string }>;
  views: number;
  /** Passes of the post pass in a frame. */
  post: number;
}

/**
 * Look for the densest view: `looks` views from all over the donut, at the heights a player looks, then from the best three for each
 * count a walk uphill, small steps kept when the count grows. Every seventh view is of a gust on its way, every fifth of the
 * tool in use. The same views every time. `span`: only that far round and across from the Pass (surface u and v), or the
 * places to stand on for the first views. `ride`: from behind the Glazier, whose camera sees the pieces on all sides of the player.
 */
async function densest(page: Page, looks: number, climbs: number, span: Spot | readonly Spot[] = [Math.PI, 1.12], ride = false): Promise<Dense> {
  const stands = typeof span[0] === 'number' ? [] : (span as readonly Spot[]);
  const [spanU, spanV] = typeof span[0] === 'number' ? (span as Spot) : [Math.PI, 1.12];
  return page.evaluate(
    ([looks, climbs, GUST, USE, spanU, spanV, stands, ride, RIDE]) => {
      const h = window.__hts!;
      // (the reference player's own tool on foot, and off the Glazier if that is what it was on)
      if (ride !== (h.state().tool === RIDE)) if (!h.command({ t: 'tool', tool: ride ? RIDE : 0 })) throw new Error('the Glazier was refused');
      h.advance(2, 10, { noDraw: true });
      const KEYS = ['calls', 'triangles', 'instances'] as const;
      let seed = 20_261_223;
      const rnd = (): number => {
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        return (seed >>> 8) / 2 ** 24;
      };
      let views = 0;
      const look = (x: readonly number[]): Record<(typeof KEYS)[number], number> => {
        h.teleport(x[0], x[1]);
        h.look(x[2], x[3]);
        const buttons = (views % 7 === 0 ? GUST : 0) | (views % 5 === 0 ? USE : 0);
        views++;
        h.play(3, { aimYaw: x[2], aimPitch: x[3], buttons }, 0.05);
        const r = h.render();
        return { calls: r.calls, triangles: r.triangles, instances: r.live };
      };
      const found = Array.from({ length: looks }, (_, i) => {
        const [u, v] = stands.length > 0 ? stands[i % stands.length] : [(rnd() - 0.5) * 2 * spanU, (rnd() - 0.5) * 2 * spanV];
        const x = [u, v, rnd() * 2 * Math.PI, -1.2 + rnd() * 1.2];
        return { x, y: look(x) };
      });
      const most = {} as Dense['most'];
      for (const k of KEYS) {
        let best = found[0];
        for (const f of [...found].sort((a, b) => b.y[k] - a.y[k]).slice(0, 3)) {
          let at = f;
          let far = 0.2;
          for (let i = 0; i < climbs; i++) {
            const x = at.x.map((q, j) => q + (rnd() - 0.5) * far * (j === 0 ? 0.5 : 1));
            x[1] = Math.max(-spanV, Math.min(spanV, x[1]));
            const y = look(x);
            if (y[k] > at.y[k]) at = { x, y };
            else far = Math.max(0.03, far * 0.96);
          }
          if (at.y[k] > best.y[k]) best = at;
        }
        most[k] = { n: best.y[k], at: best.x.map((q) => q.toFixed(2)).join(' ') };
      }
      return { most, views, post: h.render().postPasses };
    },
    [looks, climbs, BTN_GUST, BTN_USE, spanU, spanV, stands, ride, TOOL_RIDE] as const,
  );
}

test('the densest views at High: under 200 draw calls, 1.2 million triangles and 150,000 live instances @budget', async ({ page }) => {
  test.setTimeout(1_800_000);
  // (the reference player's shift, played here once through the moments it is certified for each zone)
  await page.addInitScript({ content: asScript(play(ZONES.filter((z) => z.id > 1).map((z) => ({ name: `zone${z.id}` as const })))) });
  await openAt(page, 'high');
  const found: [what: string, d: Dense][] = [];
  // every zone as a player first comes to it, all covered: the pieces are what counts most in a picture, and each topping has its own model
  for (const { id, key } of ZONES) {
    const stands = await newZone(page, id);
    const rides = await page.evaluate(() => ((window.__hts!.state().levels as Record<string, number>)['ride.unlock'] ?? 0) > 0);
    found.push([`zone ${id} (${key}) untouched`, await densest(page, 120, 40, stands)]);
    if (rides) found.push([`zone ${id} untouched, from the Glazier`, await densest(page, 120, 40, stands, true)]);
    // ... and the same ground on the second order: as many pieces in the same places, with models of their own
    await page.evaluate(() => window.__hts!.plate(1));
    found.push([`zone ${id} of the second order untouched`, await densest(page, 60, 20, stands)]);
    if (rides) found.push([`zone ${id} of the second order untouched, from the Glazier`, await densest(page, 60, 20, stands, true)]);
  }
  // four hours in: the crew and everything of theirs, and what is still covered by then
  await everythingOut(page, '4h');
  found.push(['four hours, everything out', await densest(page, 260, 40)]);
  found.push(['four hours, everything out, from the Glazier', await densest(page, 120, 40, undefined, true)]);
  // Last Call: the crew, the beacons on what is left, the lamps down
  await everythingOut(page, 'lastCall');
  const beacons = await page.evaluate(() => {
    const h = window.__hts!;
    for (let i = 0; i < 60 && (h.state().lastCall as number) < 0; i++) h.advance(5, 10, { noDraw: true });
    h.advance(10, 10, { noDraw: true });
    h.draw();
    return h.render().beacons;
  });
  expect(beacons, 'Last Call has begun').toBeGreaterThan(0);
  found.push(['Last Call, everything out', await densest(page, 120, 15)]);
  // the bell rung: the hand and the plate, the party, its confetti coming down, every decoration up
  await page.evaluate((code) => new Function('h', code)(window.__hts!), LAST_ONE);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.__hts!.advance(1, 10));
  expect(await page.evaluate(() => window.__hts!.state().ending), 'the bell was rung').toBeGreaterThan(0);
  found.push(['the ending and its party', await densest(page, 120, 10, [0.08, 0.25])]);
  for (const k of ['calls', 'triangles', 'instances'] as const) {
    const [what, d] = found.reduce((a, b) => (b[1].most[k].n > a[1].most[k].n ? b : a));
    expect(d.post, 'the post pass is on').toBeGreaterThan(0);
    const m = record(k as BudgetId, [d.most[k].n], { note: `${what}, of ${d.views} views` });
    console.log(`${shown(m)} (${what}; view ${d.most[k].at}; ${found.map(([w, x]) => `${w}: ${x.most[k].n}`).join(', ')})`);
    expect(m.figure, `${k} at High`).toBeLessThanOrEqual(m.fails);
  }
});

// ---------------------------------------------------------------------------
// Script time

test('late in the game at Low the page works under 8 ms a frame, 95 frames in 100 @budget', async ({ page }) => {
  test.setTimeout(600_000);
  await openAt(page, 'low');
  const runs = await page.evaluate(() => {
    const h = window.__hts!;
    h.fixture('4h');
    // the engine warm, the near field built
    h.drive(10, { fps: 60 });
    // each run is twenty seconds of the reference player at work with everything of theirs round them
    return Array.from({ length: 7 }, () => {
      const work = h.drive(20, { fps: 60, times: true }).work.sort((a, b) => a - b);
      return { mid: work[work.length >> 1], p95: work[Math.floor(work.length * 0.95)], most: work[work.length - 1] };
    });
  });
  const m = record('script', runs.map((r) => r.p95), { note: `half the frames under ${median(runs.map((r) => r.mid)).toFixed(1)} ms` });
  note(m, 8);
  console.log(`  95th percentile, middle, longest (ms): ${runs.map((r) => `${r.p95.toFixed(1)}, ${r.mid.toFixed(1)}, ${r.most.toFixed(0)}`).join(' | ')}`);
  expect(m.figure).toBeLessThanOrEqual(m.fails);
});

// ---------------------------------------------------------------------------
// Memory

test('the heap after a second half hour of late game is within 10% of the heap after the first @budget', async ({ page }) => {
  test.setTimeout(1_200_000);
  await openAt(page, 'low');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  /** What is alive on the page after a full collection: its objects, and the buffers its typed arrays stand on (the masks, the textures' bytes). */
  const heap = async (): Promise<{ objects: number; buffers: number; nodes: number; textures: number; geometries: number }> => {
    // half an hour is played in one go, so what the page does between its frames is still waiting then: an autosave with
    // its copy of the sprinkles (8 MB, let go of part by part) and the next one behind it, a stretch of the music. Let it
    // finish. (On a busy machine two saves take longer than any fixed wait: four seconds once caught 12.7 MB of them.)
    await page.waitForFunction(() => !window.__hts!.saving()?.busy, undefined, { timeout: 120_000 });
    await page.waitForTimeout(4000);
    await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(500);
    await cdp.send('HeapProfiler.collectGarbage');
    const use = (await cdp.send('Runtime.getHeapUsage')) as unknown as { usedSize: number; backingStorageSize: number };
    const dom = await cdp.send('Memory.getDOMCounters');
    const gl = await page.evaluate(() => window.__hts!.render());
    return { objects: use.usedSize, buffers: use.backingStorageSize, nodes: dom.nodes, textures: gl.textures, geometries: gl.geometries };
  };
  /** Half an hour of the reference player, four frames a second and one of them in four drawn. */
  const half = (): Promise<number> =>
    page.evaluate(() => {
      const h = window.__hts!;
      for (let i = 0; i < 30; i++) h.drive(60, { fps: 4, drawEvery: 4 });
      return (h.state().tick as number) / 3600;
    });
  // From three hours in, so that both half hours are played whole (the reference player rings the bell at about 4:22), ...
  await page.evaluate(() => window.__hts!.fixture('3h'));
  const seen: { at: string; h: Awaited<ReturnType<typeof heap>> }[] = [];
  const see = async (at: string): Promise<void> => {
    seen.push({ at, h: await heap() });
  };
  await see('3:00');
  expect(await half()).toBeCloseTo(210, 0);
  await see('3:30');
  expect(await half()).toBeCloseTo(240, 0);
  await see('4:00');
  // ... and the same shift opened again, and its first half hour once more: what opening a shift leaves behind
  await page.evaluate(() => window.__hts!.fixture('3h'));
  await half();
  await see('3:30 again');
  const total = (x: (typeof seen)[number]): number => x.h.objects + x.h.buffers;
  const more = (a: number, b: number): number => 100 * (b / a - 1);
  const mb = (n: number): string => (n / 1e6).toFixed(1);
  const [, first, second, again] = seen;
  const m = record('heap', [more(total(first), total(second))], { note: `${mb(total(first))} MB, then ${mb(total(second))} MB` });
  console.log(`${shown(m)}\n${seen.map((x) => `  ${x.at}: objects ${mb(x.h.objects)} MB, buffers ${mb(x.h.buffers)} MB, ${x.h.nodes} DOM nodes, ${x.h.textures} textures, ${x.h.geometries} geometries`).join('\n')}`);
  for (const x of [second, again]) {
    expect(more(total(first), total(x)), `the heap at ${x.at} over the first half hour's`).toBeLessThanOrEqual(m.fails);
    // the objects alone, a sixth of it: a leak of small things, which the buffers would hide (what the engine keeps of its
    // compiled code comes and goes by a megabyte)
    expect(more(first.h.objects, x.h.objects), `its objects at ${x.at}`).toBeLessThanOrEqual(20);
    expect(x.h.nodes, `DOM nodes at ${x.at}`).toBeLessThanOrEqual(first.h.nodes * 1.1);
  }
});

// ---------------------------------------------------------------------------
// Opening the page

interface Opened {
  title: number;
  answers: number;
  shift: number;
}

test('the production build is playable within 3 s of opening it, with no loading screen @budget', async ({ browser }) => {
  test.setTimeout(600_000);
  /** Open the page as a new visitor, wait for New Shift to answer, click it and see the shift's first frame; seconds. */
  const open = async (paint: boolean): Promise<Opened> => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(refusePointerLock);
    const page = await context.newPage();
    const wrong: string[] = [];
    page.on('pageerror', (e) => wrong.push(e.message));
    if (!paint) await noPainting(page, { fromTheStart: true });
    await page.addInitScript(() => {
      const at = ((window as unknown as { __at: Record<string, number> }).__at = {} as Record<string, number>);
      const mark = (k: string): void => {
        at[k] ??= performance.now();
      };
      const look = (): void => {
        const b = document.querySelector<HTMLButtonElement>('.title-btn.new');
        if (b) mark('title');
        if (b && !b.disabled && b.checkVisibility()) mark('answers');
        if (at.click !== undefined && !document.querySelector('.title-open') && at.shift === undefined) {
          at.shift = Infinity;
          // the frame that has the shift in it has been handed over when the one after it begins
          requestAnimationFrame(() => requestAnimationFrame(() => (at.shift = performance.now())));
        }
      };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'class'] });
      window.addEventListener('click', () => mark('click'), true);
    });
    await page.goto(PROD_URL);
    const at = (k: string): Promise<number> =>
      page.waitForFunction((k) => {
        const n = (window as unknown as { __at: Record<string, number> }).__at[k];
        return n !== undefined && Number.isFinite(n) ? n : false;
      }, k, { timeout: 120_000 }).then((x) => x.jsonValue() as Promise<number>);
    const title = await at('title');
    const answers = await at('answers');
    await page.click('.title-btn.new');
    const shift = (await at('shift')) - (await at('click'));
    await context.close();
    expect(wrong).toEqual([]);
    return { title: title / 1000, answers: answers / 1000, shift: shift / 1000 };
  };
  const runs: Opened[] = [];
  for (let i = 0; i < 5; i++) runs.push(await open(false));
  const drawn: Opened[] = [];
  for (let i = 0; i < 3; i++) drawn.push(await open(true));
  const mid = (xs: Opened[], k: keyof Opened): string => median(xs.map((x) => x[k])).toFixed(2);
  const m = record('playable', runs.map((r) => r.answers + r.shift), { note: `the page's own work; ${median(drawn.map((r) => r.answers + r.shift)).toFixed(1)} s with a processor painting` });
  note(m, 3);
  for (const [what, xs] of [['nothing painted', runs], ['painted by the processor', drawn]] as const) console.log(`  ${what}: the title up at ${mid(xs, 'title')} s, New Shift answers at ${mid(xs, 'answers')} s, and the shift is on screen ${mid(xs, 'shift')} s after the click`);
  expect(m.figure).toBeLessThanOrEqual(m.fails);
});
