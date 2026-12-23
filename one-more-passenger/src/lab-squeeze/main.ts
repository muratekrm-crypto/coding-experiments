import { Graphics } from 'pixi.js';
import { GameApp } from '../engine/app.ts';
import { installHook } from '../engine/hook.ts';
import { Rng } from '../engine/rng.ts';
import { INK, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE, mix } from '../render/palette.ts';
import {
  Container, INSIDE, OUTSIDE, SqueezeWorld, traceOutline, type Bean, type ContainerSpec, type Opening, type Pusher,
} from '../squeeze/index.ts';

// Throwaway page for the soft-bean engine (T02). Mouse and keys:
//   drag a person: pull      hold right of a queued person's back (key H): hand      click empty: shock
//   Q queue one   B burst   M mend   D door   W window   T hatch   A/Z breath in/out   G grow bus

const COLORS = [TOMATO, SUNFLOWER, PINK, PAPER, TURQUOISE, mix(TOMATO, SUNFLOWER, 0.5), mix(PINK, PAPER, 0.5), mix(TURQUOISE, PAPER, 0.5), mix(TOMATO, PINK, 0.5)];
const GROUND = 960;

function bus(size: 'small' | 'big', doorH = 170): ContainerSpec {
  const [x0, x1, y0, y1] = size === 'small' ? [660, 1500, 420, 830] : [600, 1800, 200, 830];
  return {
    corners: [
      { x: x0, y: y0, round: 70, stiff: 0.55, bow: 12 },
      { x: x1, y: y0, round: 90, stiff: 0.9, bow: 6 },
      { x: x1, y: y1, round: 45, stiff: 4 },
      { x: x0, y: y1, round: 45, stiff: 0.9, bow: 6 },
    ],
    openings: [
      { id: 'door', a: { x: x0, y: y1 - 24 }, b: { x: x0, y: y1 - 24 - doorH }, open: 1 },
      { id: 'window', a: { x: x1, y: y0 + 120 }, b: { x: x1, y: y0 + 240 }, open: 0 },
      { id: 'hatch', a: { x: (x0 + x1) / 2 - 60, y: y0 }, b: { x: (x0 + x1) / 2 + 60, y: y0 }, open: 0 },
    ],
    thickness: 14,
  };
}

