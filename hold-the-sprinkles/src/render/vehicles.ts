// The Glazier, drawn: the machine (glaziermodel.ts) and the staff member at its wheel (staffmodel.ts). It stands
// where the player sits, facing the Glazier's own heading; the candy in its glass hopper rises as the simulation's
// hopper fills; the deck out in front is as wide as the deck the rules clear, its brush turning with the speed and its
// small lamps blinking while it works; and the driver, drawn for the third-person view, leans into the turns, turns the
// wheel, looks where the machine goes, and gives way round the point the Fan Remote is aimed at from the seat.
// Everything here reads state; nothing decides.

import { BufferGeometry, Group, Matrix4, Mesh, type IUniform, type RawShaderMaterial, type Vector4 } from 'three';
import { STAT_DEFAULTS } from '../content/stats.ts';
import { TOOL_TUNING } from '../content/tools.ts';
import { BRUSH, LAYERS, TANK, bodyModel, brushModel, deckModel, glassModel, heapModel, lampModel } from './glaziermodel.ts';
import { Making, remade } from './making.ts';
import { standAt } from './placed.ts';
import { makeGlassMaterial, makeSolidMaterial } from './solid.ts';
import { STAFF_AT, driverModel, wheelModel } from './staffmodel.ts';
import { TankCandy } from './tank.ts';

export { driverModel };

/**
 * The figure gives way round the point a gust would land (the reticle's point, as the renderer projects it):
 * see-through within `inner`, where `left` of it is drawn, and whole again from `outer`; radii in shares of
 * the view's height. At 1280 x 800 that is 6.5 and 12.5 px from the point: the reticle's hole is 5.5 px in
 * radius and its ring reaches 9.7 px, so the figure gives way under the reticle and little beyond it, and the
 * head (about 15 px in radius from the default camera, 22 px at the narrowest field of view) keeps its outline.
 * (So little of it is left because up to four of its layers lie over one another there: collar, neck, cap, hair.)
 */
export const STAFF_SEE = { inner: 6.5 / 800, outer: 12.5 / 800, left: 0.08 } as const;

/** How much of the figure is drawn at `r` (a share of the view's height) from the point it gives way round: the shader's sum (solid.ts). */
export function staffKeep(r: number): number {
  const x = Math.min(1, Math.max(0, (r - STAFF_SEE.inner) / (STAFF_SEE.outer - STAFF_SEE.inner)));
  return STAFF_SEE.left + (1 - STAFF_SEE.left) * x * x * (3 - 2 * x);
}

/** Leaning into a turn at full lock: the lean, the turn of the shoulders toward it, of the wheel, and of the head, which looks where the machine is going; radians. And how fast it follows, 1/s. */
const TURN_LEAN = 0.06;
const TURN_TWIST = 0.17;
const TURN_WHEEL = 0.62;
const TURN_HEAD = 0.5;
const TURN_FOLLOW = 6;
/** The lamps' beat while the machine works, seconds from one half of them to the other: slower than three flashes a second. */
const BLINK = 0.45;
/** How far the brush turns for a metre driven, radians: slower than it would roll, so that its spiral can be seen to run. */
const BRUSH_TURN = 2.6;

/** The width of the deck the machine is bought with, metres: made first. */
const DECK_FIRST = STAT_DEFAULTS.deckWidth;

export interface GlazierPose {
  u: number;
  v: number;
  yaw: number;
  /** Width of the deck the rules clear, metres. */
  deckWidth: number;
  /** Hopper fill, 0..1. */
  fill: number;
  /** The topping of the zone it stands in, and whether the candy has its colour-blind colours. */
  topping: number;
  safe: boolean;
  /** Draw the staff figure (off in first person: the camera is in its head). */
  driver: boolean;
  /** Ground speed, m/s, for a little shake of the deck while it works. */
  speed: number;
  /** 0 with full motion effects, 1 when reduced motion is on. */
  calm: number;
  /** The Screen shake setting as a factor, 0..1 (render/shake.ts): the rumble shakes the seat view. */
  shake: number;
  /** Reduce flashing: the lamps burn steadily while the machine works instead of blinking. */
  steady?: boolean;
  time: number;
  /**
   * Where the Fan Remote's gust would land, on screen (normalised device coordinates), and the view's aspect:
   * the figure gives way round it. Null when the fan is not aimed or has no point on the glaze.
   */
  see: { x: number; y: number; aspect: number } | null;
}

