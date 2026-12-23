// The diner built: every wall, booth, lamp and pie of the plan (diner.ts) as geometry, in the room's own axes (a
// along it, y up, w toward the window), for room.ts to draw into the game's textures once. It is seen out of focus
// and from the middle of the room only, so it is modelled as a stage set is: what a lens would blur away is not
// here, and what faces away from the donut is left out. No three.js, no picture, no word that could be read.

import { COUNTER, COVE, LAMP, LAMPS, NEON, PAINT, PLATE, SHELL, SKYLIGHT, THINGS, UNDER, WINDOW, type ThingId } from './diner.ts';
import { RoomBuilder } from './roombuilder.ts';

const S = SHELL;
/** The counter tops, sills and shelves the small things stand on sit at these heights. */
const TABLE = -150;

const box = (id: ThingId): readonly [number, number, number, number, number, number] => THINGS[id].box;

/** How open a wall lies at height y: darker under the ceiling's corner and toward the floor. */
const wallOpen = (y: number): number => 1 - 0.34 * Math.exp((y - S.ceiling) / 190) - 0.5 * Math.exp((S.floor - y) / 420);

/** Walls, floor and ceiling. */
function shell(b: RoomBuilder): void {
  // a wall's sheet between two heights, in a plane of w (or of a)
  const acrossW = (w: number, a0: number, a1: number, y0: number, y1: number): void => {
    const n = Math.max(1, Math.round(Math.abs(a1 - a0) / 500));
    const m = Math.max(1, Math.round((y1 - y0) / 220));
    b.sheet([a0, y0, w], [a1 - a0, 0, 0], [0, y1 - y0, 0], n, m, (s, t) => {
      const a = a0 + (a1 - a0) * s;
      const corner = 0.25 * (Math.exp((S.a0 - a) / 260) + Math.exp((a - S.a1) / 260));
      return wallOpen(y0 + (y1 - y0) * t) - corner;
    });
  };
  const acrossA = (a: number, w0: number, w1: number, y0: number, y1: number): void => {
    const n = Math.max(1, Math.round(Math.abs(w1 - w0) / 500));
    const m = Math.max(1, Math.round((y1 - y0) / 220));
    b.sheet([a, y0, w0], [0, 0, w1 - w0], [0, y1 - y0, 0], n, m, (s, t) => {
      const w = w0 + (w1 - w0) * s;
      const corner = 0.25 * (Math.exp((S.w0 - w) / 260) + Math.exp((w - S.w1) / 260));
      return wallOpen(y0 + (y1 - y0) * t) - corner;
    });
  };
  const RAIL = 150;
  // the window wall, round its three panes
  const W = WINDOW;
  const left = W.panes[0] + W.half;
  const right = W.panes[2] - W.half;
  b.of(PAINT.wall);
  acrossW(S.w1, left, S.a1, RAIL, S.ceiling);
  acrossW(S.w1, S.a0, right, RAIL, S.ceiling);
  acrossW(S.w1, right, left, W.head, S.ceiling);
  for (let i = 0; i + 1 < W.panes.length; i++) acrossW(S.w1, W.panes[i + 1] + W.half, W.panes[i] - W.half, W.sill, W.head);
  b.of(PAINT.wainscot, 'gloss', 0.35);
  acrossW(S.w1, S.a0, S.a1, S.floor, Math.min(RAIL, W.sill));
  acrossW(S.w1, left, S.a1, W.sill, RAIL);
  acrossW(S.w1, S.a0, right, W.sill, RAIL);
  // the back wall, round the kitchen's window: tiles to a band, paint above
  const o = box('orderWindow');
  b.of(PAINT.tile, 'gloss', 0.5);
  acrossW(S.w0, S.a0, o[0], S.floor, 900);
  acrossW(S.w0, o[1], S.a1, S.floor, 900);
  acrossW(S.w0, o[0], o[1], S.floor, o[2]);
  acrossW(S.w0, o[0], o[1], o[3], 900);
  b.of(PAINT.wall);
  acrossW(S.w0, S.a0, S.a1, 900, S.ceiling);
  // the ends
  const d = box('door');
  acrossA(S.a1, S.w0, d[4], RAIL, S.ceiling);
  acrossA(S.a1, d[5], S.w1, RAIL, S.ceiling);
  acrossA(S.a1, d[4], d[5], d[3], S.ceiling);
  acrossA(S.a0, S.w0, S.w1, RAIL, S.ceiling);
  b.of(PAINT.wainscot, 'gloss', 0.35);
  acrossA(S.a1, S.w0, d[4], S.floor, RAIL);
  acrossA(S.a1, d[5], S.w1, S.floor, RAIL);
  acrossA(S.a0, S.w0, S.w1, S.floor, RAIL);
  // a rail along the top of the wainscot, a band of two-coloured tiles over it, and a moulding under the ceiling
  b.of(PAINT.chrome, 'chrome').open(1);
  b.box(left, S.a1, RAIL - 14, RAIL + 22, S.w1 - 34, S.w1);
  b.box(S.a0, right, RAIL - 14, RAIL + 22, S.w1 - 34, S.w1);
  b.box(S.a1 - 34, S.a1, RAIL - 14, RAIL + 22, S.w0, d[4]);
  b.box(S.a1 - 34, S.a1, RAIL - 14, RAIL + 22, d[5], S.w1);
  b.box(S.a0, S.a0 + 34, RAIL - 14, RAIL + 22, S.w0, S.w1);
  const check = (n: number, put: (i: number, row: number) => void): void => {
    for (let i = 0; i < n; i++) for (let row = 0; row < 2; row++) if ((i + row) % 2 === 0) put(i, row);
  };
  const SQ = 105;
  b.of(PAINT.check, 'gloss', 0.4).open(0.95);
  check(Math.floor((S.w1 - S.w0) / SQ), (i, row) => {
    const w = S.w0 + i * SQ;
    const y = RAIL + 40 + row * SQ;
    b.quad([S.a0 + 4, y, w + SQ], [S.a0 + 4, y, w], [S.a0 + 4, y + SQ, w], [S.a0 + 4, y + SQ, w + SQ]);
    if (w > d[5] || w + SQ < d[4]) b.quad([S.a1 - 4, y, w], [S.a1 - 4, y, w + SQ], [S.a1 - 4, y + SQ, w + SQ], [S.a1 - 4, y + SQ, w]);
  });
  check(Math.floor((right - S.a0) / SQ), (i, row) => {
    const a = S.a0 + i * SQ;
    const y = RAIL + 40 + row * SQ;
    b.quad([a, y, S.w1 - 4], [a + SQ, y, S.w1 - 4], [a + SQ, y + SQ, S.w1 - 4], [a, y + SQ, S.w1 - 4]);
  });
  // the back bar's tiles end in a rose band
  b.of(PAINT.band, 'gloss', 0.5);
  b.box(S.a0, o[0] - 60, 900, 960, S.w0, S.w0 + 12, 'w');
  b.box(o[1] + 60, S.a1, 900, 960, S.w0, S.w0 + 12, 'w');
  b.of(PAINT.beam).open(0.8);
  b.box(S.a0, S.a1, S.ceiling - 110, S.ceiling, S.w1 - 80, S.w1, 'WY');
  b.box(S.a0, S.a1, S.ceiling - 110, S.ceiling, S.w0, S.w0 + 80, 'wY');
  b.box(S.a1 - 80, S.a1, S.ceiling - 110, S.ceiling, S.w0, S.w1, 'AY');
  b.box(S.a0, S.a0 + 80, S.ceiling - 110, S.ceiling, S.w0, S.w1, 'aY');
  // the cornice with the neon on it (room.ts, coves)
  const lip = COVE.off + 60;
  b.of(PAINT.frame, 'gloss', 0.3).open(0.9);
  b.box(S.a0, S.a1, COVE.y - 90, COVE.y - 40, S.w0, S.w0 + lip, 'w');
  b.box(S.a1 - lip, S.a1, COVE.y - 90, COVE.y - 40, S.w0, S.w1, 'A');
  b.box(S.a0, S.a0 + lip, COVE.y - 90, COVE.y - 40, S.w0, S.w1, 'a');
  // the ceiling: pressed panels between beams across the room, midway between the pendants
  b.of(PAINT.ceiling);
  b.sheet([S.a0, S.ceiling, S.w0], [S.a1 - S.a0, 0, 0], [0, 0, S.w1 - S.w0], 21, 11, (s, t) => 1 - 0.3 * (Math.exp(-s * 21) + Math.exp((s - 1) * 21) + Math.exp(-t * 11) + Math.exp((t - 1) * 11)));
  b.of(PAINT.beam).open(0.9);
  for (let k = -4; k <= 3; k++) {
    const a = LAMPS[0][0] + (k + 4.5) * 1250;
    b.box(a - 75, a + 75, S.ceiling - 120, S.ceiling, S.w0, S.w1, 'wWY');
  }
  b.of(PAINT.ceiling).open(0.86);
  const PANEL = 312.5;
  for (let i = 0; i < 33; i++) {
    const a = LAMPS[0][0] - 1250 + i * PANEL;
    if (a < S.a0 || a > S.a1) continue;
    b.box(a - 9, a + 9, S.ceiling - 16, S.ceiling, S.w0, S.w1, 'wWY');
  }
  for (let i = 1; i < 17; i++) {
    const w = S.w0 + i * PANEL;
    b.box(S.a0, S.a1, S.ceiling - 16, S.ceiling, w - 9, w + 9, 'aAY');
  }
  // the skylights, each pane in a cream frame with a bar across
  for (let k = 0; k < 8; k++) {
    const a = LAMPS[k][0];
    for (const [w0, w1] of SKYLIGHT.rows) {
      const h = SKYLIGHT.half;
      const f = SKYLIGHT.bar;
      const y = S.ceiling - 20;
      b.of('#FFFFFF', 'sky', 2).open(1);
      b.quad([a - h, y, w0], [a + h, y, w0], [a + h, y, w1], [a - h, y, w1]);
      b.of(PAINT.frame, 'gloss', 0.4).open(1);
      b.box(a - h - f, a - h, y - 44, y + 20, w0 - f, w1 + f, 'Y');
      b.box(a + h, a + h + f, y - 44, y + 20, w0 - f, w1 + f, 'Y');
      b.box(a - h, a + h, y - 44, y + 20, w0 - f, w0, 'aAY');
      b.box(a - h, a + h, y - 44, y + 20, w1, w1 + f, 'aAY');
      b.box(a - h, a + h, y - 26, y + 20, (w0 + w1 - f) / 2, (w0 + w1 + f) / 2, 'aAY');
    }
  }
  b.of(PAINT.floorTile).open(0.5);
  b.quad([S.a0, S.floor, S.w0], [S.a0, S.floor, S.w1], [S.a1, S.floor, S.w1], [S.a1, S.floor, S.w0]);
}

