import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sizeFor } from '../belly.ts';
import { BellyBody } from '../belly/body.ts';
import { Flesh, STEEP, type Knead } from './flesh.ts';
import { COLS, NC, NODES, ROWS } from './floor.ts';
import { Gaps, HOLE, type Bubble } from './holes.ts';
import { Net, SEATS, STRIDE, type Hit } from './net.ts';

// Whatever hands do, and for however long: nobody is lost, nobody is stretched, everybody has their room, and all come home again. A critic
// once pushed sixteen times and had torn the crowd in two for good.

const feel = new Float32Array(NODES * 4);
const dice = (seed: number): (() => number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** A belly with people in it, as the game has it. */
class Bus {
  readonly body = new BellyBody();
  readonly net = new Net();
  readonly flesh = new Flesh(this.net);
  readonly bubbles: Bubble[] = [];
  beans: Bubble[] = [];
  size: number;
  time = 0;
  constructor(n: number, readonly soft = true) {
    this.size = sizeFor(n);
    this.body.settle({ size: this.size, strain: 0.4 });
    this.net.n = n;
    this.frame(0, null);
  }
  /** So many from now on. */
  many(n: number): void {
    this.net.n = n;
    this.size = sizeFor(n);
    this.body.settle({ size: this.size, strain: 0.4 });
  }
  frame(dt: number, hand: Knead | null, ax = 0): void {
    const { body, net, flesh } = this;
    this.time += dt;
    // The belly gives way to the hand as well.
    if (dt > 0) body.step({ size: this.size, strain: 0.4, breath: Math.sin(this.time * 2.5), press: this.soft && hand ? { x: hand.x, y: hand.y, r: hand.r, force: 0.3 + 0.7 * hand.pull } : null }, dt);
    net.floor.set(body.pane, net.n, 'left');
    flesh.cell = this.cell;
    flesh.step(dt, ax, 0, hand);
    net.dig(this.bubbles, this.beans);
    net.lay(0.5, this.time, null);
    net.write(feel);
    net.sit(dt);
  }
  get cell(): number {
    return Math.sqrt(this.net.floor.area / this.net.n);
  }
  at(u: number, v: number): { x: number; y: number } {
    const p = { x: 0, y: 0 };
    this.body.inside(Math.max(0.02, Math.min(0.98, u)), Math.max(0, Math.min(1, v)), p);
    return p;
  }

  /** Width of people's cells, against that of an even crowd: of the narrowest in a hundred, and of the widest. Measured in the picture. */
  widths(): [number, number] {
    const { net, cell } = this;
    const { x0, x1, y0, y1 } = net.floor.box;
    // All of the bus, or as much of its middle as a few hundred people fill.
    const [w, h] = [Math.min(x1 - x0, 24 * cell), Math.min(y1 - y0, 24 * cell)];
    const [left, top] = [x0 + (x1 - x0 - w) * this.look, y0 + (y1 - y0 - h) * this.look];
    this.look = (this.look + 0.618) % 1;
    const step = cell / 6;
    const seen = new Map<number, number>();
    const hit: Hit = { id: -1, dx: 0, dy: 0, edge: 0, size: 0 };
    const cut = new Set<number>();
    for (let y = top + step / 2; y < top + h; y += step) for (let x = left + step / 2; x < left + w; x += step) {
      const { id } = net.at(x, y, hit);
      if (id < 0) continue;
      seen.set(id, (seen.get(id) ?? 0) + 1);
      if (x < left + step || x > left + w - step || y < top + step || y > top + h - step) cut.add(id);
    }
    // It may be that a bubble is all there is here.
    const all = [...seen].filter(([id]) => !cut.has(id) || w === x1 - x0).map(([, m]) => Math.sqrt(m) / 6).sort((a, b) => a - b);
    return [all[Math.floor(all.length * 0.01)] ?? 1, all[Math.floor(all.length * 0.99)] ?? 1];
  }
  private look = 0.5;

  /** Walks through the picture. How far a face is off its own shape: change of the place on the face, less the step in the picture. 0 = none. */
  smear(steps: number): number {
    const { net, cell } = this;
    const { x0, x1, y0, y1 } = net.floor.box;
    const a: Hit = { id: -1, dx: 0, dy: 0, edge: 0, size: 0 };
    const b = { ...a };
    const e = cell * 0.2;
    const all: number[] = [];
    for (let i = 0; i < steps; i++) {
      const x = x0 + (x1 - x0) * ((i * 0.6180339) % 1);
      const y = y0 + (y1 - y0) * ((i * 0.7548777) % 1);
      if (net.at(x, y, a).id < 0) continue;
      net.at(x + e, y + e, b);
      if (a.id === b.id) all.push(Math.hypot(b.dx - a.dx - e, b.dy - a.dy - e) / e / Math.SQRT2);
    }
    all.sort((p, q) => p - q);
    assert.ok(all.length > steps * 0.1);
    return all[Math.floor(all.length * 0.98)]!;
  }
}

test('minutes of wild pushing: nobody is folded away, all have about the same room, no face is smeared', () => {
  for (const [n, seconds] of [[150, 120], [400, 120], [900, 120], [2000, 120], [50_000, 60], [1_000_000, 60]] as const) {
    const b = new Bus(n);
    const { m } = b.body;
    const next = dice(n);
    let hand: Knead | null = null;
    let to = b.at(0.5, 0.5);
    let steep = 0;
    let [least, most] = [Infinity, 0];
    let ax = 0;
    for (let i = 0, t = 0; t < seconds; i++) {
      const dt = next() < 0.03 ? 0.08 : 1 / 60;
      t += dt;
      if (i % 20 === 0) to = b.at(next(), next());
      if (i % 70 === 0) hand = next() < 0.25 ? null : { ...b.at(next(), next()), r: (90 + 60 * next()) * m.g, pull: next() < 0.8 ? 1 : 0.4 };
      if (hand) {
        // As fast as no arm is: across the belly in a third of a second.
        const far = Math.hypot(to.x - hand.x, to.y - hand.y);
        const k = Math.min(1, (3 * m.w * dt) / (far + 1));
        hand = { ...hand, x: hand.x + (to.x - hand.x) * k, y: hand.y + (to.y - hand.y) * k };
      }
      if (next() < 0.05) {
        const p = b.at(next(), next());
        b.flesh.impulse(p.x, p.y, (next() - 0.5) * 9000, (next() - 0.5) * 9000, (60 + 100 * next()) * m.g);
      }
      if (i % 200 === 0) ax = next() < 0.5 ? 0 : (next() - 0.5) * 5000;
      b.frame(dt, hand, ax);
      let up = 0;
      const { ux, floor } = b.net;
      for (let j = 0; j < NODES; j += NC) for (let q = 2; q < COLS - 1; q++) up = Math.max(up, Math.abs(ux[j + q]! - ux[j + q - 1]!) / ((floor.left[q]! - floor.left[q - 1]!) * floor.wide));
      steep = Math.max(steep, up);
      assert.ok(b.net.whole, `${n} people, after ${t.toFixed(1)} s somebody is about to vanish`);
      if (i % 250 !== 100) continue;
      const [lo, hi] = b.widths();
      least = Math.min(least, lo);
      most = Math.max(most, hi);
      assert.ok(b.smear(700) < 1e-3, `${n} people, after ${t.toFixed(1)} s: faces are off by ${b.smear(700).toFixed(3)}`);
    }
    assert.ok(steep <= STEEP * 1.5 + 0.01, `${n} people: neighbours are moved apart by ${steep.toFixed(2)} of their distance`);
    assert.ok(least > 0.55 && most < 1.6, `${n} people: cells from ${least.toFixed(2)} to ${most.toFixed(2)} of the usual width`);
    if (n <= 2000) assert.ok(b.net.census().missing.length <= Math.ceil(n * 0.002), `${n} people, ${b.net.census().missing.length} are hidden`);
  }
});

test('when the hand rests everybody goes home, at once and all the way', () => {
  for (const n of [400, 2000]) {
    const [b, calm] = [new Bus(n, false), new Bus(n, false)];
    for (let push = 0; push < 16; push++) {
      for (let i = 0; i < 40; i++) {
        const p = b.at(0.2 + 0.6 * ((push * 0.618) % 1), 0.95 - (0.9 * i) / 40);
        b.frame(1 / 60, { ...p, r: 100 * b.body.m.g, pull: 1 });
        calm.frame(1 / 60, null);
      }
    }
    const off = (): number => {
      let far = 0;
      for (let k = 0; k < n; k++) far = Math.max(far, Math.hypot(b.net.pack.x[k]! - calm.net.pack.x[k]!, b.net.pack.y[k]! - calm.net.pack.y[k]!) / b.cell);
      return far;
    };
    assert.ok(off() > 0.4, `the push is seen at all: ${off().toFixed(2)} heads`);
    for (let i = 0; i < 90; i++) for (const c of [b, calm]) c.frame(1 / 60, null);
    assert.ok(off() < 0.25, `${n} people, after a second and a half still off by ${off().toFixed(2)} heads`);
    for (let i = 0; i < 90; i++) for (const c of [b, calm]) c.frame(1 / 60, null);
    assert.ok(off() < 0.02, `${n} people, after three seconds still off by ${off().toFixed(3)} heads`);
  }
});

test('after a burst, or with a thousand more all at once, everybody finds their seat, and every pixel whoever is nearest', () => {
  // Hands were in there when it burst, and it goes on in another bus.
  const b = new Bus(300);
  const next = dice(7);
  for (const n of [900, 2000, 700, 2500, 120, 4000, 60, 2000]) {
    b.many(n);
    for (let i = 0; i < 12; i++) b.frame(1 / 60, { ...b.at(next(), next()), r: 100 * b.body.m.g, pull: 1 });
    b.frame(0, null);
    const { pack, floor } = b.net;
    const { x0, x1, y0, y1 } = floor.box;
    const hit: Hit = { id: -1, dx: 0, dy: 0, edge: 0, size: 0 };
    let [far, looks] = [0, 0];
    for (let i = 0; i < 300; i++) {
      const [x, y] = [x0 + (x1 - x0) * next(), y0 + (y1 - y0) * next()];
      if (b.net.at(x, y, hit).id < 0) continue;
      let least = Infinity;
      for (let k = 0; k < n; k++) least = Math.min(least, Math.hypot(x - pack.x[k]!, y - pack.y[k]!));
      looks++;
      if (Math.hypot(hit.dx, hit.dy) > least + 0.4 * b.cell) far++;
    }
    assert.ok(far <= 0.01 * looks, `${n} people: in ${far} of ${looks} places somebody is seen who sits elsewhere`);
  }
});

test('bubbles wander about: all have room beside them, all are there, and people go round and not through', () => {
  for (const n of [150, 900, 3000]) {
    const b = new Bus(n);
    const { m } = b.body;
    let before: [Float64Array, Float64Array] | null = null;
    let jumps = 0;
    for (let i = 0; i < 360; i++) {
      const u = i / 60;
      b.bubbles.length = 0;
      const [p, q] = [b.at(0.5 + 0.35 * Math.sin(u * 1.1), 0.5 + 0.55 * Math.cos(u * 0.7)), b.at(0.5 + 0.42 * Math.cos(u * 0.8 + 1), 0.45 + 0.4 * Math.sin(u * 1.3))];
      b.bubbles.push({ ...p, r: 0.17 * m.h, seed: 1 }, { ...q, r: 0.1 * m.h, seed: 2 });
      b.frame(i ? 1 / 60 : 0, null);
      if (before) for (let k = 0; k < n; k++) if (Math.hypot(b.net.pack.x[k]! - before[0][k]!, b.net.pack.y[k]! - before[1][k]!) > 0.1 * m.h) jumps++;
      before = [b.net.pack.x.slice(0, n), b.net.pack.y.slice(0, n)];
      if (i % 40 !== 20) continue;
      assert.equal(b.smear(400) < 1e-3, true);
      const { missing } = b.net.census();
      assert.ok(missing.length <= Math.ceil(n * 0.006), `${n} people, frame ${i}: ${missing.length} are not seen`);
      const [one, two] = b.bubbles as [Bubble, Bubble];
      const apart = Math.hypot(one.x - two.x, one.y - two.y) > 2.6 * (one.r + two.r);
      for (let k = 0; k < n; k++) for (const h of apart ? [one, two] : [two]) assert.ok(Math.hypot(b.net.pack.x[k]! - h.x, b.net.pack.y[k]! - h.y) > h.r * 0.9, `${k} stands in a bubble`);
    }
    // Whoever is right in the way has to choose a side: one in a thousand in a frame at the most.
    assert.ok(jumps / 360 < 1 + n * 0.001, `${n} people: ${(jumps / 360).toFixed(1)} change sides in a frame`);
  }
});

test('every head is a head: with a bubble anywhere, with parcels, with a dent, and with any number aboard', () => {
  // A critic saw streaks and bars instead of faces beside big bubbles. A pixel that shows somebody far away is one, so nobody is seen further from
  // where they are than a head reaches, nearly nowhere is there a gap, and all heads are about the same size.
  const hit: Hit = { id: -1, dx: 0, dy: 0, edge: 0, size: 0 };
  for (const n of [600, 2500, 9500, 60_000, 1_000_000]) {
    const b = new Bus(n);
    const { m } = b.body;
    const next = dice(n + 5);
    for (let round = 0; round < 8; round++) {
      const at = (u: number, v: number, r: number): Bubble => ({ ...b.at(u, v), r: r * m.h, seed: round });
      b.bubbles.length = 0;
      b.bubbles.push(at(next(), next(), 0.1 + 0.25 * next()), at(next(), next(), 0.04 + 0.1 * next()));
      b.beans = round % 2 ? [at(0.3, 0.06, 0.13), at(0.52, 0.08, 0.16), at(0.75, 0.05, 0.12), at(0.5, 0.15, 0.05)] : [];
      // The hand has pressed a deep dent into the roof, or into the rear.
      const p = b.at(0.2 + 0.6 * next(), round % 3 ? 0.95 : 0.4);
      for (let i = 0; i < 25; i++) b.frame(1 / 60, { ...p, y: p.y + i * 0.01 * m.h, r: 130 * m.g, pull: 1 });
      const { net, cell } = b;
      const { box } = net.floor;
      // As much of it as the camera shows, where the first bubble is.
      const [w, h] = [Math.min(box.x1 - box.x0, 90 * cell), Math.min(box.y1 - box.y0, 50 * cell)];
      const x0 = Math.max(box.x0, Math.min(box.x1 - w, b.bubbles[0]!.x + (round % 2 ? 1 : -1) * b.bubbles[0]!.r - w / 2));
      const y0 = Math.max(box.y0, Math.min(box.y1 - h, b.bubbles[0]!.y - h / 2));
      net.window = { x0: x0 - cell, y0: y0 - cell, x1: x0 + w + cell, y1: y0 + h + cell };
      net.sit(1 / 60);
      assert.equal(net.seated, true);
      const seen = new Map<number, number>();
      let [all, gap] = [0, 0];
      const step = cell / 4;
      for (let y = y0; y < y0 + h; y += step) for (let x = x0; x < x0 + w; x += step) {
        if (net.at(x, y, hit).id < 0) continue;
        all++;
        if (hit.edge < 0) gap++;
        const inside = x > x0 + cell && x < x0 + w - cell && y > y0 + cell && y < y0 + h - cell;
        seen.set(hit.id, inside ? (seen.get(hit.id) ?? 0) + 1 : NaN);
      }
      const say = `${n} people, round ${round}`;
      const sizes = [...seen.values()].filter((v) => v > 0).map((v) => (Math.sqrt(v) * step) / cell).sort((p, q) => p - q);
      if (sizes.length < 100) continue;
      assert.ok(gap / all < 0.01, `${say}: ${((100 * gap) / all).toFixed(2)} % is nobody`);
      assert.ok(sizes[Math.floor(sizes.length * 0.02)]! > 0.5 && sizes[Math.floor(sizes.length * 0.98)]! < 1.45, `${say}: from ${sizes[Math.floor(sizes.length * 0.02)]!.toFixed(2)} to ${sizes[Math.floor(sizes.length * 0.98)]!.toFixed(2)} of a head`);
    }
  }
});

test('holes take exactly what they take: whoever is not in the way has as much room as before', () => {
  // In a bus where labels are places: a square of one by one.
  const g = new Gaps();
  const holes = new Float32Array(3 * HOLE);
  holes.set([0.3, 0.5, 0.2], 0);
  holes.set([0.45, 0.6, 0.15], HOLE);
  holes.set([0.8, 0.02, 0.1], 2 * HOLE);
  g.set(holes, 3, (x, y, o) => ((o.s = Math.max(0, Math.min(1, x))), (o.t = Math.max(0, Math.min(1, y)))), 0.001, 1000, 1000);
  const o = { s: 0, t: 0 };
  const field = new Uint32Array(400);
  const n = 200_000;
  for (let k = 0; k < n; k++) {
    g.aside((k + 0.5) / n, (k * 0.6180339887498949) % 1, o);
    for (let h = 0; h < 3; h++) assert.ok(Math.hypot(o.s - holes[h * HOLE]!, o.t - holes[h * HOLE + 1]!) > holes[h * HOLE + 2]! - 5e-3, `${k} is in hole ${h}`);
    field[Math.min(19, Math.floor(o.t * 20)) * 20 + Math.min(19, Math.floor(o.s * 20))]!++;
  }
  // Fields that no hole touches.
  const want = n / 400 / g.share;
  for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
    const [x, y] = [(i + 0.5) / 20, (j + 0.5) / 20];
    let clear = true;
    for (let h = 0; h < 3; h++) if (Math.hypot(x - holes[h * HOLE]!, y - holes[h * HOLE + 1]!) < holes[h * HOLE + 2]! + 0.05) clear = false;
    if (clear) assert.ok(Math.abs(field[j * 20 + i]! / want - 1) < 0.08, `field ${i}/${j}: ${field[j * 20 + i]} people, ${want.toFixed(0)} expected`);
  }
});

test('frames of any length give the same crowd', () => {
  const play = (dt: number): Net => {
    const b = new Bus(900, false);
    const p = b.at(0.9, 0.6);
    b.flesh.impulse(p.x, p.y, 1500, -300, 120);
    for (let i = 0; i < Math.round(0.6 / dt); i++) b.flesh.step(dt, 800, 0, null);
    return b.net;
  };
  const [a, b, c] = [play(1 / 60), play(1 / 30), play(0.1)];
  for (let o = 0; o < NODES; o++) for (const q of [b, c]) assert.ok(Math.abs(a.ux[o]! - q.ux[o]!) < 1.5 && Math.abs(a.uy[o]! - q.uy[o]!) < 1.5, `node ${o}: ${a.ux[o]} and ${q.ux[o]}`);
  assert.equal(STRIDE % 4, 0);
});
