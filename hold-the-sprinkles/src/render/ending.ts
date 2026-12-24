// The giant hand takes the plate (docs/SPEC.md, "The ending"; the timeline is
// content/ending.ts, the clock app/ending.ts). The hand comes down out of the
// ceiling to the rim of the plate, on the side the player faces as it sets
// out, takes hold of it, and the plate goes up, is turned a little
// for the customer to look it over, and comes back down; the hand lets go and
// goes back up. It is the hand that lifts the mug (render/moments.ts), as big
// again as the plate is to the mug: the customer's at Table 7, who leans in for
// the plate meanwhile (render/customer.ts). Its skin is lit as skin and hazed
// less than the glaze (rig.ts SKIN), so it reads as a hand in every light.
//
// While the plate is up it is the room that moves, not the plate: the backdrop
// turns the room and lets it drop away around the plate (render/backdrop.ts),
// and the donut, the player and everything on it stay exactly where they are.
// Nothing the player does is taken away meanwhile. With reduced motion the
// room stays still and the hand only comes and goes.

import { Group, Matrix3, Matrix4, Mesh, Vector3, type IUniform } from 'three';
import { ENDING_SHOW, PLATE_HAND, PLATE_LIFT } from '../content/ending.ts';
import { R_MAJOR } from '../sim/geom.ts';
import { PLATE_R, PLATE_Y } from './backdrop.ts';
import { plateHand } from './handmodel.ts';
import { Making } from './making.ts';
import { makeSolidMaterial } from './solid.ts';

/** How far the plate goes up at the top of the lift, metres (the room's horizon drops PLATE_LIFT.drop with it). */
export const LIFT_METRES = 170;
/** The hand is far off and drawn this much less fogged than the glaze, so that it reads against the room (its skin less again: rig.ts SKIN.fog). */
const HAND_FOG = 0.45;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

/** How far up the plate is at `t` seconds from the bell: 0 on the counter, 1 at the top of the lift. */
export function plateLift(t: number): number {
  const S = ENDING_SHOW;
  if (!(t >= S.lift) || t >= S.down) return 0;
  if (t < S.up) return smooth((t - S.lift) / (S.up - S.lift));
  if (t < S.lower) return 1;
  return 1 - smooth((t - S.lower) / (S.down - S.lower));
}

/** The plate's turn while it is held up, as a share of PLATE_LIFT.turn: out and back, once. */
export function plateTurn(t: number): number {
  const S = ENDING_SHOW;
  if (!(t >= S.up) || t >= S.lower) return 0;
  return Math.sin((Math.PI * (t - S.up)) / (S.lower - S.up));
}

/** How far off the hand is: 0 holding the rim, 1 back up out of sight (and not drawn). */
export function handAway(t: number): number {
  const S = ENDING_SHOW;
  if (!(t >= S.reachIn) || t >= S.gone) return 1;
  if (t < S.grip) {
    const k = clamp01((t - S.reachIn) / (S.grip - S.reachIn));
    return (1 - k) ** 3;
  }
  if (t < S.letGo) return 0;
  const k = clamp01((t - S.letGo) / (S.gone - S.letGo));
  return k * k;
}

/** Where a level ray from (x, z) the way (dx, dz) leaves the plate: a point on the rim, [x, z]. */
export function rimAhead(x: number, z: number, dx: number, dz: number): [number, number] {
  const k = Math.hypot(dx, dz) || 1;
  const ux = dx / k;
  const uz = dz / k;
  const pd = x * ux + z * uz;
  const c = x * x + z * z - PLATE_R * PLATE_R;
  const s = -pd + Math.sqrt(Math.max(0, pd * pd - c));
  const qx = x + ux * s;
  const qz = z + uz * s;
  const q = Math.hypot(qx, qz) || 1;
  return [(qx / q) * PLATE_R, (qz / q) * PLATE_R];
}

/** Across the hole from the Pass: the farthest the rim is from anyone ringing the bell. */
const FAR_RIM = R_MAJOR + PLATE_R;

/**
 * The hand's size for a rim this far off (metres, level): PLATE_HAND.scale across the hole from the
 * Pass, and in step with the distance for a rim nearer, down to PLATE_HAND.nearest of it, so that the
 * hand looks the same size wherever it comes down (once, at the end, so the difference never shows).
 */
export function handScale(dist: number): number {
  const share = Math.min(1, Math.max(PLATE_HAND.nearest, dist / FAR_RIM));
  return Math.round(PLATE_HAND.scale * share * 100) / 100;
}

const _m = new Matrix4();
const _r = new Matrix4();
const _x = new Vector3();
const _y = new Vector3(0, 1, 0);
const _z = new Vector3();
const _yk = new Vector3();
const _zk = new Vector3();
const _o = new Vector3();

