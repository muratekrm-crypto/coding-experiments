// What the far field takes a zone's candy to look like (src/render/shapes.ts farLookOf, EVENLY; donut.ts), against
// the candy itself: pieces strewn by the grid's own rules (one to a place, moved about in it, turned every way),
// drawn into a buffer along the line of sight. How much of the glaze they hide, how much of what is seen of them
// is their tops, which way those are turned and how open to the light they lie: a piece that hides parts of itself
// (a crumpled leaf, a curl) and pieces that stand evenly and not at random are easy to get wrong by a fifth, and
// then the ground a few metres off is another colour than the ground at the player's feet.
import { describe, expect, it } from 'vitest';
import { PLATES } from '../../src/content/plates.ts';
import type { ToppingDef } from '../../src/content/toppings.ts';
import { DENSITY, DU, DV, R_MAJOR, R_TUBE, SLOT_JITTER } from '../../src/sim/geom.ts';
import { PATTERNS, bandCover, patternCover } from '../../src/render/pattern.ts';
import { EVENLY, FAR_DEPTHS, FAR_ELEVATIONS, ballOf, contactAt, farLookOf, isThinShape, modelsOf, paintedFaces, sprinkleModel, toneShare, tonedMean, type Seen } from '../../src/render/shapes.ts';

const CELL_U = R_MAJOR * DU;
const CELL_V = R_TUBE * DV;
/** The share of the grid's places that have a piece on an untouched donut. */
const FILL = (DENSITY * CELL_U * CELL_V) / 16;

