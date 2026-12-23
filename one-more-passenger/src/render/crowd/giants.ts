/**
 * Seen from afar, the crowd looks like what it is made of: people. With their caps they hold up a picture, as in a stadium: big
 * beans with noses, hats and moustaches, squeezed against each other just as those are who make them up. The picture hangs in the bus,
 * not on the people: its giants are as large and as round beside the cab as at the door, and whoever moves on through it changes caps
 * on the way. There are three of them, for some, for many and for very many people, with more giants in each.
 *
 * All of it is painted once, by the processor, with the same drawings as our people. Pure: no DOM, no Pixi.
 */
import { INK, mix, PAPER, PINK, rgb, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { makeLook } from '../people/look.ts';
import { dice } from './order.ts';
import { Brush, clamp, smooth, type Color, type Drawings, type Plate } from './paint.ts';

export type { Drawings } from './paint.ts';

export const SHEET = 1024;
/** Where each picture lies on the sheet: x, y, width, height. How many rows of giants are in it, and how boldly they are drawn, 0..1. */
export const PICTURES = [
  { at: [616, 656, 368, 226], rows: 1.75, bold: 1 },
  { at: [16, 656, 576, 354], rows: 4.2, bold: 0.5 },
  { at: [0, 0, 1024, 632], rows: 7.2, bold: 0 },
] as const;
/** Width of a bus that shows them without stretching, in heights. */
export const SHAPE = 1.63;

const DARK = rgb(INK);
const ORANGE = mix(SUNFLOWER, TOMATO, 0.5);
const MINT = mix(TURQUOISE, PAPER, 0.5);
const PEACH = mix(mix(PAPER, TOMATO, 0.24), SUNFLOWER, 0.24);
/** Skins, and what is worn with each: hat, its second colour, clothes, their second colour. */
const SUITS: readonly (readonly [number, readonly (readonly [number, number, number, number])[]])[] = [
  [PINK, [[TURQUOISE, PAPER, SUNFLOWER, TOMATO], [TOMATO, PAPER, TURQUOISE, PAPER], [SUNFLOWER, TOMATO, TURQUOISE, PAPER]]],
  [SUNFLOWER, [[TOMATO, PAPER, TURQUOISE, PAPER], [TURQUOISE, PAPER, PINK, TOMATO], [PINK, TOMATO, TURQUOISE, PAPER]]],
  [PEACH, [[TURQUOISE, SUNFLOWER, TOMATO, PAPER], [TOMATO, SUNFLOWER, TURQUOISE, PAPER], [SUNFLOWER, TOMATO, TURQUOISE, PAPER], [PINK, PAPER, TURQUOISE, SUNFLOWER]]],
  [TURQUOISE, [[SUNFLOWER, TOMATO, PAPER, TOMATO], [TOMATO, PAPER, SUNFLOWER, PAPER], [PINK, PAPER, SUNFLOWER, TOMATO], [PAPER, TOMATO, TOMATO, PAPER]]],
  [ORANGE, [[TURQUOISE, PAPER, PAPER, TURQUOISE], [PAPER, TOMATO, TURQUOISE, PAPER], [PINK, PAPER, TURQUOISE, PAPER]]],
  [PAPER, [[TOMATO, SUNFLOWER, TURQUOISE, PAPER], [TURQUOISE, PAPER, TOMATO, SUNFLOWER], [PINK, TOMATO, TURQUOISE, SUNFLOWER]]],
  [TOMATO, [[SUNFLOWER, PAPER, TURQUOISE, PAPER], [TURQUOISE, PAPER, SUNFLOWER, PAPER], [PAPER, TURQUOISE, TURQUOISE, SUNFLOWER]]],
  [MINT, [[TOMATO, SUNFLOWER, PINK, PAPER], [SUNFLOWER, TOMATO, TOMATO, PAPER], [PINK, TOMATO, SUNFLOWER, TOMATO]]],
];

interface Giant {
  x: number;
  y: number;
  /** Weight in the struggle for room. */
  w: number;
  suit: number;
}

/** Giants in a room `wide` × 1, each with about the room that is theirs. */
function* pack(wide: number, rows: number, seed: number): Generator<void, Giant[]> {
  const n = Math.max(3, Math.round(rows * rows * wide * 0.97));
  const pitch = Math.sqrt(wide / n);
  const list: Giant[] = [];
  for (let i = 0; i < n; i++) {
    const d = dice(seed + i * 7);
    list.push({
      x: ((i + 0.5) / n) * wide,
      y: (0.31 + i * 0.6180339887) % 1,
      // Some take more room than others.
      w: (((d & 255) / 255) ** 1.5 - 0.4) * pitch * pitch * 0.42,
      suit: 0,
    });
    list[i]!.x += (((d >>> 8) & 255) / 255 - 0.5) * pitch * 0.7;
    list[i]!.y = Math.max(0.05, Math.min(0.95, list[i]!.y + (((d >>> 16) & 255) / 255 - 0.5) * pitch * 0.7));
  }
  const step = pitch / 9;
  const [sx, sy, sn] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let round = 0; round < 9; round++) {
    sx.fill(0), sy.fill(0), sn.fill(0);
    for (let y = step / 2; y < 1; y += step) {
      yield;
      const near = list.filter((g) => Math.abs(y - g.y) < pitch * 2);
      for (let x = step / 2; x < wide; x += step) {
        let best = Infinity;
        let mine = near[0]!;
        for (const g of near) {
          const dx = x - g.x;
          const dy = y - g.y;
          const f = dx * dx + dy * dy - g.w;
          if (f < best) best = f, mine = g;
        }
        const me = list.indexOf(mine);
        sx[me]! += x, sy[me]! += y, sn[me]!++;
      }
    }
    for (let i = 0; i < n; i++) if (sn[i]! > 0) {
      list[i]!.x = sx[i]! / sn[i]!;
      list[i]!.y = sy[i]! / sn[i]!;
    }
  }
  yield;
  // Neighbours have different skins, and all of them turn up equally often.
  const used = new Float64Array(SUITS.length);
  list.sort((a, b) => a.x - b.x || a.y - b.y).forEach((g, i) => {
    const cost = SUITS.map((_, c) => used[c]! * 0.7 + (dice(seed + i * 13 + c) & 7) * 0.08);
    for (let j = 0; j < i; j++) {
      const o = list[j]!;
      const d = Math.hypot(o.x - g.x, o.y - g.y) / pitch;
      if (d < 1.9) cost[o.suit]! += d < 1.5 ? 40 : 6;
    }
    g.suit = cost.indexOf(Math.min(...cost));
    used[g.suit]!++;
  });
  return list;
}