/** The pendant lamps: a cord, a cherry shade white inside, and the lit bowl. */
function lamps(b: RoomBuilder): void {
  for (const [a, y, w] of LAMPS) {
    b.of('#7A6250').open(0.9);
    b.bar([a, y + LAMP.tall, w], [a, S.ceiling, w], 7, 7, 6);
    b.can(a, S.ceiling - 34, w, 70, 34, 16);
    b.push().at(a, y, w);
    // the shade, outside and in
    const r = LAMP.shade;
    const t = LAMP.tall;
    b.of(PAINT.shade, 'gloss', 0.8);
    b.lathe([[r, 0], [r * 0.985, 26], [r * 0.9, 74], [r * 0.72, 118], [r * 0.46, 150], [r * 0.27, 170], [r * 0.24, t], [0, t]], 28);
    b.of(PAINT.chrome, 'chrome');
    b.ring(0, 2, 0, r, 7, 28);
    b.of('#FFF6E4', 'lamp', 0.17);
    b.lathe([[r * 0.97, 4], [r * 0.86, 74], [r * 0.68, 114], [r * 0.4, 146], [0, 150]], 24);
    b.of('#FFF1D0', 'lamp', 1);
    b.ball(0, 0, 0, LAMP.bowl, LAMP.bowl * 0.86, LAMP.bowl, 22, 12);
    b.pop();
  }
}

/**
 * What is underneath, for what looks down in a reflection: the plate and the counter near it, shaded as they lie
 * under the donut (seen from above the backdrop draws both itself, backdrop.ts, and the stools round the counter).
 */
function counter(b: RoomBuilder): void {
  const ring = (r0: number, r1: number, open: number): void => void b.open(open).disc(0, S.top, 0, r1, 48, r0);
  /** The colour, k as bright. */
  const shaded = (hex: string, k: number): string => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');
  b.of(shaded('#FAFAF7', UNDER), 'gloss', 0.5);
  ring(0, 90, 0.7);
  ring(90, 240, 0.45);
  ring(240, PLATE, 0.75);
  b.of(shaded(PAINT.counter, UNDER), 'gloss', 0.5);
  ring(PLATE, PLATE + 50, 0.72);
  ring(PLATE + 50, COUNTER.under, 1);
}

/** The window: frames, the striped awning outside, the neon donut. */
function frontWindow(b: RoomBuilder): void {
  const W = WINDOW;
  const f = W.frame;
  for (const a of W.panes) {
    const a0 = a - W.half;
    const a1 = a + W.half;
    b.of(PAINT.frame, 'gloss', 0.4).open(0.95);
    b.box(a0, a0 + f, W.sill, W.head, S.w1 - 40, S.w1 + 110);
    b.box(a1 - f, a1, W.sill, W.head, S.w1 - 40, S.w1 + 110);
    b.box(a0, a1, W.head - f, W.head, S.w1 - 40, S.w1 + 110);
    b.box(a0, a1, W.sill, W.sill + f, S.w1 - 40, S.w1 + 110);
  }
  b.of(PAINT.frame, 'gloss', 0.4).open(1);
  b.box(W.panes[2] - W.half - 60, W.panes[0] + W.half + 60, W.sill - 26, W.sill + 10, S.w1 - 130, S.w1 + 40);
  // the awning's scalloped edge hangs into the top of the view
  const left = W.panes[0] + W.half + 140;
  const n = 24;
  const step = (2 * left) / n;
  for (let i = 0; i < n; i++) {
    const a0 = -left + i * step;
    b.of(i % 2 ? '#F1E2D0' : '#D9958A', 'street', 0.9).open(1);
    const w = 4100;
    b.quad([a0, 1400, w], [a0 + step, 1400, w], [a0 + step, 1290, w], [a0, 1290, w]);
    b.push().at(a0 + step / 2, 1290, w).turn(0, Math.PI / 2).disc(0, 0, 0, step / 2, 10, 0, Math.PI, 0).pop();
    b.quad([a0, 1400, w], [a0 + step, 1400, w], [a0 + step, 2300, S.w1 + 200], [a0, 2300, S.w1 + 200]);
  }
  // the neon: an iced donut, its sprinkles, and a bar under it
  const N = NEON;
  const circle = (r: number, wave: number, waves: number): [number, number, number][] => {
    const pts: [number, number, number][] = [];
    const steps = waves ? waves * 8 : 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const q = r + wave * Math.sin(t * waves + 0.6);
      pts.push([N.a + Math.cos(t) * q, N.y + Math.sin(t) * q, N.w]);
    }
    return pts;
  };
  b.of(PAINT.goldTube, 'neon', 0.62).open(1);
  b.tube(circle(N.ring, 0, 0), N.tube, 6);
  b.of(PAINT.pinkTube, 'neon', 1);
  b.tube(circle(N.icing, 13, 9), N.tube, 6);
  b.tube(circle(N.hole, 0, 0), N.tube, 6);
  for (let i = 0; i < 8; i++) {
    const t = 0.3 + (i / 8) * Math.PI * 2;
    const mid = 142 + (i % 2) * 18;
    const v = t * 2 + i * 1.7;
    const l = 25;
    const x = N.a + Math.cos(t) * mid;
    const y = N.y + Math.sin(t) * mid;
    b.of([PAINT.aquaTube, PAINT.goldTube, '#FFFFFF'][i % 3], 'neon', 0.9);
    b.bar([x - Math.cos(v) * l, y - Math.sin(v) * l, N.w], [x + Math.cos(v) * l, y + Math.sin(v) * l, N.w], 11, 11, 6, true);
  }
  b.of(PAINT.aquaTube, 'neon', 1);
  b.bar([N.a - N.bar, N.barY, N.w], [N.a + N.bar, N.barY, N.w], N.tube, N.tube, 8, true);
}

