// The ants on their way (src/render/ants.ts, job M7-31): how many are drawn and which, how large, and what they carry.
// A column is walked past by an eye at every distance: it is never more than may be drawn, an ant that is seen from afar
// is one that is there close by, at the same place on its way, and none comes or goes at a stroke.

import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ANTS_FAR, ANTS_FINE, ANTS_PLAIN, AntFiles, TRAIL_HALF, TRAIL_START, antSize, antStays, antsFewer } from '../../src/render/ants.ts';
import { kindOf } from '../../src/render/bits.ts';
import { antFar, antHolds, antModel, antPiece } from '../../src/render/crewmodel.ts';
import { Making } from '../../src/render/making.ts';
import { ANT_MIN_GAP } from '../../src/render/placed.ts';
import { EVERY_KIND } from './candykit.ts';

/** Straight ribbons on a flat floor (y up), `long` metres each, side by side `apart` metres, as placed.ts lays them out: pieces of 0.4 m. */
function ribbons(many: number, long: number, apart: number, gap: number, speed = 0.4): { pos: Float32Array; trail: Float32Array; from: number[]; segs: number } {
  const segs = Math.ceil(long / 0.4);
  const pos = new Float32Array(many * (segs + 1) * 6);
  const trail = new Float32Array(many * (segs + 1) * 8);
  const from: number[] = [];
  let k = 0;
  for (let r = 0; r < many; r++) {
    from.push(k);
    for (let j = 0; j <= segs; j++) {
      const d = TRAIL_START + ((long - TRAIL_START) * j) / segs;
      for (const side of [-1, 1]) {
        pos.set([d, 0, r * apart + side * TRAIL_HALF], k * 3);
        trail.set([d, side, gap, speed], k * 4);
        k++;
      }
    }
  }
  return { pos, trail, from, segs };
}

/** Everyone drawn for an eye there: where along the way, to which side, how large, and which level. */
interface Seen {
  x: number;
  z: number;
  size: number;
  level: 'fine' | 'plain' | 'far';
  carries: number;
}
function watcher(way: ReturnType<typeof ribbons>, zone = 1): { at: (x: number, y: number, z: number, time?: number) => Seen[]; ants: AntFiles } {
  const eye = new Vector3();
  const time = { value: 0 };
  const making = new Making();
  const ants = new AntFiles({ uCamPos: { value: eye }, uTime: time }, making, false);
  return {
    ants,
    at(x, y, z, t = 0) {
      eye.set(x, y, z);
      time.value = t;
      ants.begin();
      for (const f of way.from) ants.tally(way.pos, way.trail, f, way.segs);
      ants.settle();
      for (const f of way.from) ants.walk(way.pos, way.trail, f, way.segs, zone);
      ants.end(making);
      return (['fine', 'plain', 'far'] as const).flatMap((level) => {
        const l = ants[level];
        return Array.from({ length: l.n }, (_, i) => ({ x: l.at[i * 4], z: l.at[i * 4 + 2], size: l.up[i * 4 + 3], level, carries: l.ahead[i * 4 + 3] }));
      });
    },
  };
}

describe('which ants stay where there are fewer of them', () => {
  it('keeps every second one, every fourth and so on, evenly, and those of the second file between those of the first', () => {
    for (let halved = 0; halved < 9; halved++) {
      const every = 2 ** halved;
      const stay = [0, 1].map((file) => Array.from({ length: 4 * every }, (_, i) => i - 2 * every).filter((n) => antStays(n, file, halved) === 1));
      for (const list of stay) {
        expect(list).toHaveLength(4);
        for (let i = 1; i < list.length; i++) expect(list[i] - list[i - 1]).toBe(every);
      }
      if (halved === 0) continue;
      // (the second file walks half a step behind the first)
      const between = ((((stay[1][0] - 0.5 - stay[0][0]) % every) + every) % every) / every;
      expect(between, `halved ${halved} times`).toBeGreaterThanOrEqual(0.25);
      expect(between, `halved ${halved} times`).toBeLessThanOrEqual(0.7);
    }
  });

  it('never brings one back as they become fewer, and lets each go little by little', () => {
    for (const file of [0, 1]) {
      for (let n = -40; n < 40; n++) {
        let was = 1;
        for (let fewer = 0; fewer <= 8; fewer += 0.02) {
          const now = antStays(n, file, fewer);
          expect(now).toBeLessThanOrEqual(was);
          expect(was - now).toBeLessThan(0.07);
          was = now;
        }
      }
    }
  });
});