function roller(seed: number): () => number {
  let s = seed;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

interface Strewn {
  /** The share of the glaze hidden. */
  cover: number;
  /** Of what is seen of the pieces: the share of tops, and the tops' mean normal and how light they are (contact shading and tone). */
  top: number;
  topOut: number;
  topUp: number;
  topContact: number;
}

/** A square of pieces, `cells` by `cells`, seen `deg` degrees up along the ring. */
function strewn(tp: ToppingDef, deg: number, share: number, seed: number, cells = 16, step = 0.0045): Strewn {
  const roll = roller(seed);
  // (a kind of which each colour is a seed of its own, content/plates.ts, is as many models, one like another)
  const models = Array.from({ length: modelsOf(tp) }, (_, which) => {
    const geo = sprinkleModel(tp, ballOf(tp)[0] > 0 ? -1 : 0, which);
    return { p: geo.getAttribute('position').array as Float32Array, q: geo.getAttribute('normal').array as Float32Array };
  });
  const e = (deg * Math.PI) / 180;
  const cot = 1 / Math.tan(e);
  const stepU = Math.min(0.012, step * Math.max(1, cot * 0.4));
  const nx = Math.round((cells * CELL_U) / stepU);
  const ny = Math.round((cells * CELL_V) / step);
  const nearest = new Float32Array(nx * ny).fill(-1);
  const up = new Float32Array(nx * ny);
  const out = new Float32Array(nx * ny);
  const open = new Float32Array(nx * ny);
  const w = new Float64Array(9);
  const n = new Float64Array(9);
  const thin = isThinShape(tp.shape);
  // (a face's own tone counts with how open it lies, as in the table)
  const tones = new Map<number, number>();
  const bright = (tone: number): number => {
    if (tp.finish.tones === 0) return 1;
    const key = Math.round(tone * 100);
    let b = tones.get(key);
    if (b === undefined) tones.set(key, (b = toneShare(tp, key / 100)));
    return b;
  };
  const lie = ballOf(tp)[0] > 0 ? 0 : 0.3;
  for (let k = 0; k < cells * cells * 16; k++) {
    if (roll() >= FILL * share) continue;
    const cell = k >> 4;
    const x0 = ((cell % cells) + ((k & 3) + 0.5 + (roll() - 0.5) * 2 * SLOT_JITTER) / 4) * CELL_U;
    const y0 = (Math.floor(cell / cells) + (((k >> 2) & 3) + 0.5 + (roll() - 0.5) * 2 * SLOT_JITTER) / 4) * CELL_V;
    const turn = roll() * Math.PI * 2;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const size = 0.9 + 0.2 * roll();
    const lean = (roll() - 0.5) * lie;
    const { p, q } = models[models.length > 1 ? Math.floor(roll() * models.length) : 0];
    for (let i = 0; i < p.length; i += 9) {
      for (let j = 0; j < 9; j += 3) {
        const lx = p[i + j] * size;
        const ly = p[i + j + 1] * size;
        w[j] = x0 + c * lx - s * ly;
        w[j + 1] = y0 + s * lx + c * ly;
        w[j + 2] = p[i + j + 2] * size + lx * lean;
        const mx = q[i + j] - q[i + j + 2] * lean;
        const mz = q[i + j + 2] + q[i + j] * lean;
        n[j] = c * mx - s * q[i + j + 1];
        n[j + 1] = s * mx + c * q[i + j + 1];
        n[j + 2] = mz;
      }
      const ux = w[3] - w[0], uy = w[4] - w[1], uz = w[5] - w[2];
      const vx = w[6] - w[0], vy = w[7] - w[1], vz = w[8] - w[2];
      // (the eye is toward less x, `deg` up)
      const facing = -(uy * vz - uz * vy) * Math.cos(e) + (ux * vy - uy * vx) * Math.sin(e) > 0;
      if (!facing && !thin) continue;
      const side = facing ? 1 : -1;
      const ax = w[0] + w[2] * cot, bx = w[3] + w[5] * cot, dx = w[6] + w[8] * cot;
      const area = (bx - ax) * (w[7] - w[1]) - (w[4] - w[1]) * (dx - ax);
      if (Math.abs(area) < 1e-12) continue;
      const i0 = Math.ceil(Math.min(ax, bx, dx) / stepU - 0.5), i1 = Math.floor(Math.max(ax, bx, dx) / stepU - 0.5);
      const j0 = Math.ceil(Math.min(w[1], w[4], w[7]) / step - 0.5), j1 = Math.floor(Math.max(w[1], w[4], w[7]) / step - 0.5);
      for (let j = j0; j <= j1; j++) {
        const y = (j + 0.5) * step;
        for (let ii = i0; ii <= i1; ii++) {
          const x = (ii + 0.5) * stepU;
          const a = ((bx - x) * (w[7] - y) - (w[4] - y) * (dx - x)) / area;
          const b = ((dx - x) * (w[1] - y) - (w[7] - y) * (ax - x)) / area;
          const d = 1 - a - b;
          if (a < 0 || b < 0 || d < 0) continue;
          const z = a * w[2] + b * w[5] + d * w[8];
          const o = (((j % ny) + ny) % ny) * nx + (((ii % nx) + nx) % nx);
          if (z < 0 || z <= nearest[o]) continue;
          nearest[o] = z;
          const nX = a * n[0] + b * n[3] + d * n[6], nY = a * n[1] + b * n[4] + d * n[7], nZ = a * n[2] + b * n[5] + d * n[8];
          const l = Math.sqrt(nX * nX + nY * nY + nZ * nZ);
          up[o] = (nZ / l) * side;
          out[o] = (-nX / l) * side;
          open[o] = contactAt((a * p[i + 2] + b * p[i + 5] + d * p[i + 8]) / tp.thickness, tp.finish.foot) * bright(l);
        }
      }
    }
  }
  let hit = 0;
  let tops = 0;
  const sum = [0, 0, 0];
  for (let o = 0; o < nearest.length; o++) {
    if (nearest[o] < 0) continue;
    hit++;
    if (up[o] <= Math.SQRT1_2) continue;
    tops++;
    sum[0] += out[o];
    sum[1] += up[o];
    sum[2] += open[o];
  }
  const l = Math.hypot(sum[0], sum[1]) || 1;
  return { cover: hit / nearest.length, top: tops / hit, topOut: sum[0] / l, topUp: sum[1] / l, topContact: sum[2] / tops };
}

/** The far field's own reckoning (donut.ts): between the elevations and the depths its table is kept at. */
function reckoned(tp: ToppingDef, deg: number, share: number): Strewn {
  const look = farLookOf(tp);
  const n = DENSITY * share;
  let e = 0;
  while (e < FAR_ELEVATIONS.length - 2 && deg > FAR_ELEVATIONS[e + 1]) e++;
  const f = (deg - FAR_ELEVATIONS[e]) / (FAR_ELEVATIONS[e + 1] - FAR_ELEVATIONS[e]);
  const sin = (x: number): number => Math.sin((x * Math.PI) / 180);
  const hides = (look.hides[e] * sin(FAR_ELEVATIONS[e]) * (1 - f) + look.hides[e + 1] * sin(FAR_ELEVATIONS[e + 1]) * f) / sin(deg);
  const evenly = 1 + EVENLY * FILL * share;
  const at = Math.min(FAR_DEPTHS.length - 1, Math.log2(1 + n * evenly * Math.max(hides - look.top, 0)));
  const d = Math.min(FAR_DEPTHS.length - 2, Math.floor(at));
  const get = (k: keyof Seen): number => {
    const row = (r: Seen[]): number => r[d][k] * (1 - (at - d)) + r[d + 1][k] * (at - d);
    return row(look.seen[e]) * (1 - f) + row(look.seen[e + 1]) * f;
  };
  return { cover: 1 - Math.exp(-n * evenly * hides), top: get('top'), topOut: get('topOut'), topUp: get('topUp'), topContact: get('topContact') };
}

describe('the far field shows what the candy itself would', () => {
  for (const [tp, plate] of PLATES.flatMap((p) => p.toppings.map((t) => [t, p] as const))) {
    it(`${tp.id} (${plate.id}): hides as much of the glaze, and shows as much of its tops`, () => {
      const zone = plate.zones.findIndex((z) => plate.toppings[z.topping] === tp) + 1;
      expect(zone).toBeGreaterThan(0);
      // about eight metres off, and twenty, on untouched ground; and eight with a third of it left
      for (const [deg, share] of [[12, 1], [5, 1], [12, 0.33]] as const) {
        const real = strewn(tp, deg, share, 100 + zone);
        const far = reckoned(tp, deg, share);
        const at = `${tp.id}, ${deg} degrees up, ${share} of it left`;
        expect(Math.abs(far.cover - real.cover), `${at}: cover ${far.cover.toFixed(3)} for ${real.cover.toFixed(3)}`).toBeLessThan(0.045);
        expect(Math.abs(far.top - real.top), `${at}: tops ${far.top.toFixed(3)} for ${real.top.toFixed(3)}`).toBeLessThan(0.12);
        const turned = Math.acos(Math.min(1, far.topOut * real.topOut + far.topUp * real.topUp)) * (180 / Math.PI);
        expect(turned, `${at}: the tops turned ${turned.toFixed(1)} degrees another way`).toBeLessThan(7);
        expect(Math.abs(far.topContact - real.topContact), `${at}: the tops' shading ${far.topContact.toFixed(3)} for ${real.topContact.toFixed(3)}`).toBeLessThan(0.08);
      }
    });
  }
});

describe('the faces of the pieces the frosting paints one by one (paintedFaces)', () => {
  it('are bright and dull about the same mean, and all of one brightness where the modelled ones are', () => {
    for (const tp of PLATES.flatMap((p) => p.toppings)) {
      const { dull, bright, share } = paintedFaces(tp);
      expect(bright * share + dull * (1 - share), tp.id).toBeCloseTo(1, 9);
      expect(dull, tp.id).toBeGreaterThan(0.4);
      if (tp.finish.tones === 0 && tp.finish.metal === 0) expect([dull, bright], tp.id).toEqual([1, 1]);
      // (a sesame seed is of one colour but for its paler tip: its faces are all but one)
      else expect(bright / dull, tp.id).toBeGreaterThan(tp.shape === 'drop' ? 1.03 : 1.2);
    }
  });
});

describe('the colour-blind marks far off (D556)', () => {
  it('keep their share of a piece in a pixel that takes in all of it and more, and stop at its ends', () => {
    PATTERNS.forEach((p, id) => {
      for (const x of [-0.6, -0.5, -0.2, 0, 0.35, 0.5]) {
        const seen = (w: number): number => (p.along ? bandCover(x, w, 0, 0.5) : p.across.reduce((sum, [a, b]) => sum + bandCover(x, w, a, b), 0));
        for (const w of [2.2, 8]) expect(seen(w), `${p.key}, a footprint of ${w} pieces about ${x}`).toBeCloseTo(patternCover(id), 6);
        // (and in a pixel far smaller than the piece it is there or it is not)
        const at = Math.max(-0.5, Math.min(0.5, x));
        const on = p.along ? at > 0 : p.across.some(([a, b]) => at >= a && at <= b);
        if (x !== 0) expect(seen(1e-4), `${p.key} at ${x}`).toBeCloseTo(on ? 1 : 0, 6);
      }
    });
  });

  it('cover on a long piece, seen from afar, the share of its length they are drawn on', () => {
    // (a jimmy's faces run from end to end of it: looked at in a few places each, its stripes came out a quarter too broad)
    for (const tp of PLATES[0].toppings.slice(0, 2)) {
      expect(tp.shape).toBe('jimmy');
      PATTERNS.forEach((p, id) => {
        const share = 1 - tonedMean(tp, [1, 1, 1], [1, 1, 1], [0, 0, 0], id)[0];
        expect(Math.abs(share - patternCover(id)), `${tp.id}, ${p.key}: ${share.toFixed(3)}`).toBeLessThan(0.02);
      });
    }
  });
});