async function main(): Promise<void> {
  const app = await GameApp.create({ parent: document.getElementById('game')!, background: SUNFLOWER });
  const { hook, markReady } = installHook(app);
  const { clock, input } = app;
  let world = new SqueezeWorld();
  let rng = new Rng(1);
  let hand: Pusher;
  let size: 'small' | 'big' = 'small';
  let costMs = 0;
  const log: Record<string, number> = {};
  const pops: string[] = [];

  function person(x: number, y: number, rest?: number, layer?: typeof INSIDE | typeof OUTSIDE): Bean {
    return world.add({ x, y, rest: rest ?? rng.range(26, 56), layer, tall: rng.range(0.05, 0.16), pear: rng.range(0.02, 0.06), firm: rng.range(-0.8, 0.8) });
  }

  function setup(n = 12, s: 'small' | 'big' = 'small', seed = 1, lo = 34, hi = 60, queue = 4, doorH = 170): void {
    size = s;
    rng = new Rng(seed);
    world = new SqueezeWorld({ container: bus(s, doorH), groundY: GROUND, minX: -500, maxX: 2420, seed });
    hand = world.addPusher({ radius: 36 });
    const c = world.container!;
    let minX = 1e9, maxX = 0, minY = 1e9, maxY = 0;
    for (let k = 0; k < c.n; k++) {
      minX = Math.min(minX, c.x[k]!);
      maxX = Math.max(maxX, c.x[k]!);
      minY = Math.min(minY, c.y[k]!);
      maxY = Math.max(maxY, c.y[k]!);
    }
    for (let i = 0; i < n; i++) person(rng.range(minX + 60, maxX - 60), rng.range(minY + 60, maxY - 60), rng.range(lo, hi), INSIDE);
    for (let i = 0; i < queue; i++) {
      const r = rng.range(36, 54);
      const b = person(minX - 110 - i * 105, GROUND - r, r, OUTSIDE);
      world.walk(b.id, b.x);
    }
  }

  const bg = new Graphics();
  const g = new Graphics();
  app.scene.addChild(bg, g);
  const paint = (): void => {
    const v = app.visible;
    bg.clear().rect(v.x, GROUND, v.width, v.y + v.height - GROUND).fill(mix(SUNFLOWER, INK, 0.25)).rect(v.x, GROUND - 3, v.width, 6).fill(INK);
  };
  app.events.on('resize', paint);
  paint();

  const pts: number[] = [];
  function drawBean(b: Bean): void {
    const n = traceOutline(b, pts, 3);
    pts.length = n * 2;
    g.poly(pts.slice(), true).fill(COLORS[b.id % COLORS.length]!).stroke({ width: 5.5, color: INK, join: 'round' });
    // Two eyes and a nose, so that up is visible.
    const ux = Math.sin(b.tilt), uy = -Math.cos(b.tilt), rx = -uy, ry = ux;
    const e = b.a * 0.3, up = b.a * 0.26, mx = b.x + b.midX * 0.8, my = b.y + b.midY * 0.8;
    for (const s of [-1, 1]) {
      const px = mx + ux * up + rx * e * s, py = my + uy * up + ry * e * s;
      g.circle(px, py, b.a * (0.1 + 0.07 * b.squeeze)).fill(INK);
    }
    g.circle(mx + ux * up * 0.35, my + uy * up * 0.35, b.a * 0.13).fill(mix(COLORS[b.id % COLORS.length]!, INK, 0.3));
  }

  /** One smooth piece of the wall's middle line. */
  function curve(c: Container, k: number, j: number): void {
    const h = c.thickness / 2;
    const i = (k + c.n - 1) % c.n, l = (j + 1) % c.n;
    const X = (m: number): number => c.x[m]! + c.nx[m]! * h, Y = (m: number): number => c.y[m]! + c.ny[m]! * h;
    g.moveTo(X(k), Y(k)).bezierCurveTo(X(k) + (X(j) - X(i)) / 6, Y(k) + (Y(j) - Y(i)) / 6, X(j) - (X(l) - X(k)) / 6, Y(j) - (Y(l) - Y(k)) / 6, X(j), Y(j));
  }

  function draw(): void {
    g.clear();
    const c = world.container!;
    const shell: number[] = [];
    for (let k = 0; k < c.n; k++) shell.push(c.x[k]!, c.y[k]!);
    // Wheels and tin behind.
    const xa = size === 'small' ? 800 : 780, xb = size === 'small' ? 1360 : 1600;
    for (const x of [xa, xb]) g.circle(x, GROUND - 62, 62).fill(INK).circle(x, GROUND - 62, 26).fill(PAPER);
    g.poly(shell, true).fill(mix(TURQUOISE, INK, c.broken ? 0.35 : 0.72));
    const order = [...world.beans].sort((a, b) => a.layer - b.layer);
    for (const b of order) if (b.layer === INSIDE) drawBean(b);
    if (!c.broken || c.overall > 0) {
      for (const [width, color] of [[22, INK], [10, TOMATO]] as const) {
        for (let k = 0; k < c.n; k++) {
          const j = (k + 1) % c.n;
          if (Math.min(c.solid[k]!, c.solid[j]!) <= 0.4) continue;
          curve(c, k, j);
        }
        g.stroke({ width, color, cap: 'round' });
      }
    }
    for (const b of order) if (b.layer !== INSIDE) drawBean(b);
    for (const o of c.openings) {
      if (o.gap < 4) continue;
      const h = c.thickness / 2;
      g.circle(o.ax + o.nx * h, o.ay + o.ny * h, 13).circle(o.bx + o.nx * h, o.by + o.ny * h, 13).fill(INK);
    }
    if (hand.on) {
      const r = hand.radius;
      g.circle(hand.x, hand.y, r - 4).fill(PAPER).stroke({ width: 7, color: INK });
      g.moveTo(hand.x - r, hand.y).lineTo(hand.x - r - 90, hand.y + 20).stroke({ width: 30, color: INK, cap: 'round' });
    }
    // Pressure bar.
    g.rect(40, 40, 300, 22).fill(PAPER).stroke({ width: 5, color: INK });
    g.rect(43, 43, Math.min(294, world.pressure * 200), 16).fill(TOMATO);
  }

  let held: Bean | null = null;
  let mode: 'grab' | 'hand' = 'grab';
  input.events.on('down', (p) => {
    if (mode === 'hand') {
      hand.place(p.x, p.y);
      return;
    }
    held = world.pick(p.x, p.y, 10) ?? null;
    if (held) world.grab(held.id, p.x, p.y, 2.5);
    else world.impulse(p.x, p.y, 420, 900);
  });
  input.events.on('move', (p) => {
    if (held) world.grab(held.id, p.x, p.y, 2.5);
    if (hand.on && mode === 'hand') hand.moveTo(p.x, p.y);
  });
  input.events.on('up', () => {
    if (held) world.release(held.id);
    held = null;
    if (mode === 'hand') hand.on = false;
  });
  const toggle = (id: string): void => {
    const o = world.container!.opening(id) as Opening;
    world.container!.setOpen(id, o.target > 0.5 ? 0 : 1);
  };
  input.events.on('keydown', ({ code }) => {
    if (code === 'KeyH') mode = mode === 'hand' ? 'grab' : 'hand';
    if (code === 'KeyQ') person(120, GROUND - 60, undefined, OUTSIDE);
    if (code === 'KeyB') world.burst(1);
    if (code === 'KeyM') world.mend();
    if (code === 'KeyD') toggle('door');
    if (code === 'KeyW') toggle('window');
    if (code === 'KeyT') toggle('hatch');
    if (code === 'KeyA') world.breath = 1.1;
    if (code === 'KeyZ') world.breath = 0.9;
    if (code === 'KeyG') world.container!.reshape(bus((size = size === 'small' ? 'big' : 'small')), 0.8);
  });

  clock.onStep((dt) => {
    const t = performance.now();
    world.step(dt);
    costMs += (performance.now() - t - costMs) * 0.02;
    world.drain((e) => {
      log[e.kind] = (log[e.kind] ?? 0) + 1;
      if (e.kind === 'pop' || e.kind === 'stuck') pops.push(`${e.kind} ${e.opening} ${e.inward ? 'in' : 'out'} ${e.force.toFixed(2)}`);
    });
  });
  clock.onFrame(draw);

  hook.register('squeeze', () => ({
    n: world.beans.length, inside: world.count(INSIDE), fill: world.fill, pressure: world.pressure, costMs, log, pops,
    queue: world.beans.filter((b) => b.layer === OUTSIDE).map((b) => ({ id: b.id, x: b.x, y: b.y, a: b.a })),
    openings: world.container!.openings.map((o) => ({ id: o.id, guest: o.guest, through: o.through, strain: o.strain, gap: o.gap, x: o.cx, y: o.cy })),
    hand: { x: hand.x, y: hand.y, load: hand.load },
    maxSpeed: Math.max(0, ...world.beans.map((b) => Math.hypot(b.vx, b.vy))),
  }));
  hook.action('setup', (...a: Parameters<typeof setup>) => setup(...a));
  hook.action('breath', (x: number) => (world.breath = x));
  hook.action('burst', (s: number) => world.burst(s));
  hook.action('mend', () => world.mend());
  hook.action('open', (id: string, x: number) => world.container!.setOpen(id, x));
  hook.action('impulse', (x: number, y: number, r: number, f: number) => world.impulse(x, y, r, f));
  hook.action('hand', (x: number, y: number, on: boolean, force = 1.5, only = -1) => {
    hand.force = force;
    hand.only = only;
    if (on && !hand.on) hand.place(x, y);
    hand.on = on;
    hand.moveTo(x, y);
  });
  hook.action('grab', (id: number, x: number, y: number, f: number) => world.grab(id, x, y, f));
  hook.action('release', (id: number) => world.release(id));
  hook.action('pop', (id: number, o: string, v: number) => world.pop(id, o, v));
  hook.action('reshape', (s: 'small' | 'big') => {
    size = s;
    world.container!.reshape(bus(s), 0.8);
  });
  hook.action('resize', (id: number, r: number) => world.resize(id, r));
  hook.action('person', (x: number, y: number, r: number) => person(x, y, r).id);
  hook.action('tune', (t: object) => Object.assign(world.tuning, t));
  setup();
  markReady();
}

void main();
