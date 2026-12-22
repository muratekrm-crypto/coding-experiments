// The Glazier, drawn: a ride-on floor machine in booth teal with a cherry vinyl
// seat, its hopper behind the seat filling as the simulation's hopper fills,
// the deck out in front as wide as the deck the rules clear, and a plain staff
// figure (apron, paper hat) at the wheel for the third-person view, which gives
// way round the point the Fan Remote is aimed at from the seat. It stands
// where the player sits, facing the Glazier's own heading. Everything here
// reads state; nothing decides.

import { Group, Matrix4, Mesh, type BufferGeometry, type IUniform, type RawShaderMaterial, type Vector4 } from 'three';
import { TOOL_TUNING } from '../content/tools.ts';
import { MeshBuilder } from './build.ts';
import { standAt } from './placed.ts';
import { makeSolidMaterial } from './solid.ts';

const TEAL = '#1F7A78';
const TEAL_DARK = '#165B59';
const CHROME = '#C9CED6';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const RUBBER = '#2B2626';
const TUB = '#9AA3AD';
const CHOC = '#3B2218';
const RECEIPT = '#FAFAF7';
const SKIN = '#C98E66';
const JIMMIES = ['#E8364F', '#FF8A2B', '#FFD23F', '#3DBE6C', '#3D8BFF', '#9B5DE5'];

/** A rounded limb or bar from a to c, radius r (a cylinder along the segment). */
export function tube(b: MeshBuilder, a: readonly number[], c: readonly number[], r: number, segments = 8): void {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const dz = c[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const yaw = Math.atan2(dy, dx);
  const pitch = Math.atan2(dz, Math.hypot(dx, dy));
  b.push().translate(a[0], a[1], a[2]).rotate(2, yaw).rotate(1, Math.PI / 2 - pitch);
  b.cyl(0, 0, 0, len, r, segments);
  b.pop();
}

/** A wheel standing on the glaze: axle along y, radius r, width w. */
function wheel(b: MeshBuilder, x: number, y: number, r: number, w: number): void {
  b.push().translate(x, y, r).rotate(0, Math.PI / 2);
  b.color(RUBBER, 0.15).cyl(0, 0, -w / 2, w / 2, r, 14);
  b.color(CHROME, 0.92).cyl(0, 0, -w / 2 - 0.004, w / 2 + 0.004, r * 0.45, 10);
  b.pop();
}

/**
 * The machine without its deck: x forward, y to the left, z up the normal, the
 * origin on the glaze under the seat (where the rules put the player).
 */
function bodyModel(): MeshBuilder {
  const b = new MeshBuilder();
  // chassis: a rounded tub of teal on a dark skirt, chrome bumper at the front
  b.color(RUBBER, 0.2).box(0.15, 0, 0.19, 1.52, 0.94, 0.08);
  b.color(TEAL, 0.55).box(0.15, 0, 0.38, 1.5, 0.92, 0.34);
  b.color(TEAL_DARK, 0.5).box(0.15, 0, 0.56, 1.42, 0.86, 0.04);
  b.color(CHROME, 0.92).box(0.92, 0, 0.3, 0.06, 0.98, 0.1);
  b.color(CHROME, 0.92).box(-0.61, 0, 0.3, 0.04, 0.96, 0.08);
  // a butter-yellow stripe along each side
  b.color(BUTTER, 0.4).box(0.15, 0.461, 0.42, 1.4, 0.006, 0.06);
  b.color(BUTTER, 0.4).box(0.15, -0.461, 0.42, 1.4, 0.006, 0.06);
  // wheels: big at the back, small at the front
  wheel(b, -0.38, 0.5, 0.21, 0.14);
  wheel(b, -0.38, -0.5, 0.21, 0.14);
  wheel(b, 0.66, 0.4, 0.14, 0.1);
  wheel(b, 0.66, -0.4, 0.14, 0.1);
  // the seat: cherry booth vinyl on a chrome post, its back low enough to show the apron's bow
  b.color(CHROME, 0.9).cyl(-0.15, 0, 0.58, 0.64, 0.05, 10);
  b.color(CHERRY, 0.55).box(-0.15, 0, 0.68, 0.42, 0.48, 0.09);
  b.color(CHERRY, 0.55).box(-0.38, 0, 0.835, 0.09, 0.46, 0.25);
  b.color(CHROME, 0.9).box(-0.43, 0, 0.835, 0.02, 0.5, 0.29);
  // dashboard and steering
  b.color(TEAL_DARK, 0.5).box(0.56, 0, 0.66, 0.3, 0.72, 0.16);
  b.color('#3FE0D0', 2.3).box(0.6, 0.2, 0.745, 0.06, 0.06, 0.012);
  b.color(BUTTER, 2.2).box(0.6, -0.2, 0.745, 0.06, 0.06, 0.012);
  b.color(CHROME, 0.9);
  tube(b, [0.5, 0, 0.7], [0.32, 0, 1.0], 0.025);
  b.push().translate(0.3, 0, 1.02).rotate(1, -0.6);
  b.color(RUBBER, 0.25).lathe(
    [
      [0.15, -0.015],
      [0.17, 0],
      [0.15, 0.015],
      [0.135, 0],
      [0.15, -0.015],
    ],
    18,
    false,
  );
  b.color(CHROME, 0.9).cyl(0, 0, -0.012, 0.012, 0.035, 8);
  b.pop();
  // the hopper: a grey bus tub behind the seat with a butter-yellow lip
  b.color(TUB, 0.35).box(-0.84, 0, 0.6, 0.44, 0.82, 0.62);
  b.color(BUTTER, 0.45).box(-0.84, 0, 0.92, 0.48, 0.86, 0.04);
  // the arms that carry the deck
  b.color(CHROME, 0.9);
  tube(b, [0.9, 0.36, 0.32], [TOOL_TUNING.deckAhead - 0.2, 0.36, 0.22], 0.03);
  tube(b, [0.9, -0.36, 0.32], [TOOL_TUNING.deckAhead - 0.2, -0.36, 0.22], 0.03);
  return b;
}

/** The hopper's contents: a block one metre tall (scaled to the fill) under a scatter of jimmies. */
function fillModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color('#F2D9C4', 0.25).box(0, 0, 0.5, 0.4, 0.78, 1);
  return b;
}

