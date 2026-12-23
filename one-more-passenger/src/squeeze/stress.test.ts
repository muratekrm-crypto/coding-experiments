import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../engine/rng.ts';
import { INSIDE, LOOSE, OUTSIDE, SqueezeWorld, traceOutline, type Bean } from './index.ts';
import { miniBus } from './testbus.ts';

const DT = 1 / 120;
const SEED = Number(process.env['STRESS_SEED'] ?? 20261223);

/** Deepest that a point of one outline lies inside another. */
function overlap(beans: readonly Bean[], pts: Float64Array): number {
  let worst = 0;
  for (const a of beans) {
    const n = traceOutline(a, pts, 2);
    for (const b of beans) {
      if (a === b || a.layer !== b.layer || Math.hypot(a.x - b.x, a.y - b.y) > (a.a + b.a) * 1.7) continue;
      for (let i = 0; i < n; i++) {
        const dx = pts[2 * i]! - b.x;
        const dy = pts[2 * i + 1]! - b.y;
        const d = Math.hypot(dx, dy);
        const s = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * 28;
        const k = Math.floor(s);
        // Along the chord between the two ray tips, not the arc.
        const r0 = b.ray[k % 28]!;
        const r1 = b.ray[(k + 1) % 28]!;
        const f = s - k;
        const t = (Math.PI * 2) / 28;
        const r = (r0 * r1 * Math.sin(t)) / (r0 * Math.sin(f * t) + r1 * Math.sin((1 - f) * t));
        worst = Math.max(worst, r - d);
      }
    }
  }
  return worst;
}