export class EndingView {
  readonly group = new Group();
  private readonly hand: Mesh;
  /** Where the hand takes hold: the way out from the plate's centre to it (unit, level), once placed. */
  private readonly out = new Vector3(1, 0, 0);
  private placed = false;
  /** The size the hand is drawn at (handScale): the sleeve with it, which ends as far up in the view for a rim close by as for one across the hole. */
  private scale = PLATE_HAND.scale;
  /** The room as the plate sees it while it is up (for the backdrop): its turn, how far it has dropped (metres), and its horizon's drop. */
  readonly roomRot = new Matrix3();
  roomLift = 0;
  roomDrop = 0;
  /** For tests: what was drawn in the last frame. */
  readonly seen = { hand: false, away: 1, lift: 0 };

  private readonly making: Making;

  constructor(shared: Record<string, IUniform>, hdr: boolean, making: Making = new Making(true)) {
    this.making = making;
    const mat = makeSolidMaterial(shared, hdr);
    (mat.uniforms.uFogScale as IUniform<number>).value = HAND_FOG;
    this.hand = new Mesh(making.geo(() => plateHand(PLATE_HAND.sleeveEnd.map((c) => c / PLATE_HAND.scale))), mat);
    this.hand.matrixAutoUpdate = false;
    this.hand.visible = false;
    this.group.add(this.hand);
    this.group.matrixAutoUpdate = false;
  }

  /** Another game: nothing staged. */
  reset(): void {
    this.placed = false;
    this.hand.visible = false;
    this.still();
  }

  private still(): void {
    this.roomRot.identity();
    this.roomLift = 0;
    this.roomDrop = 0;
    this.seen.hand = false;
    this.seen.away = 1;
    this.seen.lift = 0;
  }

  /**
   * Seconds since the bell (`t`, app/ending.ts), and the camera: where it is,
   * where it looks and its up. The rim the hand takes is chosen once, as the
   * hand sets out, along the way the camera faces.
   */
  update(t: number, cam: Vector3, fwd: Vector3, up: Vector3, reduced: boolean): void {
    if (!(t >= 0)) this.placed = false;
    if (!(t >= 0) || t >= ENDING_SHOW.gone) {
      this.hand.visible = false;
      this.still();
      return;
    }
    if (!this.placed && t > ENDING_SHOW.reachIn) {
      this.place(cam, fwd, up);
      this.placed = true;
    }
    const away = handAway(t);
    const out = this.out;
    _z.crossVectors(out, _y);
    if (away < 1) {
      _o.set(out.x * PLATE_R, PLATE_Y, out.z * PLATE_R)
        .addScaledVector(out, away * PLATE_HAND.out)
        .addScaledVector(_y, away * PLATE_HAND.above);
      _m.makeBasis(_x.copy(out).multiplyScalar(this.scale), _yk.copy(_y).multiplyScalar(this.scale), _zk.copy(_z).multiplyScalar(this.scale)).setPosition(_o);
      this.making.need(this.hand.geometry);
      this.hand.matrix.copy(_m);
      this.hand.matrixWorld.copy(_m);
      this.hand.visible = true;
    } else this.hand.visible = false;
    // the plate up: the room as the plate sees it, tipped toward the hand and turned
    const lift = reduced ? 0 : plateLift(t);
    const turn = reduced ? 0 : plateTurn(t) * PLATE_LIFT.turn;
    _r.makeRotationAxis(_z.normalize(), lift * PLATE_LIFT.tilt);
    _m.makeRotationY(turn);
    _r.multiply(_m);
    this.roomRot.setFromMatrix4(_r);
    this.roomLift = lift * LIFT_METRES;
    this.roomDrop = lift * PLATE_LIFT.drop;
    this.seen.hand = this.hand.visible;
    this.seen.away = away;
    this.seen.lift = lift;
  }

  /** The rim along the way the camera faces (looking straight down, the way the top of the view points). */
  private place(cam: Vector3, fwd: Vector3, up: Vector3): void {
    let dx = fwd.x;
    let dz = fwd.z;
    if (dx * dx + dz * dz < 0.09) {
      dx = up.x;
      dz = up.z;
    }
    const n = Math.hypot(dx, dz);
    if (n < 1e-6) {
      dx = cam.x;
      dz = cam.z;
    }
    const q = rimAhead(cam.x, cam.z, dx, dz);
    this.out.set(q[0] / PLATE_R, 0, q[1] / PLATE_R);
    // as big as it is across the hole from the Pass, less for a rim close by (the whole hand would fill the view)
    this.scale = handScale(Math.hypot(q[0] - cam.x, q[1] - cam.z));
  }

  dispose(): void {
    this.hand.geometry.dispose();
    (this.hand.material as { dispose(): void }).dispose();
  }
}