function fillTopModel(): MeshBuilder {
  const b = new MeshBuilder();
  let seed = 7;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 70; i++) {
    b.color(JIMMIES[i % JIMMIES.length], 0.45);
    b.push().translate((rnd() - 0.5) * 0.36, (rnd() - 0.5) * 0.72, 0.006).rotate(2, rnd() * Math.PI);
    b.box(0, 0, 0, 0.05, 0.012, 0.012);
    b.pop();
  }
  return b;
}

/** The deck for a given width: a teal housing with a butter-yellow brush skirt and chrome ends. */
function deckModel(width: number): MeshBuilder {
  const b = new MeshBuilder();
  const x = TOOL_TUNING.deckAhead;
  const d = TOOL_TUNING.deckDepth;
  b.color(BUTTER, 0.2).box(x, 0, 0.035, d * 0.94, width - 0.04, 0.07);
  b.color(TEAL, 0.55).box(x, 0, 0.15, d, width, 0.16);
  b.color(TEAL_DARK, 0.5).box(x - d / 2 + 0.03, 0, 0.24, 0.06, width - 0.1, 0.03);
  b.color(CHROME, 0.92).box(x, width / 2, 0.12, d + 0.04, 0.05, 0.24);
  b.color(CHROME, 0.92).box(x, -width / 2, 0.12, d + 0.04, 0.05, 0.24);
  // a cherry chevron every metre or so, so that the width reads at a glance
  const n = Math.max(1, Math.round(width / 1.1));
  for (let i = 0; i < n; i++) {
    const y = -width / 2 + ((i + 0.5) * width) / n;
    b.color(CHERRY, 0.45).box(x + d / 2 + 0.002, y, 0.15, 0.004, 0.16, 0.06);
  }
  return b;
}

/**
 * A plain staff figure sitting at the wheel (docs/SPEC.md, "In the hand": "a plain staff figure (apron,
 * paper hat) ... as simple as the tools"): a butter-yellow shirt, chocolate trousers, a white bib apron
 * over the chest and the lap, a white paper hat with a cherry band. The apron is tied cross-back, so it
 * reads from behind too, where the default camera sees the driver: two white straps crossing on the back
 * and a bow at the waist, over a low seat back. Boxes, tubes and spheres, in the palette's colours.
 */
