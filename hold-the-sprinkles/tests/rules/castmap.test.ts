// The shadows of what stands on the glaze (src/render/castmap.ts): each thing is a few upright boxes there, drawn into one small
// picture. Two things can go wrong with that unseen. The picture holds so many boxes, and what is added after them casts nothing:
// here the fullest donut the game allows is counted. And a model can be made anew while its boxes stay as they were: here the
// shadow of each model, and the shadow of its boxes, are laid on the glaze from four sides and held against each other.

import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { CREW, INLET_CAP } from '../../src/content/crew.ts';
import { FINDS } from '../../src/content/finds.ts';
import { PASS_PROPS } from '../../src/content/pass.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { MeshBuilder } from '../../src/render/build.ts';
import {
  CAST_BOT,
  CAST_CAP,
  CAST_COLONY,
  CAST_DECK,
  CAST_DRIVER,
  CAST_FLAG,
  CAST_GLAZIER,
  CAST_INLET,
  CAST_PLAYER,
  CAST_POST,
  CAST_PROPS,
  CAST_TOWER,
} from '../../src/render/castmap.ts';
import { BOT_BRUSH } from '../../src/render/crewmodel.ts';
import * as crew from '../../src/render/crewmodel.ts';
import { ZIP_TOP } from '../../src/render/crewview.ts';
import * as glazier from '../../src/render/glaziermodel.ts';
import { PROPS, RAIL_CHECK, newPassLive, railPlace } from '../../src/render/passprops.ts';
import type { SignAtlas } from '../../src/render/signs.ts';
import { driverModel } from '../../src/render/staffmodel.ts';

/** Numbers a box is given by: x, y, half length, half width, corner radius, from and to what height, how dark. */
const BOX = 8;
const boxes = (shape: readonly number[]): number => shape.length / BOX;

const SHAPES: Readonly<Record<string, readonly number[]>> = {
  bot: CAST_BOT,
  colony: CAST_COLONY,
  driver: CAST_DRIVER,
  flag: CAST_FLAG,
  glazier: CAST_GLAZIER,
  inlet: CAST_INLET,
  player: CAST_PLAYER,
  post: CAST_POST,
  tower: CAST_TOWER,
  ...CAST_PROPS,
};

/** Centimetres a square of the glaze is wide here, and how many squares a side. */
const SQ = 0.02;
const N = 400;
/** A hand's breadth, in squares: shadows of what stands a metre high have edges softer than that. */
const HAND = 4;

/** The shadow of a model on flat glaze, the lamp's slope (sx, sy): 1 where a square lies in it. */
function modelShadow(geos: readonly BufferGeometry[], sx: number, sy: number): Uint8Array {
  const out = new Uint8Array(N * N);
  for (const g of geos) {
    const p = g.getAttribute('position').array;
    const ix = g.index?.array;
    for (let t = 0; t < (ix ?? p).length / (ix ? 1 : 3); t += 3) {
      const q: number[] = [];
      for (let k = 0; k < 3; k++) {
        const i = (ix ? ix[t + k] : t + k) * 3;
        const z = Math.max(0, p[i + 2]);
        q.push((p[i] - sx * z) / SQ + N / 2, (p[i + 1] - sy * z) / SQ + N / 2);
      }
      const [ax, ay, bx, by, cx, cy] = q;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      const x1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx)));
      const y1 = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)));
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= y1; y++) {
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= x1; x++) {
          const [px, py] = [x + 0.5, y + 0.5];
          const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
          const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
          if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) out[y * N + x] = 1;
        }
      }
    }
  }
  return out;
}