/** The street outside: the sky, a row of shops, a tree, a lamp post and a parked car. */
function street(b: RoomBuilder): void {
  const FAR = 21000;
  b.open(1);
  b.of('#FFFFFF', 'sky', 1);
  b.quad([-30000, -2000, FAR], [30000, -2000, FAR], [30000, 16000, FAR], [-30000, 16000, FAR]);
  // the same sky behind the door at the end of the room
  b.quad([16000, -2000, -9000], [16000, -2000, 14000], [16000, 12000, 14000], [16000, 12000, -9000]);
  const G = -500;
  b.of('#B9AFA6', 'street', 1);
  b.quad([-30000, G, 3200], [30000, G, 3200], [30000, G, FAR], [-30000, G, FAR]);
  // the shops across the street
  const shops: [number, number, number, string, string][] = [
    // from a, to a, height, wall, awning
    [-13500, -9300, 3500, '#CDA48C', '#7FB0A8'],
    [-9300, -5900, 2700, '#EBD9B4', '#D98A84'],
    [-5900, -2300, 3900, '#C4917F', '#F1E4CB'],
    [-2300, 900, 2500, '#A6C2B8', '#EBD08C'],
    [900, 4300, 3300, '#E6B9A4', '#7FAFA6'],
    [4300, 7900, 2600, '#F0DFC0', '#D98A84'],
    [7900, 12500, 3700, '#B98F7C', '#F1E4CB'],
  ];
  const W = 14500;
  for (const [a0, a1, h, wall, awning] of shops) {
    b.of(wall, 'street', 0.85);
    b.box(a0, a1, G, h, W, W + 1500, 'yW');
    b.of('#F6EDDD', 'street', 1);
    b.box(a0 - 60, a1 + 60, h, h + 170, W - 130, W + 100, 'yW');
    // the shop's window with its light, and the awning over it
    b.of('#5F7C86', 'street', 0.8);
    b.quad([a0 + 400, G + 500, W - 30], [a1 - 400, G + 500, W - 30], [a1 - 400, 1150, W - 30], [a0 + 400, 1150, W - 30]);
    b.of('#FFC77E', 'dusk', 2.6);
    b.quad([a0 + 500, G + 560, W - 60], [a1 - 500, G + 560, W - 60], [a1 - 500, 1080, W - 60], [a0 + 500, 1080, W - 60]);
    const n = Math.round((a1 - a0 - 400) / 300);
    const st = (a1 - a0 - 400) / n;
    for (let i = 0; i < n; i++) {
      b.of(i % 2 ? '#F3E8D8' : awning, 'street', 0.95);
      const x = a0 + 200 + i * st;
      b.quad([x, 1100, W - 1100], [x + st, 1100, W - 1100], [x + st, 1650, W - 40], [x, 1650, W - 40]);
      b.quad([x, 960, W - 1100], [x + st, 960, W - 1100], [x + st, 1100, W - 1100], [x, 1100, W - 1100]);
    }
    // the windows upstairs
    if (h > 3000) {
      const m = Math.max(2, Math.round((a1 - a0) / 1300));
      for (let i = 0; i < m; i++) {
        const c = a0 + ((i + 0.5) / m) * (a1 - a0);
        b.of('#F6EDDD', 'street', 1);
        b.box(c - 330, c + 330, 2080, h - 420, W - 60, W, 'W');
        b.of('#7E98A3', 'street', 0.8);
        b.quad([c - 270, 2140, W - 80], [c + 270, 2140, W - 80], [c + 270, h - 480, W - 80], [c - 270, h - 480, W - 80]);
        if ((i + Math.round(a0 / 100)) % 3 !== 0) {
          b.of('#FFCF8C', 'dusk', 3.2);
          b.quad([c - 250, 2160, W - 100], [c + 250, 2160, W - 100], [c + 250, h - 500, W - 100], [c - 250, h - 500, W - 100]);
        }
      }
    }
  }
  // behind the door: a wall of the house next door
  b.of('#DDB08E', 'street', 0.95);
  b.box(12500, 14000, G, 2100, -3000, 9000, 'yA');
  b.of('#F6EDDD', 'street', 1);
  b.box(12400, 12600, 2100, 2260, -3000, 9000, 'yA');
  b.of('#FFC77E', 'dusk', 2.2);
  b.quad([12480, 400, 2600], [12480, 400, 4200], [12480, 1300, 4200], [12480, 1300, 2600]);
  // a tree at the kerb on the right
  b.of('#7A5B45', 'street', 0.8);
  b.bar([-3700, G, 9800], [-3600, 2000, 9800], 150, 110, 8);
  for (const [x, y, z, r, c] of [
    [-3600, 2900, 9800, 1150, '#7DAA5E'],
    [-4500, 2450, 9700, 820, '#6F9C55'],
    [-2850, 2400, 9900, 780, '#8AB768'],
    [-3900, 3500, 9900, 700, '#93BE70'],
  ] as const) {
    b.of(c, 'street', 0.95);
    b.ball(x, y, z, r, r * 0.8, r, 14, 8);
  }
  // street lamps
  for (const [x, z] of [[2450, 8800], [-1500, 12200], [-6700, 9000]] as const) {
    b.of('#4C5A58', 'street', 0.8);
    b.bar([x, G, z], [x, 1950, z], 42, 30, 8);
    b.of('#E9EEF0', 'street', 1.2);
    b.ball(x, 2080, z, 150, 165, 150, 12, 8);
    b.of('#FFD9A0', 'dusk', 26);
    b.ball(x, 2080, z, 158, 172, 158, 12, 8);
  }
  car(b, 900, G, 6900);
}

/** A parked car of the nineteen-fifties, seen from its side: its nose toward -a. */
function car(b: RoomBuilder, a: number, ground: number, w: number): void {
  b.push().at(a, ground, w);
  const L = 2350;
  // the body's side as a profile, long and low, a little higher at the tail's fin
  const body: [number, number][] = [
    [-L, 420],
    [-L, 780],
    [-L + 120, 900],
    [-1250, 960],
    [-900, 985],
    [900, 985],
    [1700, 1010],
    [L - 260, 1110],
    [L, 1120],
    [L - 40, 700],
    [L, 420],
  ];
  b.of('#D9514A', 'street', 1.05);
  for (let i = 1; i + 1 < body.length; i++) {
    b.quad([body[0][0], body[0][1], 0], [body[i][0], body[i][1], 0], [body[i + 1][0], body[i + 1][1], 0], [body[0][0], body[0][1], 0]);
  }
  // the top of the bonnet and the boot catch the sky
  b.of('#F0857A', 'street', 1.25);
  b.quad([-L + 60, 850, 0], [-850, 985, 0], [-850, 1000, 900], [-L + 60, 870, 900]);
  b.quad([1500, 1000, 0], [L, 1120, 0], [L, 1120, 900], [1500, 1010, 900]);
  // a cream flank and a chrome line
  b.of('#F7EDDC', 'street', 1.05);
  b.quad([-300, 640, -12], [L - 60, 560, -12], [L - 60, 860, -12], [-300, 720, -12]);
  b.of('#F4F6F8', 'street', 1.35);
  b.quad([-L + 40, 712, -20], [L - 60, 712, -20], [L - 60, 748, -20], [-L + 40, 748, -20]);
  // the cabin: glass, pillars and a white roof
  b.of('#8FB3C0', 'street', 0.95);
  b.quad([-820, 985, 60], [1180, 985, 60], [820, 1400, 160], [-330, 1400, 160]);
  b.of('#FBF4E8', 'street', 1.2);
  b.quad([-420, 1400, 130], [900, 1400, 130], [780, 1520, 200], [-240, 1520, 200]);
  b.quad([150, 985, 40], [230, 985, 40], [230, 1400, 140], [150, 1400, 140]);
  b.quad([-850, 985, 40], [-770, 985, 40], [-290, 1400, 140], [-370, 1400, 140]);
  b.quad([1100, 985, 40], [1200, 985, 40], [850, 1400, 140], [760, 1400, 140]);
  // wheels with whitewalls
  for (const x of [-1420, 1460]) {
    b.push().at(x, 340, -30).turn(0, -Math.PI / 2);
    b.of('#3A3634', 'street', 0.9);
    b.disc(0, 0, 0, 350, 22);
    b.of('#FBF6EC', 'street', 1.1);
    b.disc(0, 4, 0, 250, 22, 160);
    b.of('#E6EAEE', 'street', 1.2);
    b.disc(0, 6, 0, 150, 18);
    b.pop();
  }
  // its lamps: the front pair lit toward closing, and the red ones at the back
  b.of('#FFF0C8', 'dusk', 34);
  b.ball(-L + 10, 700, 20, 105, 105, 60, 12, 6);
  b.of('#FF4A36', 'dusk', 14);
  b.ball(L - 30, 800, 10, 60, 120, 40, 10, 6);
  b.pop();
}