export function driverModel(): MeshBuilder {
  const b = new MeshBuilder();
  // legs: thighs along the seat, shins down to the floor plate
  b.color(CHOC, 0.2);
  for (const s of [-1, 1]) {
    tube(b, [-0.2, 0.1 * s, 0.78], [0.2, 0.1 * s, 0.8], 0.065);
    tube(b, [0.2, 0.1 * s, 0.8], [0.3, 0.11 * s, 0.6], 0.055);
    b.color(RUBBER, 0.3).box(0.34, 0.11 * s, 0.6, 0.16, 0.09, 0.06);
    b.color(CHOC, 0.2);
  }
  // body: the shirt
  b.color(BUTTER, 0.3).box(-0.22, 0, 1.06, 0.24, 0.38, 0.52);
  // the apron: a bib over the chest with a cherry pocket, the skirt over the lap and down over the knees
  b.color(RECEIPT, 0.2).box(-0.095, 0, 0.99, 0.02, 0.3, 0.44);
  b.box(0.06, 0, 0.885, 0.3, 0.32, 0.02);
  b.box(0.215, 0, 0.82, 0.02, 0.32, 0.13);
  b.color(CHERRY, 0.35).box(-0.083, 0, 1.06, 0.008, 0.14, 0.1);
  // its straps: up the front, over the shoulders, crossed on the back down to a band round the waist
  b.color(RECEIPT, 0.2);
  for (const s of [-1, 1]) {
    b.box(-0.093, 0.125 * s, 1.26, 0.016, 0.05, 0.12);
    b.box(-0.22, 0.125 * s, 1.326, 0.25, 0.05, 0.016);
  }
  b.box(-0.22, 0, 0.98, 0.252, 0.392, 0.045);
  const cross = Math.atan2(0.3, 0.3);
  for (const s of [-1, 1]) {
    b.push().translate(-0.346, 0, 1.15).rotate(0, s * cross);
    b.box(0, 0, 0, 0.014, 0.44, 0.05);
    b.pop();
  }
  // ... tied in a bow at the back of the waist: a knot and two loops, seen from either side
  b.box(-0.362, 0, 0.985, 0.03, 0.05, 0.05);
  for (const s of [-1, 1]) {
    for (const x of [-0.358, -0.37]) {
      b.tri(x, 0.02 * s, 0.985, x, 0.12 * s, 1.04, x, 0.12 * s, 0.93);
      b.tri(x, 0.02 * s, 0.985, x, 0.12 * s, 0.93, x, 0.12 * s, 1.04);
    }
  }
  // arms to the wheel
  for (const s of [-1, 1]) {
    b.color(BUTTER, 0.3);
    tube(b, [-0.22, 0.21 * s, 1.26], [-0.02, 0.23 * s, 1.04], 0.05);
    b.color(SKIN, 0.25);
    tube(b, [-0.02, 0.23 * s, 1.04], [0.26, 0.13 * s, 1.05], 0.042);
    b.sphere(0.27, 0.13 * s, 1.05, 0.045, 8, 4);
  }
  // a paper hat, boat-shaped, with a cherry band, over hair at the back of the head. Drawn outside in (the
  // hat, the hair, the head, the neck): where the figure gives way (GlazierView), what is drawn first and
  // nearer hides what lies behind it, so seen from behind there is one layer of it over the glaze, not three.
  b.color(RECEIPT, 0.25);
  const z0 = 1.58;
  const z1 = 1.71;
  b.quad([-0.325, -0.108, z0], [-0.075, -0.108, z0], [-0.115, 0, z1], [-0.285, 0, z1]);
  b.quad([-0.075, 0.108, z0], [-0.325, 0.108, z0], [-0.285, 0, z1], [-0.115, 0, z1]);
  b.tri(-0.075, -0.108, z0, -0.075, 0.108, z0, -0.115, 0, z1);
  b.tri(-0.325, 0.108, z0, -0.325, -0.108, z0, -0.285, 0, z1);
  b.color(CHERRY, 0.35).box(-0.2, 0, 1.565, 0.22, 0.21, 0.03);
  b.color(CHOC, 0.2).sphere(-0.225, 0, 1.485, 0.104, 12, 7);
  b.color(SKIN, 0.25).sphere(-0.2, 0, 1.47, 0.11, 12, 7);
  b.cyl(-0.2, 0, 1.31, 1.375, 0.05, 8);
  return b;
}