/** Farthest that flesh of somebody inside shows through solid wall. */
function leak(w: SqueezeWorld, pts: Float64Array): number {
  const c = w.container!;
  let worst = 0;
  for (const b of w.beans) {
    if (b.layer !== INSIDE) continue;
    const n = traceOutline(b, pts, 2);
    for (let i = 0; i < n; i++) {
      const x = pts[2 * i]!;
      const y = pts[2 * i + 1]!;
      if (c.contains(x, y)) continue;
      if (c.openings.some((o) => o.gap > 4 && Math.hypot(x - o.cx, y - o.cy) < 150)) continue;
      let d = Infinity;
      for (let k = 0; k < c.n; k++) {
        const j = (k + 1) % c.n;
        const ex = c.x[j]! - c.x[k]!;
        const ey = c.y[j]! - c.y[k]!;
        const t = Math.min(1, Math.max(0, ((x - c.x[k]!) * ex + (y - c.y[k]!) * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, Math.hypot(c.x[k]! + ex * t - x, c.y[k]! + ey * t - y));
      }
      worst = Math.max(worst, d);
    }
  }
  return worst;
}

test('120 people, 60 seconds of random abuse', { timeout: 60000 }, () => {
  const rng = new Rng(SEED);
  const w = new SqueezeWorld({ container: miniBus(1), groundY: 960, minX: -400, maxX: 2320, seed: 5 });
  const c = w.container!;
  const pts = new Float64Array(28 * 2 * 4);
  const hand = w.addPusher({ force: 3 });
  const born = new Map<number, number>();
  let s = 0;
  const newcomer = (): void => {
    const rest = rng.range(26, 80);
    const b = rng.chance(0.7) && !c.broken
      ? w.add({ x: rng.range(700, 1700), y: rng.range(300, 700), rest, layer: INSIDE })
      : w.add({ x: rng.range(0, 500), y: 800, rest, layer: OUTSIDE });
    born.set(b.id, s);
  };
  for (let i = 0; i < 120; i++) newcomer();

  for (let i = 0; i < 30; i++) w.step(DT);

  let grabbed = -1;
  let ms = 0;
  let deepest = 0;
  let sum = 0;
  let looks = 0;
  let through = 0;
  let pops = 0;
  let mendAt = Infinity;
  const steps = 60 * 120;
  for (; s < steps; s++) {
    if (s % 12 === 0) {
      const some = w.beans[rng.int(w.beans.length)]!;
      const what = rng.next();
      if (what < 0.3) w.impulse(rng.range(500, 1900), rng.range(150, 900), rng.range(100, 700), rng.range(200, 3000));
      else if (what < 0.5) {
        w.release(grabbed);
        grabbed = some.id;
      } else if (what < 0.6) w.resize(some.id, rng.range(26, 80));
      else if (what < 0.7) w.breath = rng.range(0.85, 1.15);
      else if (what < 0.8) c.setOpen(rng.pick(['door', 'window', 'hatch']), rng.chance(0.5) ? 1 : 0);
      else if (what < 0.9) {
        if (rng.chance(0.5)) hand.on = false;
        else hand.place(rng.range(300, 1800), rng.range(200, 900));
        hand.angle = rng.range(-3, 3);
        hand.half = rng.chance(0.3) ? 80 : 0;
        hand.only = rng.chance(0.3) ? some.id : -1;
      } else if (what < 0.94) c.reshape(miniBus(rng.range(0.75, 1.1)), rng.range(0, 0.8));
      else if (what < 0.96 && !c.broken) {
        w.burst(rng.range(0.5, 1.5));
        mendAt = s + 200;
      } else {
        w.remove(some.id);
        newcomer();
      }
      if (rng.chance(0.4)) w.grab(grabbed, rng.range(0, 1900), rng.range(100, 900), rng.range(1, 5));
      else if (rng.chance(0.7)) {
        // To and fro through an opening.
        const o = rng.pick(c.openings);
        const d = rng.range(-160, 160);
        w.grab(grabbed, o.cx + o.nx * d, o.cy + o.ny * d, rng.range(2, 5));
      }
      hand.moveTo(hand.x + rng.range(-300, 300), hand.y + rng.range(-300, 300));
    }
    if (s === mendAt) {
      w.mend();
      // The next load gets in: whoever was thrown out goes, new people come.
      for (const b of w.beans.filter((q) => q.layer === LOOSE)) {
        w.remove(b.id);
        newcomer();
      }
    }
    const t = performance.now();
    w.step(DT);
    ms += performance.now() - t;
    w.drain((e) => void (pops += e.kind === 'pop' ? 1 : 0));

    for (const b of w.beans) {
      assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy + b.tilt + b.squeeze + b.pressure), `step ${s}: ${b.id} is not a number`);
      for (const r of b.ray) assert.ok(r > 3 && r < 200, `step ${s}: ray ${r} of ${b.id}, rest ${b.rest}`);
      if (b.layer === INSIDE) assert.ok(c.contains(b.x, b.y), `step ${s}: ${b.id} is inside, but at ${b.x}, ${b.y}`);
      if (b.layer === OUTSIDE) assert.ok(c.broken || !c.contains(b.x, b.y), `step ${s}: ${b.id} is outside, but at ${b.x}, ${b.y}`);
      if (b.layer !== INSIDE) assert.ok(b.y < 960, `step ${s}: ${b.id} is under the street`);
    }
    if (s % 40 === 0) {
      // Newcomers appear on top of others; give them half a second to find room.
      const o = overlap(w.beans.filter((b) => s - born.get(b.id)! > 60), pts);
      deepest = Math.max(deepest, o);
      sum += o;
      looks++;
      if (!c.broken) through = Math.max(through, leak(w, pts));
    }
  }
  console.log(`stress: ${(ms / steps).toFixed(3)} ms a step, overlap mean ${(sum / looks).toFixed(1)} max ${deepest.toFixed(1)}, leak ${through.toFixed(1)}, ${pops} pops`);
  assert.ok(ms / steps < 4, `${ms / steps} ms a step`);
  assert.ok(through < 14, `${through} through the wall`); // the wall is 14 thick
  assert.ok(sum / looks < 1 && deepest < 14, `overlap mean ${sum / looks}, max ${deepest}`);
});