/** A seat's upholstered back seen from the front: teal channels, a cream roll and a cherry piping on top. */
function banquette(b: RoomBuilder): void {
  const back = (a0: number, a1: number, w: number, top: number): void => {
    b.of(PAINT.booth, 'gloss', 0.55).open(0.35, -520, 0.95, top - 40);
    b.channels([a0, S.floor, w], [a1 - a0, 0, 0], [0, top - 60 - S.floor, 0], [0, 0, -1], Math.round((a1 - a0) / 118), 34);
    b.of(PAINT.boothTop, 'gloss', 0.55).open(1);
    b.bar([a0, top - 44, w - 8], [a1, top - 44, w - 8], 46, 46, 12);
    b.of(PAINT.piping, 'gloss', 0.6);
    b.bar([a0, top - 92, w - 40], [a1, top - 92, w - 40], 13, 13, 6);
    b.of(PAINT.booth, 'gloss', 0.5);
    b.box(a0, a1, S.floor, top - 40, w, w + 160, 'wW');
  };
  const n = box('banquette');
  back(n[0], n[1], n[4], n[3]);
  const m = box('boothNear');
  back(m[0], m[1], m[4], m[3]);
  // the booths beyond the window: seats across the room, back to back, with a table between
  for (const id of ['boothOne', 'boothTwo', 'boothThree'] as const) {
    const [a0, a1, , top, w0, w1] = box(id);
    const mid = (a0 + a1) / 2;
    b.of(PAINT.booth, 'gloss', 0.55).open(0.3, -560, 0.95, top - 40);
    b.channels([a1, S.floor, w0], [0, 0, w1 - w0], [0, top - 60 - S.floor, 0], [1, 0, 0], 11, 30);
    b.channels([a0, S.floor, w0], [0, 0, w1 - w0], [0, top - 60 - S.floor, 0], [-1, 0, 0], 11, 30);
    b.of(PAINT.booth, 'gloss', 0.5);
    b.quad([a0, S.floor, w0], [a1, S.floor, w0], [a1, top - 50, w0], [a0, top - 50, w0]);
    b.of(PAINT.boothTop, 'gloss', 0.55).open(1);
    b.box(a0 - 20, a1 + 20, top - 64, top, w0 - 20, w1, 'yW');
    b.of(PAINT.piping, 'gloss', 0.6);
    b.bar([a0 - 26, top - 70, w0 - 26], [a1 + 26, top - 70, w0 - 26], 13, 13, 6);
    b.bar([a1 + 26, top - 70, w0 - 26], [a1 + 26, top - 70, w1], 13, 13, 6);
    b.of(PAINT.chrome, 'chrome');
    b.bar([mid, S.floor, w0 - 8], [mid, top - 90, w0 - 8], 16, 16, 6);
  }
  for (const a of [-2660, -3960]) {
    b.of(PAINT.counter, 'gloss', 0.7).open(0.9);
    b.box(a - 330, a + 330, TABLE - 40, TABLE, 1700, 2840, 'yW');
    b.of(PAINT.chrome, 'chrome');
    b.box(a - 336, a + 336, TABLE - 44, TABLE - 4, 1688, 1700, 'yW');
    tableThings(b, a + 60, TABLE, 2380);
  }
}

/** What stands on a table: a napkin box, ketchup, mustard, sugar, and a menu in its stand. */
function tableThings(b: RoomBuilder, a: number, y: number, w: number): void {
  b.open(0.9);
  b.of(PAINT.chrome, 'chrome');
  b.box(a - 70, a + 70, y, y + 170, w - 50, w + 50, 'y');
  b.of('#FAFAF7');
  b.box(a - 50, a + 50, y + 30, y + 150, w - 56, w - 50, 'yW');
  b.of('#C8241F', 'gloss', 0.8);
  b.push().at(a + 170, y, w).lathe([[0, 0], [38, 0], [40, 120], [16, 175], [14, 215], [0, 215]], 12).pop();
  b.of('#F2B71F', 'gloss', 0.8);
  b.push().at(a + 265, y, w + 30).lathe([[0, 0], [38, 0], [40, 110], [16, 160], [6, 210], [0, 212]], 12).pop();
  b.of('#F4F1EA', 'gloss', 0.8);
  b.push().at(a - 170, y, w + 10).lathe([[0, 0], [48, 0], [50, 130], [34, 150], [0, 152]], 12).pop();
  b.of(PAINT.chrome, 'chrome');
  b.push().at(a - 170, y + 150, w + 10).lathe([[36, 0], [30, 34], [0, 44]], 12).pop();
}

/** Framed pictures: a sundae, a slice of pie, a sun over hills. Shapes only. */
function pictures(b: RoomBuilder): void {
  const [a0, a1, y0, y1, , w1] = box('pictures');
  const n = 3;
  const gap = 170;
  const wide = (a1 - a0 - gap * (n - 1)) / n;
  const w = w1 - 8;
  const grounds = ['#F3C9BF', '#BFE3D0', '#FBE3A6'];
  for (let i = 0; i < n; i++) {
    const x0 = a0 + i * (wide + gap);
    const x1 = x0 + wide;
    const c = (x0 + x1) / 2;
    const m = (y0 + y1) / 2;
    b.of('#8A5A3A', 'gloss', 0.5).open(1);
    b.box(x0 - 34, x1 + 34, y0 - 34, y1 + 34, w - 26, S.w1, 'W');
    b.of(grounds[i], 'gloss', 0.3);
    b.quad([x0, y0, w - 28], [x1, y0, w - 28], [x1, y1, w - 28], [x0, y1, w - 28]);
    const z = w - 32;
    const face = (colour: string, x: number, y: number, r: number, arc = Math.PI * 2, from = 0): void => {
      b.of(colour);
      b.push().at(x, y, z).turn(0, -Math.PI / 2).disc(0, 0, 0, r, 20, 0, arc, from).pop();
    };
    if (i === 0) {
      // the sundae
      face('#FFF6EA', c, m + 60, 118);
      face('#C98A5E', c - 80, m - 20, 96);
      face('#F2A3B8', c + 80, m - 20, 96);
      face('#D7263D', c, m + 190, 40);
      b.of('#DDEBEF', 'gloss', 0.7);
      b.quad([c - 60, m - 230, z - 3], [c + 60, m - 230, z - 3], [c + 190, m - 40, z - 3], [c - 190, m - 40, z - 3]);
    } else if (i === 1) {
      // a slice of pie
      b.of('#D9A05B');
      b.quad([c - 200, m - 130, z], [c + 210, m - 130, z], [c + 210, m - 60, z], [c - 200, m - 60, z]);
      b.of('#C2323F');
      b.quad([c - 200, m - 60, z], [c + 210, m - 60, z], [c + 210, m + 50, z], [c - 200, m + 50, z]);
      b.of('#E8B777');
      b.quad([c - 215, m + 50, z], [c + 225, m + 50, z], [c + 140, m + 130, z], [c - 160, m + 130, z]);
      face('#FFF8EE', c - 10, m + 150, 84);
    } else {
      // a sun over hills, cut off by the frame
      face('#F08A3C', c + 30, m + 40, 130);
      const hill = (colour: string, x: number, y: number, r: number, at: number): void => {
        b.of(colour);
        const from = Math.max(x0, x - r);
        const to = Math.min(x1, x + r);
        const top = (q: number): number => Math.max(y0, y + Math.sqrt(Math.max(0, r * r - (q - x) ** 2)));
        for (let k = 0; k < 12; k++) {
          const p = from + ((to - from) * k) / 12;
          const q = from + ((to - from) * (k + 1)) / 12;
          b.quad([p, y0, at], [q, y0, at], [q, top(q), at], [p, top(p), at]);
        }
      };
      hill('#4F9C8B', c - 150, m - 330, 300, z - 2);
      hill('#2F7F74', c + 170, m - 370, 310, z - 4);
    }
  }
}