/**
 * The figure gives way round the point a gust would land (the reticle's point, as the renderer projects it):
 * see-through within `inner`, where `left` of it is drawn, and whole again from `outer`; radii in shares of
 * the view's height. At 1280 x 800 that is 6.5 and 12.5 px from the point: the reticle's hole is 5.5 px in
 * radius and its ring reaches 9.7 px, so the figure gives way under the reticle and little beyond it, and the
 * head (about 15 px in radius from the default camera, 22 px at the narrowest field of view) keeps its outline.
 */
export const STAFF_SEE = { inner: 6.5 / 800, outer: 12.5 / 800, left: 0.12 } as const;

/** How much of the figure is drawn at `r` (a share of the view's height) from the point it gives way round: the shader's sum (solid.ts). */
export function staffKeep(r: number): number {
  const x = Math.min(1, Math.max(0, (r - STAFF_SEE.inner) / (STAFF_SEE.outer - STAFF_SEE.inner)));
  return STAFF_SEE.left + (1 - STAFF_SEE.left) * x * x * (3 - 2 * x);
}

/** Where the figure leans from: the hips, over the seat. */
const HIP_X = -0.2;
const HIP_Z = 0.78;
/** Leaning into a turn at full lock: the turn of the shoulders toward it and the lean, radians; and how fast it follows, 1/s. */
const TURN_TWIST = 0.14;
const TURN_LEAN = 0.06;
const TURN_FOLLOW = 6;

export interface GlazierPose {
  u: number;
  v: number;
  yaw: number;
  /** Width of the deck the rules clear, metres. */
  deckWidth: number;
  /** Hopper fill, 0..1. */
  fill: number;
  /** Draw the staff figure (off in first person: the camera is in its head). */
  driver: boolean;
  /** Ground speed, m/s, for a little shake of the deck while it works. */
  speed: number;
  /** 0 with full motion effects, 1 when reduced motion is on. */
  calm: number;
  /** The Screen shake setting as a factor, 0..1 (render/shake.ts): the rumble shakes the seat view. */
  shake: number;
  time: number;
  /**
   * Where the Fan Remote's gust would land, on screen (normalised device coordinates), and the view's aspect:
   * the figure gives way round it. Null when the fan is not aimed or has no point on the glaze.
   */
  see: { x: number; y: number; aspect: number } | null;
}

/** Height of the hopper's contents when full, metres above the glaze, and where they start. */
const FILL_BASE = 0.33;
const FILL_FULL = 0.55;

