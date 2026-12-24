// The staff figure on the Glazier (docs/SPEC.md, "In the hand": "The third-person ride-on view and the ending
// do need a body, so a plain staff figure (apron, paper hat) is in scope; keep it as simple as the tools"; M6-6).
// D215 left open that behind the Glazier the reticle sat on the driver's head and hid the point the Fan Remote's
// gust would land on. The figure now gives way round that point (render/vehicles.ts, STAFF_SEE; the shader in
// render/solid.ts). Measured here on the figure's own triangles, posed on a flat glaze and seen from the
// third-person camera as the renderer places it (render/renderer.ts placeCamera): it orbits the point the fan is
// aimed from, so the reticle, in the middle of the view, is on the landing point. No GPU: the triangles are
// projected and filled at the view's own pixels, back faces culled as the material culls them.

import { BufferGeometry, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { TOOL_TUNING } from '../../src/content/tools.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { GlazierView, STAFF_SEE, driverModel, staffKeep } from '../../src/render/vehicles.ts';
import { kindsSeen, said } from './candykit.ts';

const W = 1280;
const H = 800;
/** The reticle's hole: inside its ring (5.5 px from its middle at 1280 x 800, hud.css), as a share of the view's height. */
const HOLE = 5.5 / 800;

const FULL_DECK = Math.max(...(CATALOG.find((c) => c.stat === 'deckWidth')!.values ?? []));

interface Aim {
  /** The way the camera looks, from the Glazier's heading, radians (left is positive). */
  yaw: number;
  /** How far ahead along the glaze the point lies from the point the fan is aimed from, metres. */
  dist: number;
  /** Width of the deck: the camera sits 4.6 + 0.55 x this behind (app/game.ts). */
  deck: number;
  /** Horizontal field of view, degrees (the setting's default is 80, its range 60 to 110). */
  fov: number;
}

/** The figure as it is drawn from behind, the steering wheel in its hands: its corners, and its triangles in the order they are drawn. */
const figure = ((): (() => { pos: BufferGeometry['attributes'][string]; idx: ArrayLike<number> }) => {
  let made: { pos: BufferGeometry['attributes'][string]; idx: ArrayLike<number> } | null = null;
  return () => {
    if (made) return made;
    const g = driverModel(true).geometry();
    return (made = { pos: g.getAttribute('position'), idx: g.index!.array });
  };
})();

/** The figure's triangles in screen pixels, front faces only, and the landing point on screen. */
function project(aim: Aim): { tris: number[][]; lx: number; ly: number } {
  const eye = TOOL_TUNING.seatEye;
  const pitch = -Math.atan2(eye, aim.dist);
  const d = new Vector3(Math.cos(pitch) * Math.cos(aim.yaw), Math.cos(pitch) * Math.sin(aim.yaw), Math.sin(pitch));
  const o = new Vector3(0, 0, eye);
  const orbit = 4.6 + aim.deck * 0.55;
  const cam = new PerspectiveCamera(verticalFov(aim.fov, W / H), W / H, 0.06, 1600);
  cam.up.set(0, 0, 1);
  cam.position.copy(o).addScaledVector(d, -orbit);
  const land = o.clone().addScaledVector(d, aim.dist / Math.cos(pitch));
  cam.lookAt(land);
  cam.updateMatrixWorld(true);
  const toPx = (p: Vector3): [number, number, number] => {
    const v = p.clone().project(cam);
    return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z];
  };
  const [lx, ly] = toPx(land);
  const { pos, idx } = figure();
  const tris: number[][] = [];
  const a = new Vector3();
  const at = Array.from({ length: pos.count }, (_, i) => toPx(a.set(pos.getX(i), pos.getY(i), pos.getZ(i))));
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const pts = [0, 1, 2].map((k) => at[idx[t + k]]);
    // front faces turn anticlockwise on screen (y up), as the material sees them
    const area = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]);
    if (area >= 0) continue;
    tris.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[0][2], pts[1][2], pts[2][2]]);
  }
  return { tris, lx, ly };
}

function inside(t: number[], px: number, py: number): boolean {
  return depthAt(t, px, py) !== null;
}

/** The triangle's depth (normalised device z) at a pixel centre, or null where it does not cover it. */
function depthAt(t: number[], px: number, py: number): number | null {
  const [ax, ay, bx, by, cx, cy, az, bz, cz] = t;
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-12) return null;
  const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
  const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
  const w2 = 1 - w0 - w1;
  if (w0 < 0 || w1 < 0 || w2 < 0) return null;
  return w0 * az + w1 * bz + w2 * cz;
}

/**
 * How much of the figure is drawn over the pixel centres within `radius` (view-height shares, at least the
 * nearest pixels) of the landing point, at most; and how many of its layers are blended there at most. As the
 * GPU draws it: its triangles in order, each blended where it is nearer than what the figure has drawn there
 * so far (it writes depth), back faces culled.
 */