/** The end by the kitchen: the cakes under glass and the register, the swinging doors, the lit cooler, a cup in neon. */
function kitchenEnd(b: RoomBuilder): void {
  {
    const [a0, a1, , y1, w0, w1] = box('register');
    // the case: lit inside, cakes on a shelf, a chrome frame, a top to stand things on
    b.of('#FFE6B8', 'warm', 1.15).open(1);
    b.quad([a0 + 40, -260, w0], [a0 + 40, -260, w1], [a0 + 40, y1 - 40, w1], [a0 + 40, y1 - 40, w0]);
    b.of(PAINT.booth, 'gloss', 0.5).open(0.6);
    b.box(a0, a1, S.floor, -260, w0, w1, 'yaW');
    b.of(PAINT.chrome, 'chrome').open(1);
    b.box(a0, a1 + 14, y1 - 40, y1, w0 - 14, w1 + 14, 'a');
    b.box(a0, a1 + 14, -276, -240, w0 - 14, w1 + 14, 'a');
    for (const w of [w0, (w0 + w1) / 2, w1]) b.box(a1 - 12, a1 + 14, -250, y1 - 20, w - 14, w + 14);
    const cakes = ['#F29AB8', '#6B3A28', '#FFE08A', '#FBF1E2', '#C2323F'];
    for (let i = 0; i < 5; i++) {
      const w = w0 + 150 + i * ((w1 - w0 - 300) / 4);
      b.of('#FBFAF5', 'gloss', 0.6);
      b.can(a1 - 170, -240, w, 116, 16, 18);
      b.of(cakes[i], 'gloss', 0.4).open(1);
      b.can(a1 - 170, -224, w, 96, 130, 18);
      b.of(i % 2 ? '#F6A9C0' : '#FFFAF0');
      b.can(a1 - 170, -94, w, 99, 26, 18);
      b.of(PAINT.cherry, 'gloss', 0.8);
      b.ball(a1 - 170, -52, w, 22);
    }
    // the register: a rounded body, its keys, its window
    const c = (a0 + a1) / 2 + 40;
    const w = w0 + 470;
    b.of('#CFE3D8', 'gloss', 0.7);
    b.box(c - 170, c + 150, y1, y1 + 190, w - 210, w + 210, 'y');
    b.box(c - 170, c + 10, y1 + 190, y1 + 400, w - 180, w + 180, 'y');
    b.push().at(c - 80, y1 + 400, w - 180).turn(0, Math.PI / 2).lathe([[90, 0], [90, 360]], 16).pop();
    b.of('#F4ECDC');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) b.ball(c + 40 + i * 28, y1 + 196 + (3 - i) * 14, w - 130 + j * 65, 18, 16, 20, 8, 5);
    b.of('#22312F', 'gloss', 0.7);
    b.quad([c + 14, y1 + 280, w - 130], [c + 14, y1 + 280, w + 130], [c + 14, y1 + 390, w + 130], [c + 14, y1 + 390, w - 130]);
    // a dome of doughnuts beside it, and a jar
    const g = w0 + 1080;
    b.of('#FAFAF7', 'gloss', 0.7);
    b.can(c, y1, g, 60, 70, 12);
    b.can(c, y1 + 70, g, 190, 18, 22);
    for (let i = 0; i < 7; i++) {
      const t = (i / 6) * Math.PI * 2;
      const r = i === 6 ? 0 : 104;
      b.of(['#F29AB8', '#6B3A28', '#E9B872', '#FBF1E2'][i % 4], 'gloss', 0.5);
      b.ring(c + Math.cos(t) * r, y1 + (i === 6 ? 160 : 112), g + Math.sin(t) * r, 34, 22, 14);
    }
    b.of('#E6F1F2', 'gloss', 1);
    b.ring(c, y1 + 96, g, 186, 6, 26);
    b.ball(c, y1 + 300, g, 24);
  }
  {
    // the swinging doors, each with a round window on the kitchen's light
    const [, a1, y0, y1, w0, w1] = box('swingDoor');
    const p = box('porthole');
    const mid = (w0 + w1) / 2;
    b.of('#E9E1D2', 'gloss', 0.4).open(0.95);
    b.box(S.a0, a1 + 30, y0, y1 + 70, w0 - 80, w0, 'a');
    b.box(S.a0, a1 + 30, y0, y1 + 70, w1, w1 + 80, 'a');
    b.box(S.a0, a1 + 30, y1, y1 + 80, w0 - 80, w1 + 80, 'a');
    for (const [z0, z1] of [[w0, mid - 6], [mid + 6, w1]] as const) {
      b.of('#C2453F', 'gloss', 0.55);
      b.quad([a1, y0, z0], [a1, y0, z1], [a1, y1, z1], [a1, y1, z0]);
      b.of(PAINT.chrome, 'chrome');
      b.quad([a1 + 4, y0, z0 + 20], [a1 + 4, y0, z1 - 20], [a1 + 4, -120, z1 - 20], [a1 + 4, -120, z0 + 20]);
      const c = (z0 + z1) / 2;
      const y = (p[2] + p[3]) / 2 + 130;
      b.push().at(a1 + 8, y, c).turn(2, -Math.PI / 2);
      b.of('#FFD79A', 'warm', 3.4);
      b.disc(0, 0, 0, 138, 24);
      b.of(PAINT.chrome, 'chrome');
      b.ring(0, 2, 0, 146, 18, 26);
      b.pop();
    }
  }
  {
    // the cooler: a cherry header, a glass door, bottles lit from behind
    const [a0, a1, y0, y1, w0, w1] = box('cooler');
    b.of(PAINT.cherry, 'gloss', 0.7).open(0.9);
    b.box(a0, a1, y0, y1, w0, w0 + 60, 'a');
    b.box(a0, a1, y0, y1, w1 - 60, w1, 'a');
    b.box(a0, a1, y1 - 190, y1, w0, w1, 'a');
    b.box(a0, a1, y0, y0 + 200, w0, w1, 'a');
    b.of('#FFF3DC', 'warm', 1.5);
    b.quad([a1 + 3, y1 - 150, w0 + 90], [a1 + 3, y1 - 150, w1 - 90], [a1 + 3, y1 - 45, w1 - 90], [a1 + 3, y1 - 45, w0 + 90]);
    b.of('#E8FBFF', 'warm', 1.35);
    b.quad([a0 + 80, y0 + 200, w0 + 60], [a0 + 80, y0 + 200, w1 - 60], [a0 + 80, y1 - 190, w1 - 60], [a0 + 80, y1 - 190, w0 + 60]);
    const drinks = ['#D98E6C', '#A9C08E', '#CF7F79', '#E3C67E', '#9DBBC6', '#B593AC'];
    for (let r = 0; r < 4; r++) {
      const y = -420 + r * 290;
      b.of(PAINT.chrome, 'chrome');
      b.box(a0 + 90, a1 - 20, y - 18, y, w0 + 60, w1 - 60, 'a');
      for (let i = 0; i < 6; i++) {
        const w = w0 + 125 + i * ((w1 - w0 - 250) / 5);
        b.of(drinks[(i + r * 2) % 6], 'warm', 0.75);
        b.push().at(a1 - 150, y, w).lathe([[42, 0], [42, 120], [18, 165], [16, 215], [0, 216]], 10).pop();
      }
    }
  }
  {
    // a cup in neon with its steam
    const [, a1, y0, y1, w0, w1] = box('cupSign');
    const x = a1;
    const c = (w0 + w1) / 2 - 40;
    const t = 13;
    b.of(PAINT.aquaTube, 'neon', 0.9);
    b.tube([[x, y0 + 270, c - 180], [x, y0 + 110, c - 160], [x, y0 + 50, c - 100], [x, y0 + 50, c + 100], [x, y0 + 110, c + 160], [x, y0 + 270, c + 180], [x, y0 + 270, c - 180]], t, 6);
    b.tube([[x, y0 + 235, c + 178], [x, y0 + 235, c + 250], [x, y0 + 130, c + 240], [x, y0 + 120, c + 165]], t, 6);
    b.tube([[x, y0, c - 220], [x, y0, c + 220]], t, 6);
    b.of(PAINT.pinkTube, 'neon', 0.9);
    for (const o of [-85, 0, 85]) {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 8; i++) pts.push([x, y0 + 330 + ((y1 - y0 - 330) * i) / 8, c + o + Math.sin(i * 0.95) * 24]);
      b.tube(pts, t * 0.9, 6);
    }
  }
}

