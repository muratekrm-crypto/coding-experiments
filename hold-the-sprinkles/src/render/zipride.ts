// What carries the player across the hole on the zipline: a trolley of two grooved wheels between cherry side plates, a chrome bail under
// it and a strap that comes down to the rider, at the upper right of the view; and the stretch of cable it runs on, three steel strands
// laid round each other, which the lamp draws a broken line of light along. All of it stands in the cable's own frame, in the material
// the towers and the cable have (crewview.ts), and is drawn only during the ride.
//
// The near stretch goes with the trolley a third of a turn of its strands at a time, so that the lay stands still in the world while the
// wheels roll over it.

import { Group, Matrix4, Mesh, Vector3, type BufferGeometry, type RawShaderMaterial } from 'three';
import { MeshBuilder } from './build.ts';
import { Making } from './making.ts';

const TAU = Math.PI * 2;
/** The cable as a tube, for far off (crewview.ts), and the strands' lay round it: metres a full turn, how far out, how thick. */
export const CABLE_R = 0.045;
const LAY = 0.42;
const STRANDS = 3;
const STRAND_OUT = 0.031;
const STRAND_R = 0.0285;
/** The near stretch of it: from this far behind the trolley to so far ahead, metres. */
const NEAR_BACK = 2.8;
const NEAR_AHEAD = 7.2;
/** A wheel: how far out its groove runs, and where the two are along the trolley. */
const WHEEL_R = 0.085;
const WHEEL_X = 0.17;
const WHEEL_Z = STRAND_OUT + STRAND_R + WHEEL_R;
/** Where the trolley is from the eye while it rides: ahead, to the right and above, metres (renderer.ts zipCamera hangs the eye there). */
export const RIDE_AHEAD = 2.3;
export const RIDE_RIGHT = 0.48;
export const RIDE_UP = 0.62;

/** The near stretch of cable along x, from -NEAR_BACK to NEAR_AHEAD. */
export function cableModel(): MeshBuilder {
  const b = new MeshBuilder();
  const n = Math.round(((NEAR_BACK + NEAR_AHEAD) / LAY) * 9);
  for (let k = 0; k < STRANDS; k++) {
    const path: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const x = -NEAR_BACK + ((NEAR_BACK + NEAR_AHEAD) * i) / n;
      const a = (x / LAY + k / STRANDS) * TAU;
      path.push([x, Math.cos(a) * STRAND_OUT, Math.sin(a) * STRAND_OUT]);
    }
    b.mat('steel', k === 0 ? '#B4BBC5' : '#99A0AB', 0.9).tube(path, STRAND_R, 6, { ends: 'open' });
  }
  return b;
}

/** A wheel of the trolley about y at the origin: a chrome rim with a groove, five spokes, a hub. */
export function wheelModel(): MeshBuilder {
  const b = new MeshBuilder().push().rotate(0, Math.PI / 2);
  b.mat('chrome', '#D9DEE4').turn([[WHEEL_R + 0.022, -0.034], [WHEEL_R + 0.024, -0.028], [WHEEL_R, -0.008], [WHEEL_R, 0.008], [WHEEL_R + 0.024, 0.028], [WHEEL_R + 0.022, 0.034], [WHEEL_R - 0.018, 0.03], [WHEEL_R - 0.018, -0.03], [WHEEL_R + 0.022, -0.034]], 24);
  b.mat('enamel', '#F4C64E').turn([[0.03, -0.031], [0.034, -0.02], [0.034, 0.02], [0.03, 0.031], [0, 0.034]], 12);
  for (let k = 0; k < 5; k++) b.push().rotate(2, (k / 5) * TAU).box(0.05, 0, 0, 0.055, 0.02, 0.03).pop();
  return b.pop();
}