describe('a column of ants, near and far', () => {
  it('is never more than may be drawn, however long the columns and close the ants, wherever one stands', () => {
    // as much way as is ever drawn (400 m), at the closest they walk
    for (const way of [ribbons(8, 50, 1.5, ANT_MIN_GAP), ribbons(16, 25, 0.4, ANT_MIN_GAP), ribbons(1, 400, 0, ANT_MIN_GAP)]) {
      const { at, ants } = watcher(way);
      for (const [x, y, z] of [[1, 1.7, 1], [10, 1.7, -3], [12, 1.7, 6], [25, 1.7, 5], [-8, 1.7, 2], [20, 1.7, 30], [60, 12, 20], [200, 1.7, 8]]) {
        const seen = at(x, y, z);
        const count = (level: string): number => seen.filter((s) => s.level === level).length;
        expect(count('fine')).toBeLessThanOrEqual(ANTS_FINE);
        expect(count('plain')).toBeLessThanOrEqual(ANTS_PLAIN);
        // (at the limit some would be left out in the middle of their way)
        expect(count('far'), `from ${x}, ${y}, ${z}`).toBeLessThan(ANTS_FAR);
        expect(ants.drawn).toEqual([count('fine'), count('plain'), count('far')]);
        // the ones with something to carry come first, about half of them all
        for (const [files, most] of [[ants.fine, ANTS_FINE], [ants.plain, ANTS_PLAIN]] as const) {
          expect(Array.from({ length: files.n }, (_, i) => files.ahead[i * 4 + 3] >= 0)).toEqual(Array.from({ length: files.n }, (_, i) => i < files.carriers));
          expect(files.carriers).toBeLessThanOrEqual(0.6 * most);
        }
        expect(seen.every((s) => Number.isFinite(s.x + s.z + s.size) && s.size > 0)).toBe(true);
      }
    }
  });

  it('shows from afar ants that are there close by, each at its place on the way', () => {
    const { at } = watcher(ribbons(1, 30, 0, 0.06));
    const place = (s: Seen): string => `${s.x.toFixed(3)} ${s.carries >= 0 ? 'home' : 'out'}`;
    for (const time of [0, 7.3, 4000.5]) {
      // from right over it nobody is left out
      const all = new Set([1, 5, 9, 13, 17, 21, 25, 29].flatMap((x) => at(x, 1.7, 0, time).filter((s) => Math.abs(s.x - x) < 2.2).map(place)));
      expect(all.size).toBeGreaterThan(900);
      let before = Infinity;
      for (const away of [12, 20, 35, 50]) {
        const seen = at(15, 1.7, away, time);
        expect(seen.filter((s) => !all.has(place(s))), `${away} m off`).toEqual([]);
        // no more the farther off, but always a column
        expect(seen.length).toBeLessThanOrEqual(before);
        expect(seen.length).toBeGreaterThan(20);
        before = seen.length;
      }
      expect(before).toBeLessThan(at(15, 1.7, 12, time).length / 1.5);
    }
  });

  it('lets none come or go at a stroke, nor grow or shrink by much from one step to the next', () => {
    const { at } = watcher(ribbons(1, 24, 0, ANT_MIN_GAP));
    const key = (s: Seen): string => `${s.x.toFixed(3)} ${s.carries >= 0 ? 'home' : 'out'}`;
    let was = new Map<string, number>();
    for (let away = 62; away > 1; away -= 0.05) {
      const now = new Map(at(12, 1.7, away).map((s) => [key(s), s.size] as const));
      for (const k of new Set([...was.keys(), ...now.keys()])) {
        const change = Math.abs((now.get(k) ?? 0) - (was.get(k) ?? 0));
        if (away < 61.9) expect(change, `${k}, ${away.toFixed(2)} m off`).toBeLessThan(0.14);
      }
      was = now;
    }
  });

  it('can be made out as ants out to fifty metres, with glaze between two of them', () => {
    // a window 800 pixels high, 60 degrees: so many pixels a metre is, one metre off
    const pixels = 400 / Math.tan(Math.PI / 6);
    const long = Math.max(...EVERY_KIND.map((k) => 2 * antHolds(k).half[0]));
    for (let d = 7; d <= 50; d += 0.5) {
      expect((antSize(d) * 0.06 * pixels) / d, `an ant ${d} m off`).toBeGreaterThan(2);
      // in one lane: two files, halved so often that the next is this far on
      const fewer = 2 ** antsFewer(d, ANT_MIN_GAP, 0);
      if (d >= 11) expect(ANT_MIN_GAP * fewer, `the way from one to the next, ${d} m off`).toBeGreaterThan(1.3 * long * antSize(d));
    }
    // and nowhere are they drawn larger than their box
    expect(antSize(60) * 0.06).toBeLessThan(0.23);
  });
});