/** The back bar: cabinets, the pie case, the mixers, the kitchen's order window, the coffee, shelves and the menu board. */
function backBar(b: RoomBuilder): void {
  const TOP = -30;
  // cabinets with a pale top
  b.of(PAINT.mint, 'gloss', 0.5).open(0.4, -400, 0.85, TOP);
  b.box(-2900, 2900, S.floor, TOP - 40, S.w0, -1760, 'wy');
  b.of('#EFE7D8', 'gloss', 0.7).open(0.95);
  b.box(-2920, 2920, TOP - 40, TOP, S.w0, -1730, 'w');
  b.of(PAINT.chrome, 'chrome');
  b.box(-2920, 2920, TOP - 34, TOP - 6, -1730, -1722, 'w');
  {
    // the pie case
    const [a0, a1, y0, y1, w0, w1] = box('pieCase');
    b.of('#FFDFA6', 'warm', 1.25).open(1);
    b.quad([a0 + 20, y0, w0 + 20], [a1 - 20, y0, w0 + 20], [a1 - 20, y1 - 30, w0 + 20], [a0 + 20, y1 - 30, w0 + 20]);
    b.of(PAINT.chrome, 'chrome');
    b.box(a0, a1, y1 - 46, y1, w0, w1);
    b.box(a0, a1, y0, y0 + 36, w0, w1);
    for (const x of [a0, a1 - 30]) b.box(x, x + 30, y0, y1, w1 - 30, w1);
    b.box((a0 + a1) / 2 - 13, (a0 + a1) / 2 + 13, y0, y1, w1 - 22, w1);
    b.of('#FFF0CF', 'warm', 1.7);
    b.quad([a0 + 20, y1 - 150, w0 + 24], [a1 - 20, y1 - 150, w0 + 24], [a1 - 20, y1 - 46, w0 + 24], [a0 + 20, y1 - 46, w0 + 24]);
    const fill = ['#B3202E', '#FFE27A', '#C76A1E', '#7A3B2A', '#FFF3E2', '#E98BA5'];
    for (let r = 0; r < 2; r++) {
      const y = y0 + 60 + r * 262;
      b.of('#E9F0F0', 'gloss', 0.8);
      b.box(a0 + 20, a1 - 20, y - 14, y, w0 + 30, w1 - 40);
      for (let i = 0; i < 3; i++) {
        const x = a0 + 190 + i * 310;
        b.push().at(x, y, (w0 + w1) / 2 + 60);
        b.of('#FBFAF5', 'gloss', 0.7);
        b.lathe([[0, 0], [60, 0], [70, 50], [150, 60], [150, 68], [0, 68]], 20);
        b.of('#DDA15C', 'gloss', 0.3);
        b.lathe([[108, 68], [140, 120], [146, 132], [128, 136], [118, 122]], 22);
        b.of(fill[(i + r * 3) % 6], 'gloss', 0.5);
        b.lathe([[122, 118], [80, 140 + r * 20], [0, 150 + r * 34]], 20);
        b.pop();
      }
    }
  }
  {
    // three milkshake mixers
    const [a0, a1, y0, y1, w0] = box('mixers');
    for (let i = 0; i < 3; i++) {
      const x = a0 + 90 + (i * (a1 - a0 - 180)) / 2;
      const w = w0 + 110;
      b.of(['#A9DCC6', '#F2A9BC', '#A9DCC6'][i], 'gloss', 0.8).open(1);
      b.box(x - 80, x + 80, y0, y0 + 40, w - 80, w + 150, 'y');
      b.box(x - 46, x + 46, y0 + 40, y1 - 90, w - 70, w - 10);
      b.ball(x, y1 - 80, w + 30, 84, 84, 130, 14, 8);
      b.of(PAINT.chrome, 'chrome');
      b.bar([x, y0 + 210, w + 90], [x, y1 - 110, w + 90], 9, 9, 6);
      b.of('#B9BDBE', 'gloss', 0.8).push().at(x, y0 + 60, w + 90).lathe([[0, 0], [46, 0], [62, 190], [66, 196]], 14).pop();
    }
    // a jar of straws and a stack of cups by them
    b.of('#DCECEB', 'gloss', 0.8);
    b.can(a1 + 90, y0, w0 + 150, 50, 150, 12);
    for (let i = 0; i < 9; i++) {
      b.of(i % 2 ? PAINT.cherry : '#FFF8EC');
      const t = i * 2.4;
      b.bar([a1 + 90 + Math.cos(t) * 20, y0 + 20, w0 + 150 + Math.sin(t) * 20], [a1 + 90 + Math.cos(t) * 52, y0 + 290, w0 + 150 + Math.sin(t) * 40], 7, 7, 5);
    }
  }
  {
    // the kitchen's window: its light, a hot shelf with plates waiting, order slips on a rail, heat lamps
    const [a0, a1, y0, y1, w0, w1] = box('orderWindow');
    b.of('#FFC98A', 'warm', 1.7).open(1);
    b.quad([a0 - 300, y0 - 200, w0], [a1 + 300, y0 - 200, w0], [a1 + 300, y1 + 200, w0], [a0 - 300, y1 + 200, w0]);
    b.of('#E8A868', 'warm', 1.1);
    b.quad([a0, y0, w1], [a0, y0, w0], [a0, y1, w0], [a0, y1, w1]);
    b.quad([a1, y0, w1], [a1, y0, w0], [a1, y1, w0], [a1, y1, w1]);
    b.quad([a0, y1, w1], [a1, y1, w1], [a1, y1, w0], [a0, y1, w0]);
    // a hood and pans against the light
    b.of('#D39A62', 'warm', 0.95);
    b.box(a0 + 160, a0 + 900, y0 + 330, y1 + 40, w0 + 60, w0 + 300);
    for (let i = 0; i < 4; i++) {
      const x = a0 + 1010 + i * 135;
      b.of('#A8744A', 'warm', 0.7);
      b.push().at(x, y1 - 230 - (i % 2) * 40, w0 + 200).turn(0, -Math.PI / 2).disc(0, 0, 0, 58 + (i % 3) * 10, 16).pop();
      b.bar([x, y1 - 190, w0 + 200], [x, y1 - 20, w0 + 200], 9, 9, 5);
    }
    b.of(PAINT.chrome, 'chrome');
    b.box(a0 - 60, a1 + 60, y0 - 50, y0, w1 - 260, w1 + 150);
    b.box(a0 - 50, a0, y0, y1 + 40, w1, w1 + 30);
    b.box(a1, a1 + 50, y0, y1 + 40, w1, w1 + 30);
    b.box(a0 - 50, a1 + 50, y1, y1 + 46, w1, w1 + 60);
    const food = ['#D9A05B', '#7FA653', '#C2323F', '#F2C230'];
    for (let i = 0; i < 4; i++) {
      const x = a0 + 210 + i * 390;
      b.of('#FAFAF7', 'gloss', 0.7);
      b.push().at(x, y0, w1 + 20).lathe([[0, 0], [70, 0], [130, 26], [134, 32]], 18).pop();
      b.of(food[i], 'gloss', 0.4);
      b.ball(x, y0 + 40, w1 + 20, 84, 58, 76, 12, 7);
      b.of(food[(i + 1) % 4]);
      b.ball(x + 50, y0 + 36, w1 + 50, 44, 36, 44, 10, 6);
    }
    for (let i = 0; i < 3; i++) {
      const x = a0 + 330 + i * 470;
      b.of(PAINT.chrome, 'chrome');
      b.push().at(x, y1 - 110, w1 - 60).lathe([[92, 0], [40, 80], [20, 110]], 16).pop();
      b.of('#FFB25E', 'warm', 15);
      b.ball(x, y1 - 112, w1 - 60, 52, 40, 52, 12, 7);
    }
    b.of(PAINT.chrome, 'chrome');
    b.box(a0 + 40, a1 - 40, y1 + 60, y1 + 84, w1 + 60, w1 + 90);
    for (let i = 0; i < 9; i++) {
      const x = a0 + 110 + i * 172 + (i % 3) * 14;
      const l = 150 + ((i * 53) % 70);
      b.of(i % 4 === 3 ? '#FAFAF7' : '#DCEBD3');
      b.quad([x, y1 + 70 - l, w1 + 98], [x + 96, y1 + 74 - l, w1 + 98], [x + 98, y1 + 70, w1 + 94], [x, y1 + 70, w1 + 94]);
    }
  }
  {
    // the coffee machine: two pots on their plates, a third keeping warm on top
    const [a0, a1, y0, y1, w0, w1] = box('coffee');
    b.of(PAINT.chrome, 'chrome').open(1);
    b.box(a0, a1, y0, y0 + 60, w0, w1, 'y');
    b.box(a0, a1, y0 + 60, y1, w0, w0 + 150);
    b.box(a0, a1, y1 - 150, y1, w0, w1 - 60);
    b.of('#FF5A3A', 'warm', 9);
    b.ball(a0 + 60, y1 - 60, w1 - 58, 15);
    b.of('#FFB25E', 'warm', 7);
    b.ball(a1 - 60, y1 - 60, w1 - 58, 13);
    const pot = (x: number, y: number, w: number, trim: string): void => {
      b.push().at(x, y, w);
      b.of('#5C4030', 'gloss', 0.9);
      b.lathe([[0, 0], [86, 0], [104, 50], [96, 118]], 18);
      b.of('#B9CBD0', 'gloss', 0.9);
      b.lathe([[96, 118], [72, 168], [58, 196]], 18);
      b.of(trim, 'gloss', 0.6);
      b.lathe([[62, 192], [66, 214], [0, 222]], 16);
      b.tube([[70, 196, 20], [150, 190, 40], [156, 90, 42], [104, 60, 30]], 15, 6);
      b.pop();
    };
    pot(a0 + 170, y0 + 62, w1 - 110, '#E07A2F');
    pot(a1 - 190, y0 + 62, w1 - 110, '#3A2A22');
    pot(a0 + 330, y1, w1 - 190, '#E07A2F');
    // cups, upside down in two stacks beside it
    for (let s = 0; s < 3; s++) {
      for (let k = 0; k < 4 - (s === 1 ? 1 : 0); k++) {
        b.of(['#F5EDE0', '#BFE3D0', '#F2A9BC'][(s + k) % 3], 'gloss', 0.7);
        b.push().at(a1 + 120 + s * 130, y0 + k * 74, w1 - 160).lathe([[56, 0], [44, 70], [0, 74]], 14).pop();
      }
    }
  }
  {
    // two shelves left of the window, one on its right, with a light under each
    const [a0, a1, y0, , w0, w1] = box('shelves');
    const pastel = ['#E8BDBB', '#C9DDCB', '#F0DBA8', '#D5DDDB', '#F0E6D6'];
    const shelf = (x0: number, x1: number, y: number, seed: number): void => {
      b.of('#D3B28A', 'gloss', 0.3).open(1);
      b.box(x0, x1, y - 34, y, w0, w1, 'w');
      // the wall behind the glasses, lit from the shelf's back edge: brightest there, fading up
      b.of('#FBDDAE', 'warm', 0.86);
      b.quad([x0, y, w0 + 3], [x1, y, w0 + 3], [x1, y + 120, w0 + 3], [x0, y + 120, w0 + 3]);
      b.of('#F5D7A9', 'warm', 0.76);
      b.quad([x0, y + 120, w0 + 3], [x1, y + 120, w0 + 3], [x1, y + 260, w0 + 3], [x0, y + 260, w0 + 3]);
      let x = x0 + 80;
      let i = seed;
      while (x < x1 - 70) {
        const kind = (i * 7 + seed) % 5;
        b.push().at(x, y, (w0 + w1) / 2);
        if (kind < 2) {
          // a tall glass
          b.of('#E4E2D6', 'gloss', 0.6);
          b.lathe([[34, 0], [16, 14], [14, 40], [44, 80], [58, 210]], 12);
          x += 134;
        } else if (kind === 2) {
          // plates on edge, or stacked
          b.of('#FAF6EC', 'gloss', 0.7);
          for (let k = 0; k < 7; k++) b.push().at(0, k * 17, 0).lathe([[0, 0], [60, 0], [96, 12], [98, 16]], 16).pop();
          x += 226;
        } else {
          b.of(pastel[i % 5], 'gloss', 0.7);
          b.lathe([[0, 0], [42, 0], [62, 60], [64, 104]], 14);
          b.push().at(64, 56, 0).turn(0, Math.PI / 2).ring(0, 0, 0, 26, 8, 12, Math.PI, -Math.PI / 2).pop();
          x += 172;
        }
        b.pop();
        i++;
      }
    };
    shelf(a0, a1, y0, 1);
    shelf(a0, a1, y0 + 330, 3);
    shelf(1660, 2960, y0 + 60, 2);
    shelf(1660, 2960, y0 + 390, 5);
  }
  {
    // the menu board: three dark panels, strokes for words, small pictures, little lamps over it
    const [a0, a1, y0, y1, w0, w1] = box('menu');
    const n = 3;
    const wide = (a1 - a0) / n;
    const lean = w1 - w0;
    for (let i = 0; i < n; i++) {
      const x0 = a0 + i * wide + 14;
      const x1 = a0 + (i + 1) * wide - 14;
      const P = (x: number, t: number, off = 0): [number, number, number] => [x, y0 + (y1 - y0) * t, w0 + 30 + lean * t + off];
      b.of(PAINT.wood, 'gloss', 0.4).open(1);
      b.quad(P(x0 - 14, -0.03, -4), P(x1 + 14, -0.03, -4), P(x1 + 14, 1.03, -4), P(x0 - 14, 1.03, -4));
      b.of('#5F8582', 'gloss', 0.3);
      b.quad(P(x0, 0), P(x1, 0), P(x1, 1), P(x0, 1));
      b.of(['#E6CD8C', '#E4B4BC', '#C3DCCF'][i]);
      b.quad(P(x0 + 90, 0.84, 5), P(x1 - 90, 0.84, 5), P(x1 - 90, 0.93, 5), P(x0 + 90, 0.93, 5));
      for (let k = 0; k < 6; k++) {
        const t = 0.74 - k * 0.12;
        const l = 0.42 + ((k * 37 + i * 23) % 20) / 100;
        b.of('#B9CBC2');
        b.quad(P(x0 + 50, t - 0.022, 5), P(x0 + 50 + (x1 - x0) * l, t - 0.022, 5), P(x0 + 50 + (x1 - x0) * l, t + 0.022, 5), P(x0 + 50, t + 0.022, 5));
        b.of('#D8C690');
        b.quad(P(x1 - 110, t - 0.026, 5), P(x1 - 50, t - 0.026, 5), P(x1 - 50, t + 0.026, 5), P(x1 - 110, t + 0.026, 5));
      }
    }
    // (three little lamps on arms over it)
    for (let i = 0; i < 3; i++) {
      const x = a0 + (i + 0.5) * wide;
      b.of(PAINT.shade, 'gloss', 0.7);
      b.bar([x, y1 + 90, w0 + 10], [x, y1 + 130, w1 + 150], 9, 9, 6);
      b.push().at(x, y1 + 86, w1 + 160).lathe([[74, 0], [50, 44], [20, 62], [0, 64]], 16).pop();
      b.of('#FFF0D2', 'warm', 6);
      b.ball(x, y1 + 84, w1 + 160, 46, 34, 46, 12, 7);
    }
  }
  // on the bar's top: a cake under glass, and what a table needs
  b.push().at(-30, TOP, -1960);
  b.of('#FAFAF7', 'gloss', 0.7).open(1);
  b.lathe([[0, 0], [90, 0], [40, 30], [36, 110], [230, 124], [230, 138], [0, 138]], 24);
  b.of('#F6B9CB', 'gloss', 0.4);
  b.can(0, 138, 0, 170, 150, 24);
  b.of('#FFF9EF', 'gloss', 0.4);
  b.can(0, 288, 0, 174, 26, 24);
  b.of(PAINT.cherry, 'gloss', 0.8);
  for (let i = 0; i < 8; i++) b.ball(Math.cos((i / 8) * Math.PI * 2) * 128, 326, Math.sin((i / 8) * Math.PI * 2) * 128, 26, 26, 26, 8, 6);
  b.of('#E3F0F1', 'gloss', 1);
  b.ring(0, 150, 0, 214, 7, 28);
  b.ball(0, 430, 0, 28);
  b.pop();
  tableThings(b, 1400, TOP, -1930);
}