const MOODS = [
  { mouth: 'm_grin', eyes: '', lid: 0 }, { mouth: 'm_wavy', eyes: '', lid: 0 }, { mouth: 'm_flat', eyes: '', lid: 0.36 }, { mouth: 'm_grit', eyes: 'e_tight', lid: 0 },
  { mouth: 'm_pout', eyes: '', lid: 0 }, { mouth: 'm_grin', eyes: 'e_joy', lid: 0 }, { mouth: 'm_o', eyes: '', lid: 0 }, { mouth: 'm_bored', eyes: '', lid: 0.3 },
  { mouth: 'm_grit', eyes: '', lid: 0 }, { mouth: 'm_calm', eyes: '', lid: 0.2 }, { mouth: 'm_sleep', eyes: 'e_sleep', lid: 0 }, { mouth: 'm_grin', eyes: '', lid: 0.1 },
] as const;

/**
 * Paints all pictures for a bus `shape` times as wide as high on `out` (RGBA, SHEET × SHEET). It stops after every bit of work, so
 * that it can be spread over many frames; when it is done the sheet is ready.
 */
export function* paintGiants(out: Uint8Array, d: Drawings | null, shape = SHAPE): Generator<void, void> {
  const brush = new Brush();
  if (d) yield* brush.load(d);
  out.fill(255);
  for (const [which, { at: [x0, y0, W, H], rows, bold }] of PICTURES.entries()) {
    brush.spread = 0.2 * bold;
    const list = yield* pack(shape, rows, 4711 + which * 1000);
    yield;
    // Behind them it is dark.
    for (let y = 0; y < H; y++) for (let x = 0, o = ((y0 + y) * SHEET + x0) * 4; x < W; x++, o += 4) for (let c = 0; c < 3; c++) out[o + c] = DARK[c]! * 255;
    for (const [i, g] of list.entries()) {
      yield;
      yield* giant(out, PICTURES[which]!, shape, list, g, i, brush, which);
    }
    yield;
    // The outermost pixels once more round the picture: smaller sizes of the sheet do not mix it with its neighbours.
    const copy = (x: number, y: number, fx: number, fy: number): void => {
      if (x < 0 || y < 0 || x >= SHEET || y >= SHEET) return;
      const [to, from] = [(y * SHEET + x) * 4, (fy * SHEET + fx) * 4];
      for (let c = 0; c < 4; c++) out[to + c] = out[from + c]!;
    };
    for (let k = 1; k <= 8; k++) {
      for (let y = -8; y < H + 8; y++) {
        const fy = y0 + Math.max(0, Math.min(H - 1, y));
        copy(x0 - k, y0 + y, x0, fy), copy(x0 + W - 1 + k, y0 + y, x0 + W - 1, fy);
      }
      for (let x = 0; x < W; x++) copy(x0 + x, y0 - k, x0 + x, y0), copy(x0 + x, y0 + H - 1 + k, x0 + x, y0 + H - 1);
    }
  }
}