/** The same of a shape's boxes. */
function shapeShadow(shape: readonly number[], sx: number, sy: number): Uint8Array {
  const out = new Uint8Array(N * N);
  for (let i = 0; i < shape.length; i += BOX) {
    const [bx, by, hl, hw, r, z0, z1] = shape.slice(i, i + 7);
    const steps = Math.max(2, Math.ceil(((z1 - z0) * Math.hypot(sx, sy)) / SQ) + 1);
    for (let k = 0; k < steps; k++) {
      const z = z0 + ((z1 - z0) * k) / (steps - 1);
      const [mx, my] = [bx - sx * z, by - sy * z];
      const x1 = Math.min(N - 1, Math.floor((mx + hl) / SQ + N / 2));
      const y1 = Math.min(N - 1, Math.floor((my + hw) / SQ + N / 2));
      for (let y = Math.max(0, Math.floor((my - hw) / SQ + N / 2)); y <= y1; y++) {
        for (let x = Math.max(0, Math.floor((mx - hl) / SQ + N / 2)); x <= x1; x++) {
          const qx = Math.max(0, Math.abs((x + 0.5 - N / 2) * SQ - mx) - (hl - r));
          const qy = Math.max(0, Math.abs((y + 0.5 - N / 2) * SQ - my) - (hw - r));
          if (qx * qx + qy * qy <= r * r) out[y * N + x] = 1;
        }
      }
    }
  }
  return out;
}

/** A shadow and everything within HAND squares of it, across or along. */
function grown(a: Uint8Array): Uint8Array {
  const wide = new Uint8Array(N * N);
  const out = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (a[y * N + x] === 0) continue;
      for (let i = Math.max(0, x - HAND); i <= Math.min(N - 1, x + HAND); i++) wide[y * N + i] = 1;
    }
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (wide[y * N + x] === 0) continue;
      for (let j = Math.max(0, y - HAND); j <= Math.min(N - 1, y + HAND); j++) out[j * N + x] = 1;
    }
  }
  return out;
}

/**
 * How far apart the shadows of a model and of its boxes are: what either has that lies more than a hand's breadth outside the other,
 * as a share of the model's, the worst of four sides.
 */
function apart(geos: readonly BufferGeometry[], shape: readonly number[], slope = 0.7): number {
  let worst = 0;
  for (let k = 0; k < 4; k++) {
    const turn = 0.6 + (k * Math.PI) / 2;
    const a = modelShadow(geos, slope * Math.cos(turn), slope * Math.sin(turn));
    const b = shapeShadow(shape, slope * Math.cos(turn), slope * Math.sin(turn));
    const [aWide, bWide] = [grown(a), grown(b)];
    let off = 0;
    let all = 0;
    for (let i = 0; i < a.length; i++) {
      off += (a[i] & (1 - bWide[i])) + (b[i] & (1 - aWide[i]));
      all += a[i];
    }
    worst = Math.max(worst, off / all);
  }
  return worst;
}

const atlas = { add: () => ({ u0: 0, v0: 0, u1: 1, v1: 1 }) } as unknown as SignAtlas;
/** One piece of the Pass's furniture, its signs with it. */
function furniture(id: keyof typeof PROPS): BufferGeometry[] {
  const [solid, signs] = [new MeshBuilder(), new MeshBuilder()];
  PROPS[id](solid, signs, atlas, newPassLive());
  return made(solid, signs);
}

const made = (...models: readonly MeshBuilder[]): BufferGeometry[] => models.filter((m) => m.triangles > 0).map((m) => m.geometry());