export class GlazierView {
  readonly group = new Group();
  private readonly mat: RawShaderMaterial;
  /** The figure's own material: the same, but it gives way round the point the fan is aimed at. */
  private readonly staffMat: RawShaderMaterial;
  private readonly body: Mesh;
  private readonly driver: Mesh;
  private readonly deck: Mesh;
  private readonly fill: Mesh;
  private readonly fillTop: Mesh;
  private deckW = -1;
  private readonly at = new Matrix4();
  private readonly tmp = new Matrix4();
  private readonly sc = new Matrix4();
  /** The figure leaning into a turn: how far (-1..1, full lock to the left is 1), and the heading and time it was worked out from. */
  private turn = 0;
  private lastYaw = NaN;
  private lastTime = 0;
  /** For tests: the figure is giving way round the fan's point this frame. */
  seeing = false;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.mat = makeSolidMaterial(shared, hdr);
    this.staffMat = makeSolidMaterial(shared, hdr, { seeThrough: STAFF_SEE });
    const mk = (g: BufferGeometry): Mesh => {
      const m = new Mesh(g, this.mat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.body = mk(bodyModel().geometry());
    this.driver = mk(driverModel().geometry());
    this.driver.material = this.staffMat;
    this.deck = mk(deckModel(1).geometry());
    this.fill = mk(fillModel().geometry());
    this.fillTop = mk(fillTopModel().geometry());
    this.group.matrixAutoUpdate = false;
    this.group.visible = false;
  }

  /** Nobody drives it: the figure sits straight when it is next at the wheel. */
  hide(): void {
    this.group.visible = false;
    this.turn = 0;
    this.lastYaw = NaN;
    this.seeing = false;
  }

  update(p: GlazierPose): void {
    this.group.visible = true;
    if (Math.abs(p.deckWidth - this.deckW) > 1e-6) {
      this.deck.geometry.dispose();
      this.deck.geometry = deckModel(p.deckWidth).geometry();
      this.deckW = p.deckWidth;
    }
    standAt(p.u, p.v, p.yaw, this.at);
    // a working rumble: the body rides a few millimetres up and down (from the seat, the view's lower part
    // shakes with it: the Screen shake setting scales it, and at 0 it is still)
    const rumble = (1 - p.calm) * p.shake * Math.min(1, p.speed / 2) * Math.sin(p.time * 37) * 0.006;
    const e = this.at.elements;
    const lift = (m: Matrix4, z: number): void => {
      m.copy(this.at);
      const me = m.elements;
      me[12] += e[8] * z;
      me[13] += e[9] * z;
      me[14] += e[10] * z;
    };
    lift(this.body.matrix, rumble);
    this.body.matrixWorld.copy(this.body.matrix);
    this.driver.visible = p.driver;
    // a little life at the wheel: into a turn the shoulders turn toward it and the figure leans in, the
    // hands going round with the wheel; it follows the Glazier's own turning (none with reduced motion)
    const dt = p.time - this.lastTime;
    let rate = 0;
    if (Number.isFinite(this.lastYaw) && dt > 1e-4) {
      let dy = p.yaw - this.lastYaw;
      dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
      rate = dy / dt;
    }
    this.lastYaw = p.yaw;
    this.lastTime = p.time;
    const want = (1 - p.calm) * Math.max(-1, Math.min(1, rate / TOOL_TUNING.rideTurnRate));
    this.turn = p.calm >= 1 ? 0 : this.turn + (want - this.turn) * (1 - Math.exp(-TURN_FOLLOW * Math.max(0, Math.min(0.1, dt))));
    this.tmp.makeTranslation(HIP_X, 0, HIP_Z);
    this.tmp.multiply(this.sc.makeRotationZ(this.turn * TURN_TWIST));
    this.tmp.multiply(this.sc.makeRotationX(-this.turn * TURN_LEAN));
    this.tmp.multiply(this.sc.makeTranslation(-HIP_X, 0, -HIP_Z));
    this.driver.matrix.multiplyMatrices(this.body.matrix, this.tmp);
    this.driver.matrixWorld.copy(this.driver.matrix);
    // ... and it gives way round the point the Fan Remote is aimed at, so that it never hides it
    const see = this.staffMat.uniforms.uSee.value as Vector4;
    this.seeing = p.driver && p.see !== null;
    if (p.see) see.set(p.see.x, p.see.y, p.see.aspect, 1);
    else see.w = 0;
    this.deck.matrix.copy(this.at);
    this.deck.matrixWorld.copy(this.at);
    // the hopper's contents: a block scaled to the fill, its jimmies on top
    const f = Math.max(0, Math.min(1, p.fill));
    const h = FILL_BASE + f * FILL_FULL;
    this.fill.visible = f > 0.002;
    this.fillTop.visible = f > 0.002;
    this.tmp.makeTranslation(-0.84, 0, FILL_BASE);
    this.tmp.multiply(this.sc.makeScale(1, 1, Math.max(1e-3, f * FILL_FULL)));
    this.fill.matrix.multiplyMatrices(this.body.matrix, this.tmp);
    this.fill.matrixWorld.copy(this.fill.matrix);
    this.tmp.makeTranslation(-0.84, 0, h);
    this.fillTop.matrix.multiplyMatrices(this.body.matrix, this.tmp);
    this.fillTop.matrixWorld.copy(this.fillTop.matrix);
  }

  dispose(): void {
    this.staffMat.dispose();
    this.body.geometry.dispose();
    this.driver.geometry.dispose();
    this.deck.geometry.dispose();
    this.fill.geometry.dispose();
    this.fillTop.geometry.dispose();
  }
}
