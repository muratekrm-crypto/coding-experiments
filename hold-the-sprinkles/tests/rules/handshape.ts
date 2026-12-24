// The tools in the hand as the player sees them, without a GPU: the hand's own
// scene posed by `Hand.update` (render/hand.ts) at rest, its triangles projected
// by the hand camera and filled into a small mask of the 1280 x 800 view. For
// the size each tool takes on screen and for comparing their outlines
// (tests/rules/hand.test.ts).

import { BufferGeometry, Matrix4, Mesh, Vector3, Vector4 } from 'three';
import { Hand, type HandMotion } from '../../src/render/hand.ts';
import { EYE_HEIGHT } from '../../src/sim/geom.ts';

/** The mask's size: a quarter of 1280 x 800 each way. */
export const MASK_W = 320;
export const MASK_H = 200;

/** What the hand shows: a tool (0 to 5), or the fork held (FORK_SHOWN). */
export const FORK_SHOWN = -1;

export interface Silhouette {
  mask: Uint8Array;
  /** Share of the view the tool covers. */
  cover: number;
  /** Centroid of the covered pixels, in mask pixels. */
  cx: number;
  cy: number;
  /** Bounding box in mask pixels: x0, y0, x1, y1. */
  box: [number, number, number, number];
}

/** The camera looking `pitch` radians down from an eye over the feet's origin: x ahead, y left, z up. */
export function eyeMatrix(pitch: number, eye = EYE_HEIGHT): Matrix4 {
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  // columns: right (-y), up, back (minus ahead), position
  return new Matrix4().set(0, -s, -c, 0, -1, 0, 0, 0, 0, c, -s, eye, 0, 0, 0, 1);
}

/** A hand posed as the renderer poses it, looking `pitch` down from the eye, with its motion to change and step. */
export class HandRig {
  readonly hand: Hand;
  readonly cam: Matrix4;
  readonly motion: HandMotion;

  constructor(shown: number, opts: { pitch?: number; aspect?: number; calm?: boolean } = {}) {
    this.hand = new Hand({}, false);
    this.hand.setAspect(opts.aspect ?? 1.6);
    this.cam = eyeMatrix(opts.pitch ?? -0.35);
    this.motion = {
      speed: 0,
      yawRate: 0,
      pitchRate: 0,
      calm: opts.calm ? 1 : 0,
      tool: shown === FORK_SHOWN ? 0 : shown,
      feet: new Matrix4(),
      bladeAhead: 0.75,
      bladeWidth: 1.08,
      loaded: 0,
      pushing: 0,
      resting: false,
      pulling: 0,
      fork: shown === FORK_SHOWN ? 1 : 0,
      forkHeat: 0,
      forkTick: false,
      forkLean: 0,
      // the main camera sees as wide as the hand's here, and the tool is aimed at a point ahead on the glaze
      viewTan: Math.tan((this.hand.camera.fov * Math.PI) / 360),
      aim: new Vector3(EYE_HEIGHT / Math.tan(-(opts.pitch ?? -0.35)), 0, 0),
      aimed: true,
    };
    // the swap to the tool in hand: a second at 60 frames a second
    this.step(1);
  }

  /** Run the hand for this many seconds at 60 frames a second. */
  step(seconds: number): this {
    const n = Math.max(1, Math.round(seconds * 60));
    for (let i = 0; i < n; i++) this.hand.update(1 / 60, this.cam, this.motion);
    return this;
  }

  /** The world matrices of the visible meshes, flattened: where the tool is and how it is held. */
  pose(): number[] {
    const out: number[] = [];
    this.hand.scene.updateMatrixWorld(true);
    this.hand.scene.traverseVisible((o) => {
      if (o instanceof Mesh) out.push(...o.matrixWorld.elements);
    });
    return out;
  }
}

/** The hand at rest showing `shown` (reduced motion: nothing at rest moves), looking `pitch` down. */
export function poseHand(shown: number, pitch = -0.35, aspect = 1.6): Hand {
  return new HandRig(shown, { pitch, aspect, calm: true }).hand;
}

