import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Flesh } from './flesh.ts';
import { COLS, Floor, NC, NODES, NR, ROWS } from './floor.ts';
import { paintGiants, PICTURES, SHEET } from './giants.ts';
import { LOOKS, looks, rowOf } from './looks.ts';
import { Net, STRIDE } from './net.ts';
import { heightOf, sway } from './order.ts';
import { showFor, shownBy } from './show.ts';

/** The inside of a bus with round corners of radius r, whose roof and rear wall bulge. The corner beside the cab is the hard part. */
function bus(w: number, h: number, bulge = 0, r = 60): number[] {
  const o: number[] = [];
  const line = (x0: number, y0: number, x1: number, y1: number, bx: number, by: number): void => {
    for (let i = 0; i < 16; i++) {
      const b = Math.sin((i / 16) * Math.PI);
      o.push(x0 + ((x1 - x0) * i) / 16 + bx * b, y0 + ((y1 - y0) * i) / 16 + by * b);
    }
  };
  const bend = (cx: number, cy: number, from: number): void => {
    for (let i = 0; i < 8; i++) o.push(cx + r * Math.cos(from + (i / 8) * (Math.PI / 2)), cy + r * Math.sin(from + (i / 8) * (Math.PI / 2)));
  };
  line(-w, -r, -w, r - h, -bulge * 0.2, 0);
  bend(r - w, r - h, Math.PI);
  line(r - w, -h, -r, -h, 0, -bulge);
  bend(-r, r - h, -Math.PI / 2);
  line(0, r - h, 0, -r, bulge * 0.12, 0);
  bend(-r, -r, 0);
  line(-r, 0, r - w, 0, 0, bulge * 0.3);
  bend(r - w, -r, Math.PI / 2);
  return o;
}
const egg = (w: number, h: number): number[] => Array.from({ length: 192 }, (_, i) => (i % 2 ? (h / 2) * Math.sin(((i >> 1) / 96) * Math.PI * 2) - h / 2 : (w / 2) * Math.cos(((i >> 1) / 96) * Math.PI * 2) - w / 2));
const SHAPES: [string, number[]][] = [['bus', bus(980, 600)], ['strained bus', bus(1010, 620, 60, 76)], ['long bus', bus(1400, 520, 90)], ['egg', egg(1000, 640)]];
const feel = new Float32Array(NODES * 4);
function net(outline: number[], n: number, door: 'left' | 'right' = 'left'): Net {
  const c = new Net();
  c.n = n;
  c.floor.set(outline, n, door);
  c.lay();
  c.write(feel);
  c.sit();
  return c;
}
/** Triangles that are inside out: whoever lives there is not seen. The net itself lies still, so it is about who is seen at its corners. */
function folds(c: Net): number {
  const { s: px, t: py } = c;
  const sign = Math.sign(px[COLS]! - px[0]!);
  let sum = 0;
  for (let j = 0; j < ROWS; j++) for (let i = 1; i < COLS - 1; i++) {
    const o = j * NC + i;
    for (const [a, b, d] of [[o, o + 1, o + NC], [o + 1, o + NC + 1, o + NC]] as const) {
      if (((px[b]! - px[a]!) * (py[d]! - py[a]!) - (px[d]! - px[a]!) * (py[b]! - py[a]!)) * sign <= 0) sum++;
    }
  }
  return sum;
}

test('everybody aboard is in the picture, exactly', () => {
  for (const [name, outline] of SHAPES) for (const n of [1, 2, 150, 1000, 54_321]) {
    const c = net(outline, n).census();
    assert.equal(c.seen, n, `${name}, ${n} aboard: ${c.missing.length} missing, such as ${c.missing.slice(0, 5)}`);
  }
});

test('a million people are a million people', () => {
  const c = net(SHAPES[1]![1], 1_000_000).census();
  assert.equal(c.seen, 1_000_000, `missing: ${c.missing.slice(0, 9)}`);
});

test('nobody is lost in a shove, nor while the bus brakes', () => {
  for (const [name, outline] of SHAPES) {
    const c = net(outline, 20_000);
    const flesh = new Flesh(c);
    flesh.impulse(-950, -300, 2600, 0, 110);
    for (let f = 0; f < 60; f++) {
      flesh.step(1 / 60, f > 30 ? 2500 : 0, 0, null);
      c.lay();
      assert.equal(folds(c), 0, `${name}: the net is folded in frame ${f}`);
      if (f % 12 !== 3) continue;
      c.write(feel);
      c.sit();
      assert.equal(c.census().seen, 20_000, `${name}, frame ${f}`);
    }
  }
});