/** The end by the door: the door on the street, the jukebox, the clock over it, the coats, the gumballs, a plant. */
function doorEnd(b: RoomBuilder): void {
  {
    const [a0, , y0, y1, w0, w1] = box('door');
    b.of(PAINT.frame, 'gloss', 0.4).open(1);
    b.box(a0, S.a1 + 60, y0, y1 + 60, w0 - 70, w0, '');
    b.box(a0, S.a1 + 60, y0, y1 + 60, w1, w1 + 70, '');
    b.box(a0, S.a1 + 60, y1, y1 + 70, w0 - 70, w1 + 70, '');
    // the leaf: cherry stiles, a kick panel, a chrome bar across
    b.of('#C2453F', 'gloss', 0.55);
    b.box(a0 + 10, a0 + 50, y0, y1, w0, w0 + 90);
    b.box(a0 + 10, a0 + 50, y0, y1, w1 - 90, w1);
    b.box(a0 + 10, a0 + 50, y1 - 100, y1, w0, w1);
    b.box(a0 + 10, a0 + 50, y0, -330, w0, w1);
    b.of(PAINT.chrome, 'chrome');
    b.bar([a0 - 30, 20, w0 + 60], [a0 - 30, 20, w1 - 60], 24, 24, 8);
    // a little card hanging in the glass
    b.of('#D7263D', 'gloss', 0.3);
    b.quad([a0 - 6, 470, w0 + 330], [a0 - 6, 470, w1 - 330], [a0 - 6, 640, w1 - 330], [a0 - 6, 640, w0 + 330]);
    b.of('#FBF6EA');
    b.quad([a0 - 9, 535, w0 + 380], [a0 - 9, 535, w1 - 380], [a0 - 9, 578, w1 - 380], [a0 - 9, 578, w0 + 380]);
  }
  jukebox(b);
  {
    // the clock: ten past ten, a ring of neon round it
    const [a0, , y0, y1, w0, w1] = box('clock');
    const r = (y1 - y0) / 2;
    b.push().at(a0, (y0 + y1) / 2, (w0 + w1) / 2).turn(2, Math.PI / 2);
    // (its frame's y axis points into the room, x up)
    b.of('#FFF8E6', 'warm', 0.72);
    b.disc(0, 4, 0, r - 24, 36);
    b.of(PAINT.cherry, 'gloss', 0.6).open(1);
    b.ring(0, 0, 0, r - 10, 26, 40);
    b.of(PAINT.aquaTube, 'neon', 0.55);
    b.ring(0, -10, 0, r + 34, 10, 40);
    b.of('#3B2218');
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2;
      const l = i % 3 === 0 ? 40 : 22;
      b.bar([Math.cos(t) * (r - 48), 10, Math.sin(t) * (r - 48)], [Math.cos(t) * (r - 48 - l), 10, Math.sin(t) * (r - 48 - l)], 8, 8, 5);
    }
    const hand = (t: number, l: number, k: number): void => void b.bar([0, 14, 0], [Math.cos(t) * l, 14, Math.sin(t) * l], k, k * 0.7, 6);
    hand((-60 * Math.PI) / 180, r * 0.46, 13);
    hand((60 * Math.PI) / 180, r * 0.68, 9);
    b.pop();
  }
  {
    const [a0, a1, y0, y1, w0, w1] = box('coat');
    const a = (a0 + a1) / 2;
    const w = (w0 + w1) / 2;
    b.of('#5B3A27', 'gloss', 0.5).open(1);
    b.bar([a, y0, w], [a, y1, w], 24, 18, 8);
    b.ball(a, y1 + 20, w, 34);
    for (let i = 0; i < 4; i++) {
      const t = 0.5 + (i * Math.PI) / 2;
      b.tube([[a, y1 - 120, w], [a + Math.cos(t) * 110, y1 - 60, w + Math.sin(t) * 110], [a + Math.cos(t) * 140, y1 + 10, w + Math.sin(t) * 140]], 13, 6);
    }
    // a mustard coat, a red scarf, a hat
    b.of('#D8A03A').open(0.75, y1 - 900, 1, y1 - 200);
    b.push().at(a - 60, 0, w + 70);
    b.lathe([[185, y1 - 1080], [170, y1 - 700], [140, y1 - 330], [96, y1 - 200], [30, y1 - 130]], 14);
    b.pop();
    b.bar([a - 60, y1 - 250, w + 190], [a - 80, y1 - 760, w + 250], 58, 46, 10, true);
    b.of('#B8323A');
    b.bar([a - 90, y1 - 170, w - 90], [a - 100, y1 - 640, w - 120], 44, 52, 8);
    b.of('#6D4A37');
    b.push().at(a, y1 + 6, w - 20).lathe([[170, 0], [174, 12], [92, 24], [84, 110], [60, 128], [0, 124]], 20).pop();
  }
  {
    const [a0, a1, y0, y1, w0, w1] = box('gumballs');
    const a = (a0 + a1) / 2;
    const w = (w0 + w1) / 2;
    const r = 190;
    b.push().at(a, 0, w);
    b.of(PAINT.cherry, 'gloss', 0.8).open(1);
    b.lathe([[150, y0], [150, y0 + 60], [46, y0 + 100], [46, -420], [130, -370], [150, -140], [120, -90], [0, -90]], 22);
    b.lathe([[100, y1 - 130], [118, y1 - 100], [70, y1 - 36], [0, y1 - 20]], 20);
    b.of(PAINT.chrome, 'chrome');
    b.ring(0, -92, 0, 118, 12, 22);
    b.ball(-150, -240, 0, 26, 40, 40, 10, 6);
    const gum = ['#D98088', '#E3AB82', '#E8D08E', '#93C2A2', '#93AFD6', '#B59CCB', '#F3ECDE'];
    const cy = 90;
    for (let i = 0; i < 90; i++) {
      // on a ball's skin, by the golden angle, the top left empty
      const z = 1 - ((i + 0.5) / 90) * 1.62;
      const y = -z * 0.62 - 0.16;
      const q = Math.sqrt(Math.max(0, 1 - y * y));
      const t = i * 2.39996;
      b.of(gum[i % 7], 'gloss', 0.7);
      b.ball(Math.cos(t) * q * r * 0.86, cy + y * r * 0.92, Math.sin(t) * q * r * 0.86, 31, 31, 31, 7, 5);
    }
    b.of('#E8F2F3', 'gloss', 1);
    b.ring(0, cy + r * 0.62, 0, r * 0.8, 5, 24);
    b.pop();
  }
  {
    const [a0, a1, , , w0, w1] = box('plant');
    const a = (a0 + a1) / 2;
    const w = (w0 + w1) / 2;
    b.push().at(a, 0, w);
    b.of('#C7744F', 'gloss', 0.3).open(0.8);
    b.lathe([[130, S.floor], [190, -560], [204, -520], [190, -515]], 20);
    for (let i = 0; i < 26; i++) {
      const t = i * 2.39996;
      const h = -430 + (i / 26) * 1130;
      const r = 250 - (i / 26) * 140;
      const x = Math.cos(t) * r;
      const z = Math.sin(t) * r;
      b.of(i % 3 === 0 ? '#6BA86A' : i % 3 === 1 ? '#4C8C58' : '#3F7A4F', 'gloss', 0.45).open(0.6, -500, 1, 400);
      b.push().at(x, h, z).turn(1, -t).turn(2, 0.5 + ((i * 7) % 5) * 0.12);
      b.ball(60, 0, 0, 170, 20, 74, 10, 5);
      b.pop();
    }
    b.of('#7A6A48');
    b.bar([0, -540, 0], [0, 640, 0], 22, 10, 6);
    b.pop();
  }
}