const _v = new Vector4();

/** Fill the hand's visible triangles into a mask of the view. */
export function silhouette(hand: Hand): Silhouette {
  const mask = new Uint8Array(MASK_W * MASK_H);
  const scene = hand.scene;
  scene.updateMatrixWorld(true);
  const cam = hand.camera;
  const viewProj = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const mvp = new Matrix4();
  const visible = (o: { visible: boolean; parent: unknown }): boolean => {
    for (let x = o as { visible: boolean; parent: unknown } | null; x; x = x.parent as typeof x) if (!x.visible) return false;
    return true;
  };
  scene.traverse((o) => {
    if (!(o instanceof Mesh) || !visible(o)) return;
    mvp.multiplyMatrices(viewProj, o.matrixWorld);
    const pos = (o.geometry as BufferGeometry).getAttribute('position');
    const sx: number[] = [];
    const sy: number[] = [];
    const ok: boolean[] = [];
    for (let i = 0; i < pos.count; i++) {
      _v.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1).applyMatrix4(mvp);
      ok.push(_v.w > 1e-4);
      sx.push(((_v.x / _v.w) * 0.5 + 0.5) * MASK_W);
      sy.push((0.5 - (_v.y / _v.w) * 0.5) * MASK_H);
    }
    const index = (o.geometry as BufferGeometry).getIndex();
    for (let t = 0; t + 2 < (index ?? pos).count; t += 3) {
      const [i, j, k] = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2];
      if (!ok[i] || !ok[j] || !ok[k]) continue;
      fill(mask, sx[i], sy[i], sx[j], sy[j], sx[k], sy[k]);
    }
  });
  let n = 0;
  let mx = 0;
  let my = 0;
  let x0 = MASK_W;
  let y0 = MASK_H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < MASK_H; y++) {
    for (let x = 0; x < MASK_W; x++) {
      if (!mask[y * MASK_W + x]) continue;
      n++;
      mx += x;
      my += y;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { mask, cover: n / mask.length, cx: n ? mx / n : 0, cy: n ? my / n : 0, box: [x0, y0, x1, y1] };
}

/** One triangle, filled at pixel centres (either winding). */
function fill(mask: Uint8Array, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) return;
  const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
  const maxX = Math.min(MASK_W - 1, Math.ceil(Math.max(ax, bx, cx)));
  const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
  const maxY = Math.min(MASK_H - 1, Math.ceil(Math.max(ay, by, cy)));
  const sgn = area > 0 ? 1 : -1;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const w0 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * sgn;
      const w1 = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) * sgn;
      const w2 = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) * sgn;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) mask[y * MASK_W + x] = 1;
    }
  }
}

/** Overlap over union of two masks, the second shifted by (dx, dy) whole pixels. */
export function iou(a: Uint8Array, b: Uint8Array, dx = 0, dy = 0): number {
  let both = 0;
  let either = 0;
  for (let y = 0; y < MASK_H; y++) {
    for (let x = 0; x < MASK_W; x++) {
      const p = a[y * MASK_W + x];
      const bx = x - dx;
      const by = y - dy;
      const q = bx >= 0 && bx < MASK_W && by >= 0 && by < MASK_H ? b[by * MASK_W + bx] : 0;
      if (p && q) both++;
      if (p || q) either++;
    }
  }
  return either ? both / either : 0;
}

/** The overlap of two outlines laid one on the other at their centroids: how alike the shapes are, wherever they are held. */
export function shapeOverlap(a: Silhouette, b: Silhouette): number {
  return iou(a.mask, b.mask, Math.round(a.cx - b.cx), Math.round(a.cy - b.cy));
}

/** The mask as a small PGM picture, for a person to look at. */
export function pgm(mask: Uint8Array): Uint8Array {
  const head = new TextEncoder().encode(`P5 ${MASK_W} ${MASK_H} 255\n`);
  const out = new Uint8Array(head.length + mask.length);
  out.set(head);
  for (let i = 0; i < mask.length; i++) out[head.length + i] = mask[i] ? 30 : 235;
  return out;
}