function overLanding(aim: Aim, radius: number, see: boolean): { most: number; layers: number } {
  const { tris, lx, ly } = project(aim);
  const r = Math.max(1, radius * H);
  let most = 0;
  let layers = 0;
  for (let y = Math.floor(ly - r); y <= Math.ceil(ly + r); y++) {
    for (let x = Math.floor(lx - r); x <= Math.ceil(lx + r); x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dist = Math.hypot(px - lx, py - ly);
      if (dist > r) continue;
      const keep = see ? staffKeep(dist / H) : 1;
      let left = 1;
      let n = 0;
      let depth = Infinity;
      for (const t of tris) {
        const z = depthAt(t, px, py);
        if (z === null || z > depth) continue;
        depth = z;
        n++;
        left *= 1 - keep;
      }
      most = Math.max(most, 1 - left);
      layers = Math.max(layers, n);
    }
  }
  return { most, layers };
}

/** The pixels the figure covers, and how many of them the see-through takes more than half of. */
function outline(aim: Aim): { covered: number; given: number } {
  const { tris, lx, ly } = project(aim);
  let x0 = W;
  let y0 = H;
  let x1 = 0;
  let y1 = 0;
  for (const t of tris) {
    x0 = Math.min(x0, t[0], t[2], t[4]);
    x1 = Math.max(x1, t[0], t[2], t[4]);
    y0 = Math.min(y0, t[1], t[3], t[5]);
    y1 = Math.max(y1, t[1], t[3], t[5]);
  }
  let covered = 0;
  let given = 0;
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      if (!tris.some((t) => inside(t, px, py))) continue;
      covered++;
      if (staffKeep(Math.hypot(px - lx, py - ly) / H) < 0.5) given++;
    }
  }
  return { covered, given };
}

/** Aims at the glaze ahead and round the Glazier, from 4 m out to the fan's reach. */
function aims(): Aim[] {
  const out: Aim[] = [];
  for (const deck of [STAT_DEFAULTS.deckWidth, FULL_DECK]) {
    for (const fov of [60, 80, 110]) {
      for (let k = -6; k <= 6; k++) {
        for (const dist of [4, 8, 14, TOOL_TUNING.gustReach]) out.push({ yaw: (k * Math.PI) / 12, dist, deck, fov });
      }
    }
  }
  return out;
}