// A wrong step once went from mesh to mesh through the whole bus, and the census did not notice.
test('steps to the neighbours are true everywhere, also where people are pressed flat', () => {
  for (const n of [150, 20_000, 1_000_000]) {
    const c = net(SHAPES[1]![1], n);
    const flesh = new Flesh(c);
    flesh.impulse(-950, -300, 2600, 0, 110);
    for (let f = 0; f < 40; f++) {
      flesh.step(1 / 60, 0, 0, null);
      c.lay();
      c.write(feel);
      for (let j = 0; j < ROWS; j++) for (let i = 1; i < NC; i++) {
        const w = (j * NC + i) * STRIDE;
        const [ka, kb, ta, tb] = [c.out[w + 12]!, c.out[w + 13]!, c.out[w + 14]!, c.out[w + 15]!];
        const off = (k: number, t: number): number => Math.abs(k * 0.6180339887498949 - t - Math.round(k * 0.6180339887498949 - t));
        assert.ok(off(ka, ta) < 1e-3 && off(kb, tb) < 1e-3 && Math.abs(Math.abs(ka * tb - kb * ta) - 1) < 1e-2, `n ${n}, frame ${f}, mesh ${i}/${j}: ${ka} ${ta} ${kb} ${tb}`);
      }
    }
  }
});

test('the net has room for everybody in buses of every size', () => {
  for (const [w, h] of [[400, 330], [600, 700], [980, 600], [1400, 800]] as const) for (const bulge of [0, 30, 70, 110]) {
    assert.equal(folds(net(bus(w, h, bulge), 1_000_000)), 0, `${w} x ${h}, bulge ${bulge}`);
  }
});

test('one more passenger: nobody jumps, and the new one comes in at the door', () => {
  for (const [n, door] of [[300, 'left'], [5000, 'left'], [5000, 'right']] as const) {
    const [a, b] = [net(SHAPES[0]![1], n, door), net(SHAPES[0]![1], n + 1, door)];
    const [p, q] = [{ x: 0, y: 0, size: 0 }, { x: 0, y: 0, size: 0 }];
    let most = 0;
    for (let k = 0; k < n; k++) {
      a.place(k, p);
      b.place(k, q);
      most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y) / p.size);
    }
    assert.ok(most < 0.3, `somebody moved by ${most.toFixed(2)} of their size`);
    b.place(n, q);
    assert.ok(door === 'left' ? q.x < -980 + q.size * 1.5 : q.x > -q.size * 1.5, `the new one stands at ${q.x}`);
  }
  assert.ok(Math.abs(heightOf(999_999) - 0.76) < 1e-6, 'the driver, the millionth, gets in at the door');
});

test('people make room for a bubble and for a bean, and all of them are still there', () => {
  // In the middle, at a wall, half in the wall, larger than half of the bus, and one across another.
  for (const holes of [[[-500, -300, 60]], [[-935, -250, 45]], [[-500, -575, 40]], [[-600, -310, 230], [-420, -300, 150]], [[-300, -280, 180], [-300, -280, 60], [-700, 0, 90]]] as const) {
    const c = net(SHAPES[0]![1], 5000);
    c.dig(holes.map(([x, y, r]) => ({ x, y, r })), []);
    c.lay();
    c.write(feel);
    c.sit();
    assert.equal(c.seated, true);
    assert.equal(c.census().seen, 5000, `${holes}`);
    const p = { x: 0, y: 0, size: 0 };
    for (let k = 0; k < 5000; k++) for (const [x, y, r] of holes) assert.ok(Math.hypot(c.place(k, p).x - x, p.y - y) > r - 0.01, `${k} stands in the hole`);
  }
});

test('a bubble that is just beginning moves nobody, whoever gives out the seats', () => {
  for (const n of [3000, 9000]) {
    const [a, b] = [net(SHAPES[1]![1], n), net(SHAPES[1]![1], n)];
    b.dig([{ x: -500, y: -300, r: 0.6 }], []);
    b.lay();
    b.write(feel);
    b.sit();
    assert.equal(b.seated, true);
    const [p, q] = [{ x: 0, y: 0, size: 0 }, { x: 0, y: 0, size: 0 }];
    let most = 0;
    for (let k = 0; k < n; k++) most = Math.max(most, Math.hypot(a.place(k, p).x - b.place(k, q).x, p.y - q.y) / p.size);
    assert.ok(most < 0.2, `${n} people: somebody moved by ${most.toFixed(2)} of their size`);
  }
});

test('a shove walks through the bus, and dies away', () => {
  const c = net(SHAPES[0]![1], 1000);
  const flesh = new Flesh(c);
  flesh.cell = Math.sqrt(c.floor.area / c.n);
  flesh.impulse(-940, -300, 1500, 0, 90);
  const row = (NR >> 1) * NC;
  const top = [0, 0];
  const peak = [0, 0];
  for (let f = 0; f < 60; f++) {
    flesh.step(1 / 60, 0, 0, null);
    for (const [q, i] of [[0, 12], [1, 34]] as const) {
      const far = Math.abs(c.ux[row + i]!);
      if (far > peak[q]!) peak[q] = far, top[q] = f + 1;
    }
  }
  assert.ok(top[0]! > 0 && top[1]! > top[0]!, `arrives at the rear in frame ${top[0]}, at the front in frame ${top[1]}`);
  // Nodes along the roof that nothing drew back once drifted away for hundreds of units, and tore their neighbours apart.
  const most = (): number => Math.max(...c.ux.map(Math.abs), ...c.uy.map(Math.abs));
  for (let f = 0; f < 180; f++) flesh.step(1 / 60, 0, 0, null);
  assert.ok(most() < 3, `after four seconds still ${most()}`);
  for (let f = 0; f < 600; f++) flesh.step(1 / 60, 0, 0, null);
  assert.ok(most() < 0.1, `it never comes to rest: ${most()}`);
});

