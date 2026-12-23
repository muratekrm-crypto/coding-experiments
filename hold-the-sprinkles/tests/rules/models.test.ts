// How the things made to be looked at are made: the tools in the hand, everything on the Pass, and the 25 finds
// (src/render/build.ts, handtools.ts, passprops.ts, findmodels.ts), and the things that only the menus' photographs
// show (shopmodels.ts, photoshots.ts). What they may cost in triangles; that what is
// round is lit as round and a corner is softened as a real one is; that nothing on the Pass is a front with a bare
// back; and that one cannot see into a model from where a player can stand. Geometry only: no WebGL.

import { BufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { HANDBOOK } from '../../src/content/handbook.ts';
import { PASS_PROPS } from '../../src/content/pass.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { MeshBuilder } from '../../src/render/build.ts';
import { buildFind } from '../../src/render/finds.ts';
import * as tools from '../../src/render/handtools.ts';
import { buildPass } from '../../src/render/pass.ts';
import { PROPS, lockerLamp, newPassLive } from '../../src/render/passprops.ts';
import { allPhotos } from '../../src/render/photoshots.ts';
import { PAGE_PHOTO } from '../../src/ui/handbookdata.ts';
import type { SignAtlas } from '../../src/render/signs.ts';
import { KINDS, grainBytes } from '../../src/render/surface.ts';
import { FORK_SHOWN, poseHand } from './handshape.ts';
import { newSim } from './helpers.ts';
import { blank, edgesOf, holes, lookAt } from './lookat.ts';

/** Signs are pictures drawn on a canvas; here only where they stand matters. */
const atlas = { add: () => ({ u0: 0, v0: 0, u1: 1, v1: 1 }) } as unknown as SignAtlas;

/** A prop alone, its signs last: how many of its triangles are not signs. */
function prop(id: keyof typeof PROPS): { b: MeshBuilder; solid: number } {
  const b = new MeshBuilder();
  const signs = new MeshBuilder();
  PROPS[id](b, signs, atlas, newPassLive());
  const solid = b.triangles;
  b.append(signs);
  return { b, solid };
}

function find(k: number): MeshBuilder {
  const b = new MeshBuilder();
  buildFind(k, b);
  return b;
}

const trianglesOf = (g: BufferGeometry): number => (g.getIndex() ?? g.getAttribute('position')).count / 3;

/** The parts of the tools, by name. */
const PARTS: [string, MeshBuilder][] = [
  ['tweezers, an arm', tools.tweezerArm(1)],
  ['tweezers, the heel', tools.tweezerHeel()],
  ['brush', tools.brushModel()],
  ['scraper, the blade', tools.bladeModel()],
  ['scraper, the pole', tools.poleModel()],
  ['scraper, the grip', tools.dGripModel()],
  ['vac', tools.vacModel()],
  ['remote', tools.remoteModel()],
  ['fork', tools.forkModel()],
];

/** All of it: the parts of the tools, the lamps, the props of the Pass with their signs, the finds. */
function everyModel(): [string, MeshBuilder][] {
  const all: [string, MeshBuilder][] = [...PARTS, ['vac, its lamp', tools.vacLamp(true)], ['remote, its light', tools.remoteLights(true)], ['locker, its lamp', lockerLamp(true)]];
  for (const p of PASS_PROPS) all.push([p.id, prop(p.id).b]);
  for (const [k, f] of FINDS.entries()) all.push([f.id, find(k)]);
  for (const [id, m] of shots()) all.push([`the picture of ${id}`, m]);
  return all;
}

/** What stands in front of the camera for each picture of the menus (src/render/photoshots.ts), its glass apart. */
let taken: [string, MeshBuilder][] | null = null;
function shots(): [string, MeshBuilder][] {
  if (taken) return taken;
  taken = [];
  for (const [id, p] of allPhotos()) {
    const b = new MeshBuilder();
    p.solid(b);
    taken.push([id, b]);
    if (!p.glass) continue;
    const g = new MeshBuilder();
    p.glass(g);
    taken.push([`${id}, its glass`, g]);
  }
  return taken;
}

const FROM = { front: [1, 0, 0], back: [-1, 0, 0], left: [0, 1, 0], right: [0, -1, 0], above: [0, 0, 1] } as const;
const CORNERS = [[1, 0.7, 0.5], [1, -0.7, 0.5], [-1, 0.7, 0.5], [-1, -0.7, 0.5]] as const;

describe('what the models cost', () => {
  it('draws each tool in the hand with 10,000 triangles at most', () => {
    for (const [n, shown] of [['tweezers', TOOL_TWEEZERS], ['brush', TOOL_BRUSH], ['scraper', TOOL_SCRAPER], ['vac', TOOL_VAC], ['remote', TOOL_FAN], ['fork', FORK_SHOWN]] as const) {
      let sum = 0;
      poseHand(shown).scene.traverseVisible((o) => {
        if (o instanceof Mesh) sum += trianglesOf(o.geometry as BufferGeometry);
      });
      expect(sum, n).toBeGreaterThan(1000);
      expect(sum, n).toBeLessThanOrEqual(10_000);
    }
  });

  it('draws the whole Pass, its signs and the flag with it, with 45,000 at most, and no prop with more than 8,000', () => {
    const { solid, signs } = buildPass(newSim().world, atlas);
    expect(trianglesOf(solid) + trianglesOf(signs)).toBeLessThanOrEqual(45_000);
    for (const p of PASS_PROPS) expect(prop(p.id).b.triangles, p.id).toBeLessThanOrEqual(8000);
  });

  it('draws each find with 2,000 at most', () => {
    for (const [k, f] of FINDS.entries()) expect(find(k).triangles, f.id).toBeLessThanOrEqual(2000);
  });

  it('has a photograph posed for everything the Supply Locker sells, every find and every page of the handbook but its table, of 20,000 at most', () => {
    const ids = [...allPhotos()].map(([id]) => id);
    const pages = Object.values(PAGE_PHOTO);
    expect(HANDBOOK.filter((p) => !(p.id in PAGE_PHOTO)).map((p) => p.id)).toEqual(['controls']);
    expect(pages.filter((id) => !ids.includes(id))).toEqual([]);
    expect(new Set(pages).size, 'each page its own').toBe(HANDBOOK.length - 1);
    expect(ids.toSorted()).toEqual([...CATALOG.filter((r) => !r.planned).map((r) => r.id), ...FINDS.map((f) => `find.${f.id}`), ...pages.filter((id) => id.startsWith('page.'))].toSorted());
    for (const [id, b] of shots()) {
      expect(b.triangles, id).toBeGreaterThan(0);
      expect(b.triangles, id).toBeLessThanOrEqual(20_000);
      expect([...b.pos, ...b.col, ...b.surf].every(Number.isFinite), id).toBe(true);
    }
  });

  it('makes every triangle of one kind of surface', () => {
    // the material looks up at each corner what the kind does with the light, and takes what comes between three
    // corners for the same (src/render/solid.ts)
    const seen = new Set<number>();
    for (const [n, b] of everyModel()) {
      let mixed = 0;
      for (let i = 0; i < b.idx.length; i += 3) {
        const [p, q, r] = [0, 1, 2].map((c) => b.surf[b.idx[i + c] * 4 + 2]);
        if (p !== q || q !== r) mixed++;
        seen.add(p);
      }
      expect(mixed, n).toBe(0);
    }
    for (const k of seen) expect(Number.isInteger(k) && k >= 0 && k < KINDS, String(k)).toBe(true);
    expect(seen.size).toBeGreaterThan(10);
  });

  it('gives every corner a normal and a way for its grain, at the tips of a sheet too', () => {
    // a normal of no length is a question without an answer at the one pixel that meets it (tests/e2e/numbers.spec.ts)
    const leaf = new MeshBuilder().sheet(2, 8, (p, q) => [(p - 0.5) * Math.sin(q * Math.PI), q, 0], { both: true });
    for (const [n, b] of [['a leaf, a point at both ends', leaf] as const, ...everyModel()]) {
      const short = (of: number[], width: number): number => {
        let c = 0;
        for (let i = 0; i < of.length; i += width) if (Math.abs(Math.hypot(of[i], of[i + 1], of[i + 2]) - 1) > 1e-3) c++;
        return c;
      };
      expect(short(b.nor, 3), `${n}: normals`).toBe(0);
      expect(short(b.tan, 4), `${n}: the way of the grain`).toBe(0);
    }
    expect(leaf.nor.filter((_, i) => i % 3 === 2).map(Math.round)).toEqual([...Array<number>(27).fill(1), ...Array<number>(27).fill(-1)]);
  });

  it('makes the same surfaces every time', () => {
    expect(Buffer.compare(Buffer.from(grainBytes()), Buffer.from(grainBytes()))).toBe(0);
  });
});

describe('what is round is lit as round, and corners are softened', () => {
  it('knows a creased pipe from a smooth one, and a sharp box from a softened one', () => {
    const pipe = (smooth: boolean): MeshBuilder => {
      const b = new MeshBuilder();
      const N = 16;
      for (let i = 0; i < N; i++) {
        const a = [i, i, i + 1, i + 1].map((k) => (k / N) * Math.PI * 2);
        const q = a.map((t, k) => b.vert(Math.cos(t), Math.sin(t), k === 1 || k === 2 ? 1 : 0, ...(smooth ? [Math.cos(t), Math.sin(t)] : [Math.cos((a[0] + a[2]) / 2), Math.sin((a[0] + a[2]) / 2)]) as [number, number], 0, 0, 0, 1, 0, 0));
        b.link(q[0], q[1], q[2]).link(q[0], q[2], q[3]);
      }
      return b;
    };
    const rough = edgesOf(pipe(false));
    const fine = edgesOf(pipe(true));
    expect(rough.round).toBeGreaterThan(14);
    expect(rough.creased).toBeCloseTo(rough.round, 6);
    expect(fine.round).toBeCloseTo(rough.round, 6);
    expect(fine.creased).toBe(0);
    const sharp = edgesOf(new MeshBuilder().box(0, 0, 0, 1, 1, 1));
    expect(sharp.corner).toBeCloseTo(12, 6);
    expect(sharp.knife).toBeCloseTo(12, 6);
    expect(edgesOf(new MeshBuilder().block(0, 0, 0, 1, 1, 1, 0.05)).knife).toBe(0);
  });

  it('shows no flat faces where a tool, a prop or a find is round', () => {
    // what creases there are lie where a flat end meets a slope: a few in a hundred of a big thing's round edges
    for (const [n, b] of [...PARTS, ...PASS_PROPS.map((p) => [p.id, prop(p.id).b] as const)]) {
      const e = edgesOf(b);
      expect(e.creased / e.round, n).toBeLessThan(0.05);
    }
    for (const [k, f] of FINDS.entries()) {
      const e = edgesOf(find(k));
      expect(e.creased, f.id).toBeLessThanOrEqual(e.round * 0.15);
    }
  });

  it('softens the corners: few knife edges on anything on the Pass, and those in seams and on thin sheet', () => {
    for (const p of PASS_PROPS) {
      const e = edgesOf(prop(p.id).b);
      expect(e.knife / e.corner, p.id).toBeLessThan(0.2);
    }
    // the finds too, but for what is cut out of card and paper
    const card = new Set(['scratchCard', 'appointmentCard', 'stamp', 'fortuneSlip']);
    for (const id of card) expect(FINDS.some((f) => f.id === id), id).toBe(true);
    for (const [k, f] of FINDS.entries()) {
      if (card.has(f.id)) continue;
      const e = edgesOf(find(k));
      expect(e.knife, f.id).toBeLessThanOrEqual(e.corner * 0.3);
    }
  });
});

describe('made to be walked round', () => {
  it('gives every prop on the Pass a back of its own: parts and paints, and never one blank face', () => {
    // a plain box has a blank back
    const box = new MeshBuilder().box(0, 0, 0, 1, 1, 1);
    expect(blank(box, lookAt(box, FROM.back))).toEqual({ paints: 1, flat: 1 });
    for (const p of PASS_PROPS) {
      const { b, solid } = prop(p.id);
      const back = blank(b, lookAt(b, FROM.back, solid));
      expect(back.paints, `${p.id}: paints seen from behind`).toBeGreaterThanOrEqual(4);
      expect(back.flat, `${p.id}: the largest single face seen from behind`).toBeLessThan(0.75);
    }
  });

  it('is closed wherever one can look at it', () => {
    for (const p of PASS_PROPS) {
      const { b, solid } = prop(p.id);
      for (const from of [...Object.values(FROM), ...CORNERS]) expect(holes(lookAt(b, from, solid)), `${p.id} from ${from.join()}`).toBeLessThan(0.006);
    }
    // the finds lie on the glaze or stand on a board: seen from above it (the paper umbrella is open underneath)
    for (const [k, f] of FINDS.entries()) {
      if (f.id === 'paperUmbrella') continue;
      const b = find(k);
      for (const from of [FROM.above, ...CORNERS]) expect(holes(lookAt(b, from)), `${f.id} from ${from.join()}`).toBeLessThan(0.02);
    }
  });
});