export class GlazierView {
  readonly group = new Group();
  private readonly mat: RawShaderMaterial;
  /** The figure's own material: the same, but it gives way round the point the fan is aimed at, and bends. */
  private readonly staffMat: RawShaderMaterial;
  private readonly glassMat: RawShaderMaterial;
  private readonly body: Mesh;
  /** The figure with the steering wheel in its hands; from the seat, where it is not drawn, the wheel by itself. */
  private readonly driver: Mesh;
  private readonly deck: Mesh;
  private readonly candy: Mesh;
  private readonly heap: Mesh;
  private readonly brush: Mesh;
  private readonly lamps: Mesh;
  private readonly wheel: Mesh;
  private readonly glass: Mesh;
  private readonly making: Making;
  /** What is as wide as the deck, and the same for a new width while it is being made. */
  private wide: Wide;
  private next: Wide | null = null;
  /** The candy in the tank, layer on layer; what the heap on it is of (a topping: it was made as jimmies), and in which colours. */
  private readonly tank: TankCandy;
  private heaped = 0;
  private safe = false;
  private readonly at = new Matrix4();
  private readonly tmp = new Matrix4();
  private readonly sc = new Matrix4();
  /** The figure leaning into a turn: how far (-1..1, full lock to the left is 1), and the heading and time it was worked out from. */
  private turn = 0;
  private lastYaw = NaN;
  private lastTime = 0;
  /** How far the brush has turned, and how fast the machine goes, eased (its lamps go on and off by it). */
  private spin = 0;
  private pace = 0;
  /** For tests: the figure is giving way round the fan's point this frame. */
  seeing = false;

