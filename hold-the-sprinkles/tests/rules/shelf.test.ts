// The Lost & Found shelf in the diner (src/render/finds.ts): every find has its
// own place on one of the three boards, and each one, scaled to be seen and
// stood on its board with its manila label, stays inside the shelf and clear of
// its neighbours. The view makes every find and the shelf once, a find a frame
// from the first frame on, and nothing when one is uncovered or picked up.
// Geometry only: no WebGL.

import { Vector3, type BufferGeometry, type Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FINDS } from '../../src/content/finds.ts';
import { passProp } from '../../src/content/pass.ts';
import { MeshBuilder } from '../../src/render/build.ts';
import { FindsView, buildFind, shelfPiece, shelfPlace, type FindsFrame } from '../../src/render/finds.ts';
import { wrapOnto } from '../../src/render/pass.ts';
import { R_MAJOR, R_TUBE, surfacePoint } from '../../src/sim/geom.ts';
import { FIND_OUT, FIND_TAKEN, findU, findV, type Sim } from '../../src/sim/index.ts';
import { newSim } from './helpers.ts';

/** The shelf's frame (render/pass.ts): boards 0.32 m deep in front of a back panel at x = -0.14, side panels inside at y = +-0.44, boards 0.42 m apart. */
const INSIDE_Y = 0.44;
const BACK_X = -0.14;
const FRONT_X = 0.17;
const HEADROOM = 0.42 - 0.035;

/** Find `k` on the shelf, in the shelf's frame. */
function piece(k: number): MeshBuilder {
  const model = new MeshBuilder();
  buildFind(k, model);
  return shelfPiece(k, model);
}

function extentOf(k: number): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const p = piece(k).pos;
  const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i += 3) {
    e.x0 = Math.min(e.x0, p[i]);
    e.x1 = Math.max(e.x1, p[i]);
    e.y0 = Math.min(e.y0, p[i + 1]);
    e.y1 = Math.max(e.y1, p[i + 1]);
    e.z0 = Math.min(e.z0, p[i + 2]);
    e.z1 = Math.max(e.z1, p[i + 2]);
  }
  return e;
}