describe('the staff figure on the Glazier', () => {
  it('sat on the landing point from behind before it gave way (D215, open)', () => {
    expect(FULL_DECK).toBeGreaterThan(STAT_DEFAULTS.deckWidth);
    // from straight behind, at the default deck and field of view, the head covers the point a gust would land
    // on at every distance out to the fan's reach
    for (const dist of [4, 8, 14, TOOL_TUNING.gustReach]) {
      const whole = overLanding({ yaw: 0, dist, deck: STAT_DEFAULTS.deckWidth, fov: 80 }, HOLE, false);
      expect(whole.most, `${dist} m ahead`).toBe(1);
    }
  });

  it("gives way where the reticle is: the landing point shows through the figure, whatever the aim, deck and field of view", () => {
    let worst = 0;
    let hidden = 0;
    for (const aim of aims()) {
      const whole = overLanding(aim, HOLE, false);
      if (whole.most > 0) hidden++;
      const seen = overLanding(aim, HOLE, true);
      worst = Math.max(worst, seen.most);
      // at most 30% of the figure over any pixel of the reticle's hole: the glaze shows at 70% or more
      expect(seen.most, `aim ${JSON.stringify(aim)}: ${seen.layers} layers`).toBeLessThanOrEqual(0.3);
    }
    // the case is real: the figure would have stood in the reticle's hole for a good share of these aims
    expect(hidden).toBeGreaterThan(20);
    expect(worst).toBeGreaterThan(0);
  });

  it('keeps its outline: it gives up little more than the reticle covers anyway', () => {
    /** The reticle's ring reaches this far from its middle (hud.css: 1.9rem, a ring of radius 8 and stroke 4.5 in 32). */
    const RING = 9.7;
    for (const fov of [60, 80, 110]) {
      for (const dist of [4, 14, TOOL_TUNING.gustReach]) {
        const o = outline({ yaw: 0, dist, deck: STAT_DEFAULTS.deckWidth, fov });
        const at = `fov ${fov}, ${dist} m: ${o.given} of ${o.covered} px`;
        expect(o.covered, 'the figure is drawn').toBeGreaterThan(1500);
        // what it gives up (more than half see-through) fits under the reticle's ring
        expect(o.given, at).toBeLessThanOrEqual(Math.PI * RING * RING);
        // ... and at the default field of view and narrower, that is a small share of the figure
        if (fov <= 80) expect(o.given / o.covered, at).toBeLessThanOrEqual(0.07);
      }
    }
    // whole beyond the disc
    expect(staffKeep(STAFF_SEE.outer)).toBe(1);
    expect(staffKeep(0)).toBeCloseTo(STAFF_SEE.left);
  });

  it('is drawn in its own material that gives way, on the same draw as before, and only in third person with the fan aimed', () => {
    const view = new GlazierView({}, false);
    const meshes: Mesh[] = [];
    view.group.traverse((o) => {
      if (o instanceof Mesh) meshes.push(o);
    });
    // eight draws at most (M7-23): the machine, the figure with the wheel in its hands, the deck, its brush and its lamps,
    // the hopper's candy and the heap on it, the glass; the ninth mesh is the wheel by itself, for the seat's view
    expect(meshes.length).toBe(9);
    const drawn = (): number => meshes.filter((m) => m.visible).length;
    const pose = { u: 0.3, v: 0.2, yaw: 0.4, deckWidth: 3.3, fill: 0.5, topping: 2, safe: false, driver: true, speed: 2, calm: 0, shake: 1, time: 1, see: { x: 0.01, y: -0.02, aspect: 1.6 } };
    view.update(pose);
    expect(view.seeing).toBe(true);
    expect(drawn()).toBeLessThanOrEqual(8);
    view.update({ ...pose, time: 1.02, see: null });
    expect(view.seeing).toBe(false);
    view.update({ ...pose, time: 1.04, driver: false });
    expect(view.seeing).toBe(false);
    expect(drawn()).toBeLessThanOrEqual(8);
    view.dispose();
  });

  it('has the candy behind it that it drives over: the tank fills with the topping under the deck, and the heap on it is of the same', () => {
    const view = new GlazierView({}, false);
    const pose = { u: 0.3, v: 0.2, yaw: 0.4, deckWidth: 3.3, fill: 0.1, topping: 0, safe: false, driver: true, speed: 2, calm: 0, shake: 1, time: 1, see: null };
    /** The toppings a mesh is of, by what is drawn of it. */
    const kinds = (mesh: Mesh, safe: boolean): number[] => {
      const { drawRange: range, index } = mesh.geometry;
      const col = mesh.geometry.getAttribute('color').array;
      return kindsSeen(Array.from(index!.array.slice(range.start, range.start + range.count), (k) => said(col, k * 4)), safe);
    };
    view.update({ ...pose, topping: 4 });
    const [candy, heap] = [view['candy'], view['heap']];
    expect(candy.visible && heap.visible).toBe(true);
    expect(kinds(candy, false)).toEqual([4]);
    expect(kinds(heap, false)).toEqual([4]);
    // on into another zone: the heap is of that at once a layer of it lies there, and what was taken before is under it
    view.update({ ...pose, topping: 6 });
    expect(kinds(heap, false)).toEqual([4]);
    view.update({ ...pose, topping: 6, fill: 0.5 });
    expect(kinds(candy, false)).toEqual([4, 6]);
    expect(kinds(heap, false)).toEqual([6]);
    view.update({ ...pose, topping: 6, fill: 0.5, safe: true });
    expect(kinds(candy, true)).toEqual([4, 6]);
    expect(kinds(heap, true)).toEqual([6]);
    // unloaded, and filled again elsewhere
    view.update({ ...pose, topping: 6, fill: 0, safe: true });
    expect(candy.visible || heap.visible).toBe(false);
    view.update({ ...pose, topping: 9, fill: 0.02, safe: false });
    expect(kinds(candy, false)).toEqual([9]);
    expect(kinds(heap, false)).toEqual([9]);
    view.dispose();
  });

  it('leans into a turn and comes back, and not at all with reduced motion', () => {
    const lean = (calm: number, turnFor: number): number[] => {
      const view = new GlazierView({}, false);
      // the group holds the machine, then the figure (render/vehicles.ts)
      const driver = (): Mesh => view.group.children[1] as Mesh;
      const tilt: number[] = [];
      let yaw = 0;
      for (let f = 0; f < 120; f++) {
        if (f < turnFor) yaw += TOOL_TUNING.rideTurnRate / 60;
        view.update({ u: 0.3, v: 0.2, yaw, deckWidth: 3.3, fill: 0, topping: 0, safe: false, driver: true, speed: 3, calm, shake: 1, time: f / 60, see: null });
        // the figure's up against the machine's: how far it leans
        const e = driver().matrix.elements;
        const b = (view.group.children[0] as Mesh).matrix.elements;
        const up = new Vector3(e[8], e[9], e[10]).normalize();
        const bodyUp = new Vector3(b[8], b[9], b[10]).normalize();
        tilt.push(up.angleTo(bodyUp));
      }
      view.dispose();
      return tilt;
    };
    const moving = lean(0, 60);
    expect(Math.max(...moving.slice(0, 60))).toBeGreaterThan(0.03);
    expect(Math.max(...moving.slice(0, 60))).toBeLessThanOrEqual(0.07);
    expect(moving[119]).toBeLessThan(0.005);
    const calm = lean(1, 60);
    expect(Math.max(...calm)).toBeLessThan(1e-9);
  });
});