describe('the shadows of what stands on the glaze', () => {
  it('has room for the fullest donut the game allows: every permit used, and every find lying bare', () => {
    const most = (id: string): number => CREW.find((c) => c.id === id)!.cap;
    // (and a check in every place of the Pass's rail)
    const pass = PASS_PROPS.reduce((n, p) => n + boxes(CAST_PROPS[p.id]), 1 + newPassLive().rail.length);
    const placed = INLET_CAP * boxes(CAST_INLET) + most('posts') * boxes(CAST_POST) + most('ants') * boxes(CAST_COLONY) + boxes(CAST_FLAG);
    // (the Glazier's deck and a busbot's brush are as wide as they clear: one box more each; the housefly is one)
    const riding = boxes(CAST_GLAZIER) + 1 + boxes(CAST_DRIVER);
    const bots = most('bots') * (boxes(CAST_BOT) + 1);
    const all = Math.max(riding, boxes(CAST_PLAYER)) + pass + placed + FINDS.length + bots + 2 * boxes(CAST_TOWER) + 1;
    if (process.env.HTS_AGREE) process.stderr.write(`the fullest donut: ${all} boxes\n`);
    expect(all).toBeLessThanOrEqual(CAST_CAP);
  });

  it.each(Object.keys(SHAPES))('%s: eight numbers a box, each of them a size', (name) => {
    const shape = SHAPES[name];
    expect(shape.length % BOX).toBe(0);
    for (let i = 0; i < shape.length; i += BOX) {
      const [, , hl, hw, r, z0, z1, dark] = shape.slice(i, i + BOX);
      expect(r).toBeGreaterThan(0);
      expect(Math.min(hl, hw)).toBeGreaterThanOrEqual(r);
      expect(z0).toBeGreaterThanOrEqual(0);
      expect(z1).toBeGreaterThan(z0);
      expect(dark).toBeGreaterThan(0);
      expect(dark).toBeLessThanOrEqual(1);
    }
  });

  // (a deck and a busbot's brush are as wide as they clear, so whoever draws them adds their box: renderer.ts, crewview.ts)
  const deck = STAT_DEFAULTS.deckWidth;
  const sweep = STAT_DEFAULTS.botWidth;
  const roller = (): MeshBuilder => {
    const b = new MeshBuilder();
    b.push().translate(BOT_BRUSH.x, 0, BOT_BRUSH.z).append(crew.botBrush(sweep)).pop();
    return b;
  };
  // (the rail's model has a check in every place, those that are empty in play too)
  const places = 1 + newPassLive().rail.length;
  const checks = Array.from({ length: places }, (_, i) => [RAIL_CHECK.x, railPlace(i, places).y, 0.01, RAIL_CHECK.w / 2, 0.01, RAIL_CHECK.z - RAIL_CHECK.h / 2, RAIL_CHECK.z + RAIL_CHECK.h / 2, 0.9]).flat();
  it.each([
    ['an inlet', () => made(crew.inletModel()), CAST_INLET],
    ['a suction post', () => made(crew.postModel(), crew.domeGlass()), CAST_POST],
    ['a box of ants', () => made(crew.colonyModel()), CAST_COLONY],
    ['the flag', () => made(crew.flagModel()), CAST_FLAG],
    ['a busbot', () => made(crew.botModel(sweep), roller()), [...CAST_BOT, BOT_BRUSH.x, 0, BOT_BRUSH.r, sweep / 2, 0.03, 0, BOT_BRUSH.r * 2, 1]],
    ['a tower of the zip line', () => made(crew.towerModel(ZIP_TOP)), CAST_TOWER],
    [
      'the Glazier with its deck and its driver',
      () => made(glazier.bodyModel(), glazier.glassModel(), glazier.deckModel(deck), driverModel(true)),
      [...CAST_GLAZIER, ...CAST_DRIVER, CAST_DECK.x, 0, CAST_DECK.hl, deck / 2, CAST_DECK.r, CAST_DECK.z0, CAST_DECK.z1, 1],
    ],
    ...PASS_PROPS.map((p) => [`the Pass: ${p.id}`, () => furniture(p.id), p.id === 'rail' ? [...CAST_PROPS.rail, ...checks] : CAST_PROPS[p.id]] as const),
  ] as const)('%s: the boxes cast the shadow of the model', (name, model, shape) => {
    const is = apart(model(), shape);
    if (process.env.HTS_AGREE) process.stderr.write(`${name}: ${is.toFixed(3)}\n`);
    expect(is).toBeLessThan(0.05);
  });
});