describe('what the ants carry', () => {
  it('is a piece of its topping, held clear of the glaze and of the ant, no longer than there is room for in a file', () => {
    const top = Math.max(...antModel(true).b.pos.filter((_, i) => i % 3 === 2));
    EVERY_KIND.forEach((kind) => {
      const tp = kindOf(kind);
      for (const [fine, which] of [[true, 0], [true, tp.variants.length - 1], [false, 0]] as const) {
        const { pos } = antPiece(kind, fine, which);
        const along = (c: number): number[] => pos.filter((_, i) => i % 3 === c);
        const [x, , z] = [0, 1, 2].map(along);
        expect(Math.min(...z), tp.id).toBeGreaterThan(0.4 * top);
        expect(Math.max(...z), tp.id).toBeGreaterThan(1.5 * top);
        expect(Math.max(...x) - Math.min(...x), tp.id).toBeLessThan(2 * ANT_MIN_GAP);
      }
    });
  });

  it('is told by its zone: only the pieces of the zones they work in are drawn, over all of them, and those far off carry theirs themselves', () => {
    for (const zone of [1, 5, 6, 10]) {
      const { at, ants } = watcher(ribbons(1, 20, 0, 0.06), zone);
      const seen = at(4, 1.7, 0.5);
      expect(new Set(seen.filter((s) => s.carries >= 0).map((s) => s.carries >> 3))).toEqual(new Set([zone]));
      for (const level of ['fine', 'plain'] as const) {
        const shown = ants[level].pieces.map((m, z) => (m.visible ? z : -1)).filter((z) => z >= 0);
        expect(shown, level).toEqual([zone]);
      }
      expect(ants.far.pieces).toHaveLength(0);
    }
    // on another plate they carry its pieces, and back on the first the very ones they had: nothing is made anew
    const { at, ants } = watcher(ribbons(1, 20, 0, 0.06), 1);
    at(4, 1.7, 0.5);
    const held = (): unknown[] => (['fine', 'plain'] as const).flatMap((level) => [ants[level].pieces[1].geometry, ants[level].pieces[1].material]);
    const donut = held();
    ants.serve(1);
    at(4, 1.7, 0.5);
    const bagel = held();
    donut.forEach((x, i) => expect(bagel[i]).not.toBe(x));
    ants.serve(0);
    at(4, 1.7, 0.5);
    held().forEach((x, i) => expect(x).toBe(donut[i]));
    ants.serve(1);
    at(4, 1.7, 0.5);
    held().forEach((x, i) => expect(x).toBe(bagel[i]));
    // (theirs is a part of the model: a ball drawn out to the size it has there)
    const { b, piece } = antFar();
    expect(piece).toBeGreaterThan(5);
    expect(b.pos.length / 3).toBeGreaterThan(piece + 5);
  });
});