/** The trolley without its wheels: x along the cable, z up, the cable through the origin. */
export function trolleyModel(): MeshBuilder {
  const b = new MeshBuilder();
  for (const s of [-1, 1]) {
    // a side plate, long and rounded, with a chrome edge and the two axle nuts
    const y = s * 0.056;
    b.push().translate(0, y, WHEEL_Z - 0.03).rotate(0, Math.PI / 2);
    b.mat('enamel', '#C9252C').block(0, 0, 0, 0.5, 0.15, 0.014, 0.006);
    b.mat('enamel', '#FBF3E2').block(0, 0, -s * 0.008, 0.2, 0.05, 0.006, 0.002);
    b.pop();
    for (const x of [-WHEEL_X, WHEEL_X]) b.push().translate(x, y + s * 0.006, WHEEL_Z).rotate(0, (-s * Math.PI) / 2).mat('chrome', '#D9DEE4').turn([[0.024, 0], [0.024, 0.012], [0.016, 0.018], [0, 0.02]], 6).pop();
    // the cheek that goes down past the cable to the bail
    b.push().translate(0, y, 0).rotate(0, Math.PI / 2).mat('steel', '#AEB6BF').block(0, -0.045, 0, 0.09, 0.26, 0.01, 0.004).pop();
  }
  // the bail: a pin across, a ring on it
  b.push().translate(0, -0.075, -0.145).rotate(0, -Math.PI / 2).mat('chrome', '#D9DEE4').turn([[0.013, 0], [0.013, 0.15], [0, 0.152]], 10).pop();
  const ringPts: number[][] = [];
  for (let i = 0; i < 20; i++) ringPts.push([Math.sin((i / 20) * TAU) * 0.055, 0, -0.195 + Math.cos((i / 20) * TAU) * 0.055]);
  b.mat('chrome', '#D9DEE4').tube(ringPts, 0.011, 8, { closed: true });
  // the strap: a band of teal webbing, back and down to the rider, doubled where it goes round the ring; its two stitched edges
  const drop: readonly (readonly [number, number, number])[] = [[0, 0, -0.245], [-0.16, 0.01, -0.33], [-0.52, 0.03, -0.55], [-0.95, 0.06, -0.86], [-1.45, 0.09, -1.32]];
  const along = (t: number): [number, number, number] => {
    const f = Math.min(drop.length - 1.0001, t * (drop.length - 1));
    const i = Math.floor(f);
    const k = f - i;
    return [0, 1, 2].map((c) => drop[i][c] + (drop[i + 1][c] - drop[i][c]) * k) as [number, number, number];
  };
  for (const [wide, off, hex] of [[0.075, 0, '#2C8C86'], [0.012, 0.022, '#F4E9CF'], [0.012, -0.022, '#F4E9CF']] as const) {
    b.mat('cloth', hex).sheet(2, 18, (a, t) => {
      const p = along(t);
      const twist = 0.35 * Math.sin(t * 3);
      const w = (a - 0.5) * wide + off;
      return [p[0] - (off === 0 ? 0 : 0.004), p[1] + w * Math.cos(twist), p[2] + w * Math.sin(twist) + (off === 0 ? 0 : 0.004)];
    }, { both: true });
  }
  return b;
}

const _m = new Matrix4();
const _t = new Matrix4();

/** The trolley and the near stretch of the cable, on the ride. */
export class ZipRide {
  readonly group = new Group();
  private readonly making: Making;
  private readonly parts: { geo: BufferGeometry; mesh: Mesh }[];
  private readonly frame = new Matrix4();
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly up = new Vector3();

  constructor(mat: RawShaderMaterial, making: Making) {
    this.making = making;
    const part = (geo: BufferGeometry): { geo: BufferGeometry; mesh: Mesh } => {
      const mesh = new Mesh(geo, mat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { geo, mesh };
    };
    const wheel = making.geo(wheelModel);
    this.parts = [part(making.geo(cableModel)), part(making.geo(trolleyModel)), part(wheel), part(wheel)];
    this.group.matrixAutoUpdate = false;
    this.group.visible = false;
  }

  hide(): void {
    this.group.visible = false;
  }

  /**
   * The trolley `s` metres along the cable from `a` toward `b`; `up`: the way up; `time`: the display's, for its sway.
   */
  show(a: Vector3, b: Vector3, up: Vector3, s: number, time: number): void {
    this.group.visible = true;
    for (let i = 0; i < this.parts.length; i++) this.making.need(this.parts[i].geo);
    this.along.subVectors(b, a).normalize();
    this.side.crossVectors(up, this.along).normalize();
    this.up.crossVectors(this.along, this.side);
    const step = LAY / STRANDS;
    // the cable's model goes along by whole strands: it slips under the trolley without being seen to
    this.put(this.parts[0].mesh, a, Math.floor(s / step) * step, null);
    this.put(this.parts[1].mesh, a, s, _m.makeRotationX(0.05 * Math.sin(time * 2.3) + 0.02 * Math.sin(time * 5.1)));
    for (let k = 0; k < 2; k++) {
      _m.makeTranslation(k === 0 ? -WHEEL_X : WHEEL_X, 0, WHEEL_Z).multiply(_t.makeRotationY(s / WHEEL_R));
      this.put(this.parts[2 + k].mesh, a, s, _m);
    }
  }

  /** One part `at` metres along the cable from `a`, turned by `turn` about its own place. */
  private put(mesh: Mesh, a: Vector3, at: number, turn: Matrix4 | null): void {
    const x = this.along;
    this.frame.makeBasis(x, this.side, this.up).setPosition(a.x + x.x * at, a.y + x.y * at, a.z + x.z * at);
    if (turn) this.frame.multiply(turn);
    mesh.matrix.copy(this.frame);
    mesh.matrixWorld.copy(this.frame);
  }
}