  constructor(shared: Record<string, IUniform>, hdr: boolean, making: Making = new Making(true)) {
    this.mat = makeSolidMaterial(shared, hdr);
    this.staffMat = makeSolidMaterial(shared, hdr, { seeThrough: STAFF_SEE, joints: STAFF_AT });
    this.glassMat = makeGlassMaterial(shared, hdr);
    this.making = making;
    this.wide = this.widths(DECK_FIRST);
    const mk = (g: BufferGeometry, mat = this.mat): Mesh => {
      const m = new Mesh(g, mat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    this.body = mk(making.geo(bodyModel));
    this.driver = mk(making.geo(() => driverModel(true)), this.staffMat);
    this.deck = mk(this.wide.deck);
    this.candy = mk(new BufferGeometry());
    this.tank = new TankCandy(this.candy.geometry);
    this.heap = mk(making.geo(heapModel));
    this.brush = mk(this.wide.brush);
    this.lamps = mk(this.wide.lamps);
    this.wheel = mk(making.geo(() => wheelModel()));
    this.glass = mk(making.geo(glassModel), this.glassMat);
    this.glass.renderOrder = 1;
    this.group.matrixAutoUpdate = false;
    this.group.visible = false;
  }

  /** The deck, its brush and its lamps for a width, waiting to be made. */
  private widths(width: number): Wide {
    const halves = { split: 0, count: 0 };
    return {
      width,
      halves,
      deck: this.making.geo(() => deckModel(width)),
      brush: this.making.geo(() => brushModel(width)),
      lamps: this.making.geo(() => {
        const lamps = lampModel(width);
        halves.split = lamps.split * 3;
        halves.count = lamps.b.idx.length;
        return lamps.b;
      }),
    };
  }

  /** Nobody drives it: the figure sits straight when it is next at the wheel. */
  hide(): void {
    this.group.visible = false;
    this.turn = 0;
    this.lastYaw = NaN;
    this.pace = 0;
    this.spin = 0;
    this.seeing = false;
    this.tank.empty();
  }

  /** The deck, its brush and its lamps, as wide as the rules clear now: shown as soon as all three are made. */
  private widen(width: number): void {
    if (Math.abs(width - this.wide.width) > 1e-6 && Math.abs(width - (this.next?.width ?? 0)) > 1e-6) {
      if (this.next) this.drop(this.next);
      this.next = this.widths(width);
    }
    const n = this.next;
    if (n) {
      this.making.need(n.lamps);
      this.making.need(n.brush);
      this.making.need(n.deck);
      if (n.deck.index === null || n.brush.index === null || n.lamps.index === null) return;
      this.drop(this.wide);
      this.wide = n;
      this.next = null;
      this.deck.geometry = n.deck;
      this.brush.geometry = n.brush;
      this.lamps.geometry = n.lamps;
    }
  }

  private drop(w: Wide): void {
    this.making.drop(w.deck);
    this.making.drop(w.brush);
    this.making.drop(w.lamps);
  }

  /** `mesh` set down at the machine's place, `z` metres up from it. */
  private lift(mesh: Mesh, z: number): void {
    const m = mesh.matrix.copy(this.at).elements;
    m[12] += m[8] * z;
    m[13] += m[9] * z;
    m[14] += m[10] * z;
    mesh.matrixWorld.copy(mesh.matrix);
  }

  /** `mesh` at `on`, moved by what stands in `tmp`. */
  private ride(mesh: Mesh, on: Matrix4): void {
    mesh.matrix.multiplyMatrices(on, this.tmp);
    mesh.matrixWorld.copy(mesh.matrix);
  }

  update(p: GlazierPose): void {
    this.group.visible = true;
    this.widen(p.deckWidth);
    for (let i = 0; i < this.group.children.length; i++) {
      const m = this.group.children[i] as Mesh;
      if (m.visible) this.making.need(m.geometry);
    }
    standAt(p.u, p.v, p.yaw, this.at);
    // a working rumble: the body rides a few millimetres up and down (from the seat, the view's lower part
    // shakes with it: the Screen shake setting scales it, and at 0 it is still)
    const rumble = (1 - p.calm) * p.shake * Math.min(1, p.speed / 2) * Math.sin(p.time * 37) * 0.006;
    this.lift(this.body, rumble);
    this.lift(this.glass, rumble);
    this.lift(this.deck, 0);
    this.lift(this.lamps, 0);
    const dt = p.time - this.lastTime;
    const step = Math.max(0, Math.min(0.1, dt));
    this.steer(p, dt, step);
    // the deck at work: its brush turns with the way made, and its lamps blink, one half and the other
    this.pace += (p.speed - this.pace) * (1 - Math.exp(-8 * step));
    if (p.calm < 1) this.spin = (this.spin + p.speed * step * BRUSH_TURN) % (2 * Math.PI);
    this.tmp.makeRotationY(this.spin).setPosition(TOOL_TUNING.deckAhead + BRUSH.ahead, 0, BRUSH.z);
    this.ride(this.brush, this.at);
    this.lamps.visible = this.pace > 0.4;
    const first = Math.floor(p.time / BLINK) % 2 === 0;
    const { split, count } = this.wide.halves;
    if (p.steady) this.lamps.geometry.setDrawRange(0, Infinity);
    else if (first) this.lamps.geometry.setDrawRange(0, split);
    else this.lamps.geometry.setDrawRange(split, count - split);
    // the hopper's candy: so many layers against the glass, and the heap on top of them
    const f = Math.max(0, Math.min(1, p.fill));
    this.candy.visible = this.heap.visible = f > 0.002;
    this.tank.fill(Math.min(LAYERS, Math.ceil(f * LAYERS)), p.topping, p.safe);
    // (the heap is of what the uppermost layer is of)
    const top = this.tank.top;
    if (top >= 0 && (top !== this.heaped || p.safe !== this.safe) && this.heap.geometry.index !== null) {
      remade(this.heap.geometry, heapModel(top, p.safe));
      this.heaped = top;
      this.safe = p.safe;
    }
    this.tmp.makeTranslation(TANK.x, 0, 0);
    this.ride(this.candy, this.body.matrix);
    this.tmp.makeTranslation(TANK.x, 0, TANK.floor + f * (TANK.full - TANK.floor));
    this.ride(this.heap, this.body.matrix);
  }

  /** A little life at the wheel: into a turn the figure leans in and turns the wheel, its shoulders go with it and its head before it. It follows the Glazier's own turning (not at all with reduced motion). */
  private steer(p: GlazierPose, dt: number, step: number): void {
    let rate = 0;
    if (Number.isFinite(this.lastYaw) && dt > 1e-4) {
      let dy = p.yaw - this.lastYaw;
      dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
      rate = dy / dt;
    }
    this.lastYaw = p.yaw;
    this.lastTime = p.time;
    const want = (1 - p.calm) * Math.max(-1, Math.min(1, rate / TOOL_TUNING.rideTurnRate));
    this.turn = p.calm >= 1 ? 0 : this.turn + (want - this.turn) * (1 - Math.exp(-TURN_FOLLOW * step));
    this.driver.visible = p.driver;
    this.wheel.visible = !p.driver;
    if (p.driver) {
      this.tmp.makeTranslation(STAFF_AT.hipX, 0, STAFF_AT.hipZ);
      this.tmp.multiply(this.sc.makeRotationX(-this.turn * TURN_LEAN));
      this.tmp.multiply(this.sc.makeTranslation(-STAFF_AT.hipX, 0, -STAFF_AT.hipZ));
      this.ride(this.driver, this.body.matrix);
      (this.staffMat.uniforms.uPose.value as Vector4).set(this.turn * TURN_TWIST, this.turn * TURN_WHEEL, this.turn * TURN_HEAD, 0);
    } else {
      this.tmp.makeRotationY(-STAFF_AT.lean).setPosition(STAFF_AT.wheelX, 0, STAFF_AT.wheelZ);
      this.tmp.multiply(this.sc.makeRotationZ(this.turn * TURN_WHEEL));
      this.ride(this.wheel, this.body.matrix);
    }
    // ... and it gives way round the point the Fan Remote is aimed at, so that it never hides it
    const see = this.staffMat.uniforms.uSee.value as Vector4;
    this.seeing = p.driver && p.see !== null;
    if (p.see) see.set(p.see.x, p.see.y, p.see.aspect, 1);
    else see.w = 0;
  }

  dispose(): void {
    this.staffMat.dispose();
    this.glassMat.dispose();
    for (const m of this.group.children) (m as Mesh).geometry.dispose();
    if (this.next) this.drop(this.next);
  }
}

/** The models as wide as the deck; of the lamps' corners, how many are the first half's and how many there are. */
interface Wide {
  width: number;
  halves: { split: number; count: number };
  deck: BufferGeometry;
  brush: BufferGeometry;
  lamps: BufferGeometry;
}