describe('the Lost & Found shelf', () => {
  it('has a place for every find, one find to a place, a tenth of a metre apart along each board', () => {
    const places = FINDS.map((_, k) => shelfPlace(k));
    expect(new Set(places.map((p) => `${p.top}:${p.y.toFixed(3)}`)).size).toBe(FINDS.length);
    expect(() => shelfPlace(FINDS.length)).toThrow();
    const tops = [...new Set(places.map((p) => p.top))];
    expect(tops.length).toBe(3);
    for (const top of tops) {
      const ys = places.filter((p) => p.top === top).map((p) => p.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeCloseTo(0.1, 9);
      // centred on the board
      expect(ys[0] + ys[ys.length - 1]).toBeCloseTo(0, 9);
    }
  });

  it('stands each find on its board, inside the shelf, under the board above and clear of its neighbours', () => {
    const ext = FINDS.map((_, k) => extentOf(k));
    for (let k = 0; k < FINDS.length; k++) {
      const { top, y } = shelfPlace(k);
      const e = ext[k];
      const id = FINDS[k].id;
      expect(e.y0, id).toBeGreaterThanOrEqual(-INSIDE_Y);
      expect(e.y1, id).toBeLessThanOrEqual(INSIDE_Y);
      expect(e.x0, id).toBeGreaterThanOrEqual(BACK_X);
      expect(e.x1, id).toBeLessThanOrEqual(FRONT_X);
      // the label hangs on the board's front edge a little below its top; nothing sinks further
      expect(e.z0, id).toBeGreaterThanOrEqual(top - 0.035);
      expect(e.z1 - top, id).toBeGreaterThan(0.004);
      expect(e.z1 - top, id).toBeLessThan(HEADROOM);
      expect((e.y0 + e.y1) / 2, id).toBeCloseTo(y, 2);
      // big enough to be seen across the diner: at least 4 cm across
      expect(Math.max(e.y1 - e.y0, e.z1 - top), id).toBeGreaterThan(0.04);
    }
    // neighbours on a board do not touch
    for (let a = 0; a < FINDS.length; a++) {
      for (let b = 0; b < FINDS.length; b++) {
        if (a === b || shelfPlace(a).top !== shelfPlace(b).top || shelfPlace(a).y >= shelfPlace(b).y) continue;
        expect(ext[a].y1, `${FINDS[a].id} and ${FINDS[b].id}`).toBeLessThan(ext[b].y0);
      }
    }
  });

  it('shows only what was picked up', () => {
    const sim = newSim();
    const { view, frame } = shelfView(sim);
    frame(FINDS.length + 1);
    expect(view.shelved).toBe(0);
    expect(cornersOf(view)).toEqual([]);
    for (const taken of [[3], [3, 7], [3, 7, FINDS.length - 1], [7], []]) {
      sim.s.finds.fill(0);
      for (const k of taken) sim.s.finds[k] = FIND_TAKEN;
      frame(1);
      expect(view.shelved).toBe(taken.length);
      expectSame(cornersOf(view), taken.flatMap(onTheDonut), `finds ${taken.join(', ')}`);
    }
  });
});

const views: FindsView[] = [];
afterEach(() => {
  for (const v of views.splice(0)) v.dispose();
  vi.restoreAllMocks();
});

/** A view of `sim`'s finds, and frames of it: the eye two metres over find `k` (or over the first). */
function shelfView(sim: Sim): { view: FindsView; frame: (n: number, k?: number) => void } {
  const view = new FindsView({}, false);
  views.push(view);
  const at = new Float64Array(3);
  const f: FindsFrame = { cam: new Vector3(), fwd: new Vector3(1, 0, 0), up: new Vector3(0, 0, 1), reduceFlashing: false, reducedMotion: false, casts: { shape() {}, box() {} } };
  const frame = (n: number, k = 0): void => {
    surfacePoint(findU(sim, k), findV(sim, k), 2, at);
    f.cam.set(at[0], at[1], at[2]);
    for (let i = 0; i < n; i++) view.update(sim, 1 / 60, f);
  };
  return { view, frame };
}

/** Where the corners the shelf draws are, x, y, z in turn (none while it is not drawn). */
function cornersOf(view: FindsView): number[] {
  const m = (view as unknown as { shelfMesh: Mesh<BufferGeometry> | null }).shelfMesh;
  if (!m || !m.visible) return [];
  const p = m.geometry.getAttribute('position');
  const idx = m.geometry.getIndex()!;
  const out: number[] = [];
  for (let i = 0; i < m.geometry.drawRange.count; i++) out.push(p.getX(idx.getX(i)), p.getY(idx.getX(i)), p.getZ(idx.getX(i)));
  return out;
}

/** Find `k` on the shelf, where the shelf stands in the diner: its triangles as they are drawn, last made first (MeshBuilder.join). */
function onTheDonut(k: number): number[] {
  const b = piece(k);
  const prop = passProp('shelf');
  wrapOnto(b, prop.x / R_MAJOR, prop.y / R_TUBE, prop.facing);
  const p = new Float32Array(b.pos);
  const out: number[] = [];
  for (let t = b.idx.length - 3; t >= 0; t -= 3) for (const c of b.idx.slice(t, t + 3)) out.push(p[c * 3], p[c * 3 + 1], p[c * 3 + 2]);
  return out;
}

/** The same numbers in the same order (said by where they first differ: there are tens of thousands). */
function expectSame(got: readonly number[], want: readonly number[], what?: string): void {
  expect(got.length, what).toBe(want.length);
  expect(got.findIndex((x, i) => x !== want[i]), what).toBe(-1);
}

describe('nothing is made in the middle of play (D466)', () => {
  it('makes a find a frame from the first frame on, and none when one is uncovered, picked up or put back', () => {
    const sim = newSim();
    const { view, frame } = shelfView(sim);
    // whatever a model is made of goes through one of these: a point of a surface, a triangle of its own
    const made = [vi.spyOn(MeshBuilder.prototype, 'vert'), vi.spyOn(MeshBuilder.prototype, 'tri')];
    const moved = vi.spyOn(MeshBuilder.prototype, 'mapVertices');
    const parts = (): number => made[0].mock.calls.length + made[1].mock.calls.length;
    const work = (): number => parts() + moved.mock.calls.length;
    for (let i = 1; i <= FINDS.length; i++) {
      const before = parts();
      frame(1);
      expect(parts(), `frame ${i}`).toBeGreaterThan(before);
      // one find: moved to its place on the shelf, and with the shelf to where that stands
      expect(moved.mock.calls.length, `frame ${i}`).toBe(2 * i);
    }
    // the shelf is put together out of what is made
    const done = work();
    frame(1);
    for (let k = 0; k < FINDS.length; k++) {
      sim.s.finds[k] = FIND_OUT;
      frame(2, k);
      expect(view.drawn, FINDS[k].id).toBe(1);
      view.pickUp(k);
      sim.s.finds[k] = FIND_TAKEN;
      frame(2, k);
      expect(view.lifting, FINDS[k].id).toBe(1);
      frame(60, k);
      expect(view.shelved).toBe(k + 1);
    }
    sim.s.finds.fill(0);
    frame(1);
    expect(view.shelved).toBe(0);
    expect(work()).toBe(done);
  });

  it('shows a save loaded in the first frame as it is, a find on the glaze and the others on the shelf', () => {
    const sim = newSim();
    sim.s.finds.fill(FIND_TAKEN);
    sim.s.finds[5] = FIND_OUT;
    const { view, frame } = shelfView(sim);
    frame(1, 5);
    expect(view.drawn).toBe(1);
    expect(view.shelved).toBe(FINDS.length - 1);
    expectSame(cornersOf(view), FINDS.flatMap((_, k) => (k === 5 ? [] : onTheDonut(k))));
  });
});