test('everybody has a look, the same one every time', () => {
  assert.equal(looks().length, LOOKS);
  const used = new Set<number>();
  for (let k = 0; k < 1_000_000; k += 7) {
    const r = rowOf(k);
    assert.ok(r >= 0 && r < LOOKS);
    used.add(r);
  }
  assert.ok(used.size > LOOKS * 0.98, `only ${used.size} looks are used`);
  // A crowd in many colours: no colour of hat is worn by more than a quarter, and few have none.
  const hats = new Map<number, number>();
  for (const l of looks()) hats.set(l.hat?.a ?? -1, (hats.get(l.hat?.a ?? -1) ?? 0) + 1);
  assert.ok(Math.max(...hats.values()) < LOOKS / 4, JSON.stringify([...hats]));
});

test('the wave that bends the rows carries nobody past a neighbour, and nobody through a wall', () => {
  const [a, b, c] = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  for (let x = 0; x < 40; x += 0.37) for (let y = 0; y < 25; y += 0.31) {
    sway(x, y, 40, 25, a), sway(x + 0.01, y, 40, 25, b), sway(x, y + 0.01, 40, 25, c);
    const det = (1 + (b.x - a.x) * 100) * (1 + (c.y - a.y) * 100) - (b.y - a.y) * (c.x - a.x) * 1e4;
    assert.ok(det > 0.15, `${x}, ${y}: ${det}`);
    if (y === 0 || x === 0) assert.ok(a.x === 0 && a.y === 0);
  }
});

test('the giants are as large by the cab as at the door, and there are more of them the more people there are', () => {
  const sheet = new Uint8Array(SHEET * SHEET * 4);
  for (const _ of paintGiants(sheet, null)) void _;
  const lone = { which: 0, next: 0, share: 0 };
  assert.equal(showFor(150, lone).share, 0, 'a hundred and fifty people hold up nothing');
  let before = 0;
  for (let n = 300; n < 1e6; n *= 1.1) {
    const { share } = showFor(n, lone);
    assert.ok(share >= before && share < before + 0.15, `it grows step by step: ${share} at ${n}`);
    before = share;
  }
  // Dark lines between giants, counted along a row through the bus: as many in the front half as in the rear half.
  const [x0, y0, W, H] = PICTURES[2].at;
  const halves = [0, 0];
  for (const v of [0.2, 0.35, 0.5, 0.65, 0.8]) for (let x = 1; x < W; x++) {
    const dark = (i: number): boolean => sheet[((y0 + Math.floor(v * H)) * SHEET + x0 + i) * 4]! < 60;
    if (dark(x) && !dark(x - 1)) halves[x < W / 2 ? 0 : 1]!++;
  }
  assert.ok(Math.abs(halves[0]! / halves[1]! - 1) < 0.35, `${halves}`);
  // One more passenger changes the colour of hardly anybody.
  showFor(20_000, lone);
  let changed = 0;
  for (let k = 0; k < 20_000; k++) if (shownBy(sheet, k, 20_000, 'left', lone) !== shownBy(sheet, k, 20_001, 'left', lone)) changed++;
  assert.ok(changed < 60, `${changed} of 20,000 change their hats for one passenger`);
});

test('a floor knows its own size', () => {
  const f = new Floor();
  f.set(bus(1000, 600, 0, 40), 500);
  assert.ok(Math.abs(f.area / (1000 * 600 - (4 - Math.PI) * 1600) - 1) < 0.01, String(f.area));
});

test('the pictures are painted all over for buses of any shape', () => {
  for (const shape of [0.9, 1.63, 4]) {
    const sheet = new Uint8Array(SHEET * SHEET * 4);
    for (const _ of paintGiants(sheet, null, shape)) void _;
    for (const { at: [x0, y0, W, H] } of PICTURES) for (let part = 0; part < 8; part++) {
      let bright = 0;
      let all = 0;
      for (let y = 0; y < H; y += 3) for (let x = Math.floor((part * W) / 8); x < ((part + 1) * W) / 8; x += 3, all++) {
        const o = ((y0 + y) * SHEET + x0 + x) * 4;
        if (Math.max(sheet[o]!, sheet[o + 1]!, sheet[o + 2]!) > 100) bright++;
      }
      assert.ok(bright / all > 0.45, `shape ${shape}, part ${part}: ${(bright / all).toFixed(2)}`);
    }
  }
});