/** The jukebox: an arch of lit tubes round a window, a lit grille below. It faces the donut. */
function jukebox(b: RoomBuilder): void {
  const [a0, a1, y0, y1, w0, w1] = box('jukebox');
  const w = (w0 + w1) / 2;
  const half = (w1 - w0) / 2;
  const spring = y1 - half;
  // the frame: x to the left as the donut sees it (-w ... +w), y up, z out toward the donut (-a)
  b.push().axes([0, 0, 1], [0, 1, 0], [-1, 0, 0], [a0, 0, w]);
  const arch = (r: number, z: number, thick: number): void => {
    b.push().at(0, spring, z).turn(0, Math.PI / 2);
    b.ring(0, 0, 0, r, thick, 30, Math.PI, Math.PI);
    b.pop();
    b.bar([-r, -480, z], [-r, spring, z], thick, thick, 8);
    b.bar([r, -480, z], [r, spring, z], thick, thick, 8);
  };
  // the body
  b.of('#7A3F26', 'gloss', 0.7).open(1);
  b.push().at(0, spring, 0).turn(0, -Math.PI / 2).lathe([[half, 0], [half, -(a1 - a0)]], 28, Math.PI, Math.PI).pop();
  b.push().at(0, spring, 0).turn(0, Math.PI / 2).disc(0, 0, 0, half, 28, 0, Math.PI, Math.PI).pop();
  b.quad([-half, y0, 0], [half, y0, 0], [half, spring, 0], [-half, spring, 0]);
  b.quad([-half, y0, 0], [-half, y0, -(a1 - a0)], [-half, spring, -(a1 - a0)], [-half, spring, 0]);
  b.quad([half, y0, 0], [half, y0, -(a1 - a0)], [half, spring, -(a1 - a0)], [half, spring, 0]);
  // tubes of light, outermost first
  b.of('#FF7A2E', 'warm', 4.2);
  arch(half - 34, 26, 34);
  b.of('#FFD36B', 'warm', 4.6);
  arch(half - 104, 30, 27);
  b.of('#FF5C9A', 'warm', 3.6);
  arch(half - 166, 30, 24);
  b.of(PAINT.chrome, 'chrome');
  arch(half - 204, 28, 12);
  // the window: a warm lit back, records on their edge, an arm
  b.of('#FFC981', 'warm', 1.5);
  const r = half - 214;
  b.push().at(0, spring, 14).turn(0, Math.PI / 2).disc(0, 0, 0, r, 26, 0, Math.PI, Math.PI).pop();
  b.quad([-r, spring - 180, 14], [r, spring - 180, 14], [r, spring, 14], [-r, spring, 14]);
  b.of('#4A352B', 'gloss', 0.8);
  b.push().at(0, spring - 40, 40).turn(0, Math.PI / 2).disc(0, 0, 0, r * 0.72, 26).pop();
  b.of('#D7263D', 'warm', 0.9);
  b.push().at(0, spring - 40, 44).turn(0, Math.PI / 2).disc(0, 0, 0, r * 0.24, 18).pop();
  // the row of buttons, and the grille with its light
  b.of(PAINT.chrome, 'chrome');
  b.box(-r - 20, r + 20, spring - 270, spring - 190, 10, 70);
  for (let i = 0; i < 9; i++) {
    b.of(i % 2 ? '#FFF1D8' : '#FF5A4A', 'warm', 1.6);
    b.box(-r + 10 + i * ((2 * r - 20) / 9), -r - 8 + (i + 1) * ((2 * r - 20) / 9), spring - 250, spring - 210, 70, 76);
  }
  b.of('#FF9A4A', 'warm', 1.6);
  b.quad([-r, -470, 14], [r, -470, 14], [r, spring - 300, 14], [-r, spring - 300, 14]);
  b.of(PAINT.chrome, 'chrome');
  for (let i = 0; i < 7; i++) {
    const x = -r + 26 + (i * (2 * r - 52)) / 6;
    b.bar([x, -480, 34], [x, spring - 296, 34], 11, 11, 6);
  }
  b.pop();
}

/** The whole room but the customer. */
export function buildDiner(): RoomBuilder {
  const b = new RoomBuilder(46000, 170000);
  shell(b);
  lamps(b);
  counter(b);
  frontWindow(b);
  street(b);
  banquette(b);
  pictures(b);
  kitchenEnd(b);
  backBar(b);
  doorEnd(b);
  return b;
}