/** Places on a giant: in the face, on the body (its edge at 1.1 all round), on hats that stick out, on scarves that do not. */
const FACE = 0;
const BODY = 1;
const HAT = 2;
const SCARF = 3;
/** A drawing on a giant, at (x · sx + dx, y · sy + dy) of its frame. */
interface Layer {
  plate: Plate | null;
  frame: number;
  sx: number;
  dx: number;
  sy: number;
  dy: number;
  a: Color;
  b: Color;
  ink: number;
}

function* giant(out: Uint8Array, picture: (typeof PICTURES)[number], shape: number, list: readonly Giant[], me: Giant, who: number, brush: Brush, which: number): Generator<void, void> {
  const { at: [x0, y0, W, H], bold } = picture;
  const px = 1 / H;
  const pitch = Math.sqrt(shape / list.length);
  // The lines to the walls and to the neighbours: which way (as a part of the distance), so that 1 is on the line.
  const lines: number[] = [];
  const add = (nx: number, ny: number, far: number): void => {
    const l = Math.max(far, pitch * 0.2);
    lines.push(nx / l, ny / l);
  };
  add(-1, 0, me.x), add(0, -1, me.y), add(1, 0, shape - me.x), add(0, 1, 1 - me.y);
  for (const o of list) {
    const l = Math.hypot(o.x - me.x, o.y - me.y);
    if (o !== me && l < pitch * 2.4) add((o.x - me.x) / l, (o.y - me.y) / l, (l * l - o.w + me.w) / (2 * l));
  }
  let area = 0;
  const reach = pitch * 1.5;
  const wall = new Float64Array(lines);
  const most = (x: number, y: number): number => {
    let m = 0;
    for (let i = 0; i < wall.length; i += 2) m = Math.max(m, x * wall[i]! + y * wall[i + 1]!);
    return m;
  };
  for (let y = -reach; y < reach; y += px * 4) for (let x = -reach; x < reach; x += px * 4) if (most(x, y) < 1) area += 16 * px * px;
  const R = 0.56 * Math.sqrt(area);
  const aa = px / R;

  // -- who it is
  const d = dice(who * 31 + which * 977 + 5);
  const look = makeLook('regular', 600 + who + which * 200);
  const [bare, clothes] = SUITS[me.suit]!;
  const [hatA, hatB, clothA, clothB] = clothes[(d >>> 3) % clothes.length]!.map((c): Color => rgb(c)) as [Color, Color, Color, Color];
  const skin = rgb(bare);
  const shade = rgb(mix(bare, mix(TOMATO, INK, 0.3), 0.3));
  const paper = rgb(PAPER);
  const cheek = rgb(TOMATO);
  const hair = rgb([mix(INK, TURQUOISE, 0.2), mix(INK, TOMATO, 0.3), PAPER, mix(INK, TURQUOISE, 0.12)][(d >>> 9) & 3]!);
  const strand = rgb(mix(INK, PINK, 0.4));
  const mood = MOODS[(d >>> 12) % MOODS.length]!;
  const turn = ((d >>> 16) & 255) / 127.5 - 1;
  const side = turn < 0 ? -1 : 1;
  const nod = (((d >>> 24) & 255) / 255 - 0.4) * 0.9;
  const lean = (((d >>> 6) & 63) / 63 - 0.5) * 0.44;
  const [cl, sl] = [Math.cos(lean) / R, Math.sin(lean) / R];
  // Boldly drawn faces are fewer people wide: larger eyes, and nothing fine.
  const fine = bold < 0.5;
  const simple = bold > 0.8;
  const eye = Math.min(1.18, look.eyeSize) * (1.12 + 0.3 * bold);
  const gap = Math.max(look.eyeGap, 0.24 * eye);
  const line = 0.065 + 0.03 * bold;
  const [cut, bow, fold] = [dice(who + 77) & 1 ? 0.22 : -0.13, dice(who + 78) & 1, 0.045 + 0.02 * bold];

  // -- what is drawn on it, from the back to the front: before the eyes and after them
  const under: Layer[] = [];
  const over: Layer[] = [];
  const lay = (to: Layer[], name: string, frame: number, x: number, y: number, sx: number, sy: number, a: Color, b: Color, ink = 1): void =>
    void to.push({ plate: brush.plate(name), frame, sx: 1 / sx, dx: -x / sx, sy: 1 / sy, dy: -y / sy, a, b, ink });
  if (fine) {
    if (look.beard?.cell === 's_goatee') lay(under, 's_goatee', FACE, 0.1 * turn, 0.7, 0.9, 0.9, hair, strand);
    else if (look.beard?.cell === 's_beard') lay(under, 's_beard', BODY, 0, 0, 1, 1, hair, strand);
    const hat = look.hat?.cell === 'c_boater' ? 'c_sun' : look.hat?.cell;
    if (look.hair) lay(under, look.hair.cell, HAT, 0, 0, 1, 1, hat ? hair : hatA, hat ? strand : hatB, 0.9);
    if (hat) lay(under, hat, hat === 'c_scarf' || hat === 'c_hijab' ? SCARF : HAT, 0, 0, side, 1, hatA, hatB);
  }
  const blind = fine && look.glasses?.cell === 'g_sun';
  if (!simple) {
    const stache = look.stache && mood.mouth !== 'm_sleep' ? look.stache.cell : null;
    const teeth = mood.mouth === 'm_grin' || mood.mouth === 'm_grit' || mood.mouth === 'm_o' || mood.mouth === 'm_sleep';
    const size = 0.98 + 0.3 * bold;
    lay(under, mood.mouth, FACE, 0.1 * turn, stache ? 0.56 : 0.47, size * side, size, teeth ? rgb(mix(TOMATO, PINK, 0.35)) : rgb(mix(bare, TOMATO, 0.5)), paper);
    if (mood.eyes && !blind) for (const s of [-1, 1]) lay(under, mood.eyes, FACE, s * gap + 0.15 * turn, -0.2 + 0.05 * nod, s * eye * 1.05, eye * 1.05, paper, paper);
    if (stache) lay(over, stache, FACE, 0.12 * turn, 0.29, 0.96, 0.96, hair, strand);
    const nose = look.noseSize * (0.9 + 0.12 * bold);
    lay(over, look.nose, FACE, 0.05 * side + 0.13 * turn, 0.04, nose * side, nose, skin, rgb(mix(PAPER, bare, 0.35)));
    if (fine) {
      if (look.glasses) lay(over, look.glasses.cell, FACE, 0.14 * turn, -0.18, 0.92 * eye, 0.92 * eye, hatB, paper);
      for (const s of [-1, 1]) lay(over, look.brow, FACE, s * (gap + 0.07) + 0.13 * turn, -0.22 - 0.33 * eye - (s === side ? 0.04 : -0.01), s * 0.86, 0.86, hair, strand);
    }
  }
  const coat = fine ? brush.plate(look.clothes.cell) : null;
  const open = !mood.eyes && !blind;
  // Twenty people high: a face in as few strokes as a face can have, and next to no ink.
  const lips = who % 3;
  const wide = [0.39, 0.255, 0.165][lips]!;
  const mouth = rgb(bare === TOMATO || bare === ORANGE ? mix(INK, TOMATO, 0.4) : TOMATO);
  const snout = rgb(bare === PINK || bare === PEACH || bare === PAPER ? mix(PINK, TOMATO, 0.45) : bare === TOMATO ? PINK : ORANGE);

  const at = new Float64Array(8);
  const draw = (l: Layer): void => brush.lay(l.plate, at[l.frame * 2]! * l.sx + l.dx, at[l.frame * 2 + 1]! * l.sy + l.dy, l.a, l.b, l.ink);
  const [i0, i1] = [Math.max(0, Math.floor(((me.x - reach) / shape) * W)), Math.min(W - 1, Math.ceil(((me.x + reach) / shape) * W))];
  const [j0, j1] = [Math.max(0, Math.floor((me.y - reach) / px)), Math.min(H - 1, Math.ceil((me.y + reach) / px))];
  for (let j = j0; j <= j1; j++) {
    if ((j - j0) % 6 === 5) yield;
    for (let i = i0; i <= i1; i++) {
      const x = ((i + 0.5) / W) * shape - me.x;
      const y = (j + 0.5) * px - me.y;
      // How near the edge, 1 = on it, rounded where two of them meet.
      let sum = 0;
      for (let q = 0; q < wall.length; q += 2) {
        const t = x * wall[q]! + y * wall[q + 1]!;
        if (t <= 0) continue;
        const t2 = t * t;
        const t4 = t2 * t2;
        sum += t4 * t4;
      }
      if (sum >= 1) continue;
      const rho = Math.sqrt(Math.sqrt(Math.sqrt(sum)));
      const body = clamp(0.5 - (rho - 1 + line) / aa);
      if (body <= 0) continue;
      const r = Math.min(1.1, rho / (1 - line));
      const k = r / (Math.sqrt(x * x + y * y) + 1e-9);
      const u = cl * x + sl * y;
      const v = cl * y - sl * x;
      const stick = k * (1 + 0.36 * r * r * r);
      const lx = x * k * 1.1;
      const ly = y * k * 1.1;
      at[FACE * 2] = u;
      at[FACE * 2 + 1] = v;
      at[BODY * 2] = lx;
      at[BODY * 2 + 1] = ly;
      at[HAT * 2] = x * stick;
      at[HAT * 2 + 1] = y * stick;
      at[SCARF * 2] = x * k * 1.16;
      at[SCARF * 2 + 1] = y * k * 1.16;

      brush.set(skin);
      // Plain colours if a giant is only a few dozen people tall.
      if (coat) brush.lay(coat, lx, ly + 0.02, clothA, clothB, 0.8);
      else if (ly > 0.62 + 0.1 * lx * lx) brush.set(clothA);
      if (!simple && (lx * 0.5 + ly * 0.866) * 0.72 + (lx * lx + ly * ly) * 0.42 > 0.92) brush.over(shade, 0.55);
      if (fine) {
        const c = Math.abs(u - 0.08 * turn) - 0.56;
        brush.over(cheek, 0.4 * smooth(0.3, 0.16, Math.sqrt(c * c + (v - 0.2) * (v - 0.2))));
      } else {
        // A cap, and its edge.
        const edge = v + 0.5 - cut * u * u;
        if (edge < 0) brush.set(edge > -0.24 && bow ? hatB : hatA);
        if (edge < fold && edge > -fold) brush.set(DARK);
      }
      for (let q = 0; q < under.length; q++) draw(under[q]!);

      if (simple) {
        const mx = (u - 0.06 * turn) / 0.5;
        const smile = v - 0.48 + (lips === 2 ? -0.1 : 0.14) * mx * mx;
        if (mx > -1 && mx < 1 && smile > 0 && smile < wide * Math.sqrt(1 - mx * mx)) brush.set(lips < 2 && smile < 0.13 ? paper : mouth);
        for (let s = -1; s <= 1; s += 2) {
          const qx = (u - s * 0.37 - 0.08 * turn) / 0.34;
          const qy = (v + 0.12) / 0.36;
          if (qx * qx + qy * qy < 1) brush.set((qx - turn * 0.4) ** 2 + (qy - nod * 0.4) ** 2 < 0.25 ? DARK : paper);
        }
        if (((u - 0.1 * turn) / 0.2) ** 2 + ((v - 0.2) / 0.22) ** 2 < 1) brush.set(snout);
      } else if (open) for (let s = -1; s <= 1; s += 2) {
        const ry = 0.31 * eye;
        const qx = (u - s * gap - 0.15 * turn) / (0.24 * eye * (1 - 0.18 * turn * s));
        const qy = (v + 0.2 - 0.05 * nod) / ry;
        const q = Math.sqrt(qx * qx + qy * qy);
        if (q > 1.5) continue;
        const soft = aa / ry;
        const lid = -1.1 + 2 * mood.lid;
        const inside = clamp(0.5 - (q - 1) / soft);
        const ex = qx - turn * 0.44;
        const ey = qy - nod * 0.44;
        brush.over(qy < lid ? shade : paper, inside);
        if (qy > lid) {
          brush.over(DARK, inside * clamp(0.5 - (Math.sqrt(ex * ex + ey * ey) - 0.44 - 0.08 * bold) / soft));
          if (fine) brush.over(paper, clamp(0.5 - (Math.sqrt((ex + 0.16) ** 2 + (ey + 0.18) ** 2) - 0.15) / soft));
        }
        if (mood.lid > 0 && q < 1) brush.over(DARK, clamp(0.5 - (Math.abs(qy - lid) - 0.12) / soft));
        brush.over(DARK, clamp(0.5 - (Math.abs(q - 1) - 0.12 - 0.07 * bold) / soft));
      }
      for (let q = 0; q < over.length; q++) draw(over[q]!);

      const o = ((y0 + j) * SHEET + x0 + i) * 4;
      out[o] = 255 * (DARK[0] + (brush.r - DARK[0]) * body);
      out[o + 1] = 255 * (DARK[1] + (brush.g - DARK[1]) * body);
      out[o + 2] = 255 * (DARK[2] + (brush.b - DARK[2]) * body);
    }
  }
}
