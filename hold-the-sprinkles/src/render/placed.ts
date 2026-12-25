// What the player puts on the donut, drawn from the simulation's own lists:
// tube inlets, suction posts, ant colonies and the flies' flag, the see-through ghost that shows
// where the next one would go, and the ant trails between each colony and the
// tile its ants are working. Everything here reads state; nothing decides.
//
// The trails are decoration driven by the real rate (the brief: crew are rates
// over tiles, what the player sees follows those rates and the count of visible
// things is capped). Ants on the trail come back at exactly the colony's rate,
// one sprinkle each; past a spacing limit they march faster instead of closer.
//
// A colony that moves itself (the colonyMove house rule) is at its new spot in
// the rules at once; here its box is carried over from where it was drawn, a
// little off the glaze, with a file of ants behind it, over a few seconds.
// What is kept for each box is kept by the colony's place in the rules' list,
// and follows it when a colony is picked up (the rules' `pickup` event names the
// place; job M7-16).

import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, GLSL3, Group, Matrix4, Mesh, RawShaderMaterial, Vector3, type IUniform } from 'three';
import { PLATE_DONUT } from '../content/plates.ts';
import { ZONES } from '../content/zones.ts';
import { wrapPi } from '../sim/dmath.ts';
import { colonyWorkCell } from '../sim/crew.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_TUBE, V_MAX, ringAt, surfDist, surfaceStand, tileAt, tileOfCell } from '../sim/geom.ts';
import type { PlaceKind } from '../sim/place.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { kindOn } from './bits.ts';
import { AntFiles, TRAIL_HALF, TRAIL_START, makeTrailMaterial } from './ants.ts';
import { CAST_COLONY, CAST_FLAG, CAST_INLET, CAST_POST, type Casts } from './castmap.ts';
import { FLAG_TOP, POST_MOUTH, candyCorners, colonyModel, domeGlass, dressCandy, flagModel, inletModel, postModel, streamModel, tubeGlass, whirlModel } from './crewmodel.ts';
import type { MeshBuilder } from './build.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { Making, remade, rewritten } from './making.ts';
import { makeGlassMaterial, makeSolidMaterial } from './solid.ts';

export { FLAG_TOP, POST_MOUTH };

/** Ant trail: height above the glaze, sample spacing, metres. */
const TRAIL_LIFT = 0.006;
const TRAIL_STEP = 0.4;
/** Ant walking speed at low rates, metres per second, and the closest spacing (the cap on visible ants). */
export const ANT_SPEED = 0.22;
export const ANT_MIN_GAP = 0.045;
/** At most this many trail metres are drawn in all (the cap on visible things). */
const TRAIL_BUDGET_M = 400;
/** At most this many colonies' trails are drawn (more than the catalog sells), and the corners that needs with the budget above. */
const TRAILS_DRAWN = 16;
const TRAIL_VERTS = 2 * (Math.ceil(TRAIL_BUDGET_M / TRAIL_STEP) + 2 * TRAILS_DRAWN);
/** A colony on the move: seconds a metre carried, and the fewest and most seconds a carry takes. */
const CARRY_PACE = 0.5;
export const CARRY_MIN = 2;
export const CARRY_MAX = 6;
/** How high the box rides while carried and how much it bobs with the steps (metres), steps a second. */
export const CARRY_LIFT = 0.035;
const CARRY_BOB = 0.006;
const CARRY_STEPS = 2.6;
/** The file of ants behind a carried box: at most this long (metres), this far apart, this many files drawn at once. */
const CARRY_TAIL = 1.4;
const CARRY_GAP = 0.05;
const CARRY_DRAWN = 8;
const CARRY_SEGS = 4;

/** Spacing and speed of ants on a trail whose colony carries `rate` sprinkles a second: speed / gap = rate. */
export function antMarch(rate: number): { gap: number; speed: number } {
  if (rate <= 0) return { gap: 1, speed: 0 };
  const gap = Math.max(ANT_MIN_GAP, ANT_SPEED / rate);
  return { gap, speed: Math.min(2.5, rate * gap) };
}

const GHOST_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec3 normal;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelMatrix;
out vec3 vN;
out vec3 vWorld;
out float vZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vN = mat3(modelMatrix) * normal;
  vZ = position.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const GHOST_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec3 vN;
in vec3 vWorld;
in float vZ;
uniform vec3 uGhostCol;
uniform float uGhostA;
out vec4 fragColor;
void main() {
  vec3 n = normalize(vN);
  vec3 V = normalize(uCamPos - vWorld);
  float rim = 1.0 - abs(dot(n, V));
  rim *= rim;
  // slow bands rising through it, so it reads as "not there yet" even when still
  float band = 0.5 + 0.5 * sin(vZ * 60.0 - uTime * 3.0);
  vec3 col = uGhostCol * (0.75 + 0.7 * rim + 0.15 * band);
  vec4 o = finalize(col);
  o.a = uGhostA * (0.35 + 0.45 * rim + 0.12 * band);
  fragColor = o;
}
`;

const _p = new Float64Array(3);
const _f = new Float64Array(9);
const _m = new Matrix4();

/**
 * The facing (standAt's) that turns the flag's pennant, which flies along the
 * model's x, square to the line from the player at (pu, pv), to their right as
 * they look at it; `last` while they stand at the pick.
 */
function facePennant(u: number, v: number, pu: number, pv: number, last: number): number {
  const du = wrapPi(pu - u) * ringAt(v);
  const dv = (pv - v) * R_TUBE;
  return du * du + dv * dv < 0.25 ? last : Math.atan2(dv, du) + Math.PI / 2;
}

/** World matrix for a model standing at (u, v) (or `lift` metres off the glaze), its x axis turned `facing` from +u toward +v. */
export function standAt(u: number, v: number, facing: number, out: Matrix4, lift = 0): Matrix4 {
  surfaceStand(u, v, lift, _p, _f);
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const xx = c * _f[0] + s * _f[3];
  const xy = c * _f[1] + s * _f[4];
  const xz = c * _f[2] + s * _f[5];
  const yx = -s * _f[0] + c * _f[3];
  const yy = -s * _f[1] + c * _f[4];
  const yz = -s * _f[2] + c * _f[5];
  return out.set(xx, yx, _f[6], _p[0], xy, yy, _f[7], _p[1], xz, yz, _f[8], _p[2], 0, 0, 0, 1);
}

/** How near the nearest inlet, post or box is shown in all its detail, metres along the glaze. */
const FULL_TO = 16;
const BOX_FULL_TO = 14;
/** How fast candy goes round: down a tube's spiral, and in a post's dome, radians a second. */
const RUN = 13;
const WHIRL = 5.5;

/** Copies of one plain model, all in one mesh: what stands about, each copy written once as it is put down. */
class Copies {
  readonly mesh: Mesh;
  private room = 0;
  private n = 0;
  private corners = 0;
  private links = 0;
  /** Which of the candy painted on it each corner belongs to (candyCorners), once the model is made. */
  private painted: Int8Array | null = null;
  private safe = false;
  /** Where each stands (u, v) and whether it is shown (drawn another way: 0). */
  private at = new Float64Array(0);
  private shown = new Uint8Array(0);

  private model: BufferGeometry;
  private readonly making: Making;

  constructor(model: BufferGeometry, material: RawShaderMaterial, making: Making) {
    this.model = model;
    this.making = making;
    this.mesh = new Mesh(new BufferGeometry(), material);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  begin(): void {
    this.n = 0;
  }

  /** The next one stands at (u, v); `show`: as a copy of the plain model. `topping`: whose candy is painted on it there. */
  stand(u: number, v: number, show: boolean, topping?: (u: number, v: number) => number): void {
    const i = this.n++;
    if (this.model.index === null) {
      this.making.need(this.model);
      if (this.model.index === null) return;
    }
    if (i >= this.room) this.grow(i + 1);
    if (this.at[i * 2] !== u || this.at[i * 2 + 1] !== v) {
      this.put(i, u, v);
      if (topping) this.paint(i, topping(u, v));
    }
    if (this.shown[i] !== (show ? 1 : 0)) this.show(i, show);
  }

  end(): void {
    const had = Math.min(this.n, this.room);
    this.mesh.visible = had > 0;
    if (had > 0) this.mesh.geometry.setDrawRange(0, had * this.links);
  }

  /** Room for `n`: everything is written again. */
  private grow(n: number): void {
    this.room = Math.max(4, this.room);
    while (this.room < n) this.room *= 2;
    const m = this.model;
    const index = m.index!;
    this.corners = m.getAttribute('position').count;
    this.links = index.count;
    const g = new BufferGeometry();
    for (const name in m.attributes) {
      const from = m.attributes[name] as BufferAttribute;
      const all = new Float32Array(from.array.length * this.room);
      for (let i = 0; i < this.room; i++) all.set(from.array, i * from.array.length);
      g.setAttribute(name, new BufferAttribute(all, from.itemSize).setUsage(DynamicDrawUsage));
    }
    g.setIndex(new BufferAttribute(new Uint32Array(this.links * this.room), 1).setUsage(DynamicDrawUsage));
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.at = new Float64Array(this.room * 2).fill(NaN);
    this.shown = new Uint8Array(this.room);
  }

  /** Copy `i` moves to (u, v): its corners, the way they face and their grain are turned to stand there. */
  private put(i: number, u: number, v: number): void {
    this.at[i * 2] = u;
    this.at[i * 2 + 1] = v;
    const e = standAt(u, v, 0, _m).elements;
    for (const name of ['position', 'normal', 'tan']) {
      const from = this.model.attributes[name] as BufferAttribute | undefined;
      if (!from) continue;
      const to = this.mesh.geometry.attributes[name] as BufferAttribute;
      const size = from.itemSize;
      const [a, b] = [from.array, to.array];
      const start = i * this.corners * size;
      const w = name === 'position' ? 1 : 0;
      for (let k = 0; k < a.length; k += size) {
        const [x, y, z] = [a[k], a[k + 1], a[k + 2]];
        for (let c = 0; c < 3; c++) b[start + k + c] = e[c] * x + e[4 + c] * y + e[8 + c] * z + e[12 + c] * w;
      }
      rewritten(to, start, this.corners * size);
    }
  }

  /** The candy painted on copy `i` in the colours of a topping. */
  private paint(i: number, topping: number): void {
    const col = this.mesh.geometry.attributes.color as BufferAttribute;
    this.painted ??= candyCorners(this.model);
    dressCandy(col, i * this.corners, this.painted, topping, this.safe);
    rewritten(col, i * this.corners * 4, this.corners * 4);
  }

  /** Every copy is written again as it next stands: another plate's candy is in it. */
  again(): void {
    this.at.fill(NaN);
  }

  /** They are copies of this model from here on. */
  of(model: BufferGeometry): void {
    if (model === this.model) return;
    this.model = model;
    this.room = 0;
    this.mesh.visible = false;
  }

  /** The colour-blind colours, or the others: every copy is written again as it stands. */
  colours(safe: boolean): void {
    if (safe === this.safe) return;
    this.safe = safe;
    this.at.fill(NaN);
  }

  private show(i: number, on: boolean): void {
    this.shown[i] = on ? 1 : 0;
    const to = this.mesh.geometry.index!;
    const from = this.model.index!.array;
    const start = i * this.links;
    for (let k = 0; k < this.links; k++) to.array[start + k] = on ? from[k] + i * this.corners : 0;
    rewritten(to, start, this.links);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.model.dispose();
  }
}

/** The one of its kind nearest the player: the thing itself, the candy that goes round in it, and the glass. */
class Showpiece {
  readonly meshes: readonly Mesh[];
  /** How far the candy has gone round, and how fast it goes now. */
  private turn = 0;
  private pace = 0;
  /** The topping its candy is made of now (-1: as it was made), and whether in its colour-blind colours. */
  private topping = -1;
  private safe = false;

  private readonly geos: readonly BufferGeometry[];
  private readonly candy: (topping: number, safe: boolean) => MeshBuilder;
  private readonly making: Making;

  constructor(body: () => MeshBuilder, candy: (topping: number, safe: boolean) => MeshBuilder, glass: () => MeshBuilder, solid: RawShaderMaterial, clear: RawShaderMaterial, making: Making) {
    const geos = (this.geos = [making.geo(body), making.geo(() => candy(0, false)), making.geo(glass)]);
    this.candy = candy;
    this.making = making;
    this.meshes = geos.map((g, i) => {
      const m = new Mesh(g, i === 2 ? clear : solid);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.visible = false;
      if (i === 2) m.renderOrder = 1;
      return m;
    });
  }

  /** Another game: nothing goes round in it. */
  rest(): void {
    this.turn = 0;
    this.pace = 0;
  }

  /** The candy in it is this topping's from now on (made once, when it changes: the next inlet is in another zone). */
  dress(topping: number, safe: boolean): void {
    const geo = this.geos[1];
    if ((topping === this.topping && safe === this.safe) || geo.index === null) return;
    // (as it was made: jimmies)
    if (this.topping >= 0 || topping > 0 || safe) remade(geo, this.candy(topping, safe));
    this.topping = topping;
    this.safe = safe;
  }

  update(at: { u: number; v: number } | null, dt: number, pace: number): void {
    const body = this.meshes[0];
    const candy = this.meshes[1];
    const glass = this.meshes[2];
    body.visible = candy.visible = glass.visible = at !== null;
    if (at === null) return;
    for (let i = 0; i < 3; i++) this.making.need(this.geos[i]);
    this.pace += (pace - this.pace) * Math.min(1, dt * 5);
    this.turn = (this.turn + this.pace * dt) % (Math.PI * 2);
    standAt(at.u, at.v, 0, body.matrix);
    body.matrixWorld.copy(body.matrix);
    glass.matrix.copy(body.matrix);
    glass.matrixWorld.copy(body.matrix);
    standAt(at.u, at.v, this.turn, candy.matrix);
    candy.matrixWorld.copy(candy.matrix);
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
  }
}

interface TrailKey {
  u: number;
  v: number;
  /** The cell the ants are working, or -1, and the zone it is in: what they carry. */
  cell: number;
  zone: number;
  gap: number;
  speed: number;
  /**
   * Its place in the buffers: its first corner (-1: not drawn) and its first index (either can stay while the other
   * moves), the pieces it is cut into, and how far along it goes, metres.
   */
  from: number;
  at: number;
  segs: number;
  use: number;
}

export class Placed {
  readonly group = new Group();
  /** For tests: trails drawn and ant-trail metres in the last rebuild. */
  trails = 0;
  trailMetres = 0;

  /** Everything that stands far enough off to be plain: a mesh a kind. */
  private readonly inlets: Copies;
  private readonly posts: Copies;
  private readonly boxes: Copies;
  /** The nearest inlet and the nearest post in all their detail, with what goes round in them and the glass over it. */
  private readonly inlet: Showpiece;
  private readonly post: Showpiece;
  /** The boxes drawn one by one: the nearest, and those being carried. */
  private readonly colonies: Mesh[] = [];
  private colonyGeo: BufferGeometry;
  private plainBox: BufferGeometry;
  private readonly flagGeo: BufferGeometry;
  private readonly ants: AntFiles;
  private readonly flag: Mesh;
  private readonly ghostFlag: Mesh;
  private readonly solid: RawShaderMaterial;
  private readonly ghostMat: RawShaderMaterial;
  private readonly ghostInlet: Mesh;
  private readonly ghostPost: Mesh;
  private readonly ghostColony: Mesh;
  private readonly trailMat: RawShaderMaterial;
  private readonly trailMesh: Mesh;
  /** The trails' buffers, made once and written again at each rebuild (the ants' cell moves on many times a second). */
  private readonly trailPos = new Float32Array(TRAIL_VERTS * 3);
  private readonly trailAt = new Float32Array(TRAIL_VERTS * 4);
  private readonly trailIdx = new Uint16Array(TRAIL_VERTS * 3);
  /** What the drawn trails were built from, the first nKeys of them. */
  private readonly keys: TrailKey[] = [];
  private nKeys = 0;
  /** The spacing and the speed of the ants now (antMarch), and the rate they were worked out for. */
  private gap = 1;
  private speed = 0;
  private marchRate = -1;
  private rebuildIn = 0;
  /** Where each colony's box was drawn last (u, v), by its place in the rules' list (closed up with it: colonyGone), and the game they belong to. */
  private readonly drawnU: number[] = [];
  private readonly drawnV: number[] = [];
  private seenSim: Sim | null = null;
  /**
   * Per colony, by its place in the rules' list, a carry under way: from where, seconds into it (-1 when the box
   * stands still), and how long it takes. Made as a colony first moves itself, so a place may have none yet.
   */
  private readonly carries: ({ fromU: number; fromV: number; t: number; dur: number } | undefined)[] = [];
  /** The files of ants behind carried boxes: one mesh, its buffers made once. */
  private readonly carryMesh: Mesh;
  private readonly carryPos: Float32Array;
  private readonly carryTrail: Float32Array;
  /** The zone each of them carries from. */
  private readonly carryOf = new Uint8Array(CARRY_DRAWN);
  /** For tests: boxes being carried, and how high the first of them rides (metres). */
  carried = 0;
  carryLift = 0;
  /** Where the player stood at the last update (u, v), and the way the flag faces (it turns its pennant to them). */
  private eyeU = 0;
  private eyeV = 0;
  private flagFacing = 0;

  /** Reduced motion: what whirls in a post goes round slowly. */
  calm = false;
  /** The candy in the tubes and the domes has its colour-blind colours. */
  safe = false;
  /** The topping of the zone a place lies in, in the game being drawn. */
  private world: Sim['world'] | null = null;
  private readonly whose = (u: number, v: number): number => (this.world === null ? 0 : kindOn(this.plate, ZONES[this.world.tileZone[tileAt(u, v)] - 1].topping));
  /** The plate on screen: the machines' candy is its pieces, and so are the crumbs by the ants' boxes. */
  private plate: number = PLATE_DONUT;
  /** The ants' box in full and plain on each plate that has been there: a bagel's has seeds among the crumbs. */
  private readonly boxesOn = new Map<number, readonly [BufferGeometry, BufferGeometry]>();
  /** The inlets busbots are unloading into (crewview.ts), by their places in the rules' list. */
  readonly fed = new Uint8Array(32);

  private readonly making: Making;

  constructor(shared: Record<string, IUniform>, hdr: boolean, making: Making = new Making(true)) {
    this.making = making;
    this.solid = makeSolidMaterial(shared, hdr);
    const glass = makeGlassMaterial(shared, hdr);
    const plain = [making.geo(() => inletModel(false)), making.geo(() => postModel(false)), making.geo(() => colonyModel(false))];
    this.plainBox = plain[2];
    this.inlets = new Copies(plain[0], this.solid, making);
    this.posts = new Copies(plain[1], this.solid, making);
    this.boxes = new Copies(plain[2], this.solid, making);
    this.inlet = new Showpiece(inletModel, streamModel, tubeGlass, this.solid, glass, making);
    this.post = new Showpiece(postModel, whirlModel, domeGlass, this.solid, glass, making);
    this.colonyGeo = making.geo(colonyModel);
    this.boxesOn.set(this.plate, [this.colonyGeo, this.plainBox]);
    this.flagGeo = making.geo(flagModel);
    this.ants = new AntFiles(shared, making, hdr);
    const defines = hdr ? { HDR_TARGET: 1 } : {};
    this.ghostMat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: GHOST_VERT,
      fragmentShader: GHOST_FRAG,
      uniforms: { ...shared, uGhostCol: { value: new Vector3(0.6, 1, 0.85) }, uGhostA: { value: 0.6 } },
      defines,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    this.ghostInlet = this.fixed(new Mesh(plain[0], this.ghostMat));
    this.ghostPost = this.fixed(new Mesh(plain[1], this.ghostMat));
    this.ghostColony = this.fixed(new Mesh(plain[2], this.ghostMat));
    this.ghostFlag = this.fixed(new Mesh(this.flagGeo, this.ghostMat));
    this.flag = this.fixed(new Mesh(this.flagGeo, this.solid));
    this.flag.visible = false;
    for (const g of [this.ghostInlet, this.ghostPost, this.ghostColony, this.ghostFlag]) {
      g.visible = false;
      g.renderOrder = 6;
    }
    this.trailMat = makeTrailMaterial(shared, this.ants.uMore, hdr);
    const tg = new BufferGeometry();
    tg.setAttribute('position', new BufferAttribute(this.trailPos, 3).setUsage(DynamicDrawUsage));
    tg.setAttribute('aTrail', new BufferAttribute(this.trailAt, 4).setUsage(DynamicDrawUsage));
    tg.setIndex(new BufferAttribute(this.trailIdx, 1).setUsage(DynamicDrawUsage));
    this.trailMesh = this.fixed(new Mesh(tg, this.trailMat));
    this.trailMesh.renderOrder = 5;
    this.trailMesh.visible = false;
    const verts = CARRY_DRAWN * (CARRY_SEGS + 1) * 2;
    this.carryPos = new Float32Array(verts * 3);
    this.carryTrail = new Float32Array(verts * 4);
    const carryIdx = new Uint16Array(CARRY_DRAWN * CARRY_SEGS * 6);
    for (let c = 0, o = 0; c < CARRY_DRAWN; c++) {
      for (let k = 0; k < CARRY_SEGS; k++) {
        const a = (c * (CARRY_SEGS + 1) + k) * 2;
        carryIdx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], o);
        o += 6;
      }
    }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(this.carryPos, 3).setUsage(DynamicDrawUsage));
    cg.setAttribute('aTrail', new BufferAttribute(this.carryTrail, 4).setUsage(DynamicDrawUsage));
    cg.setIndex(new BufferAttribute(carryIdx, 1));
    this.carryMesh = this.fixed(new Mesh(cg, this.trailMat));
    this.carryMesh.renderOrder = 5;
    this.carryMesh.visible = false;
    this.group.add(this.ghostInlet, this.ghostPost, this.ghostColony, this.ghostFlag, this.flag, this.trailMesh, this.carryMesh, this.inlets.mesh, this.posts.mesh, this.boxes.mesh, ...this.inlet.meshes, ...this.post.meshes, ...this.ants.meshes);
    this.group.matrixAutoUpdate = false;
  }

  private fixed(m: Mesh): Mesh {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    return m;
  }

  /** Another plate is on screen (content/plates.ts): what goes down the tubes and round in the posts, and what the ants carry, is of it. */
  serve(plate: number): void {
    this.plate = plate;
    let box = this.boxesOn.get(plate);
    if (box === undefined) this.boxesOn.set(plate, (box = [this.making.geo(() => colonyModel(true, plate)), this.making.geo(() => colonyModel(false, plate))]));
    [this.colonyGeo, this.plainBox] = box;
    this.inlets.again();
    this.posts.again();
    this.boxes.of(this.plainBox);
    this.ants.serve(plate);
  }

  /** Follow the simulation's lists. Cheap when nothing moved. */
  update(sim: Sim, dt: number): void {
    const s = sim.s;
    this.world = sim.world;
    this.eyeU = s.p.u;
    this.eyeV = s.p.v;
    this.inlets.colours(this.safe);
    this.posts.colours(this.safe);
    this.inlets.begin();
    this.posts.begin();
    this.boxes.begin();
    // the nearest of each kind close by is the one shown in full
    let inlet = -1;
    if (sim !== this.seenSim) {
      this.inlet.rest();
      this.post.rest();
    }
    let inletD = FULL_TO;
    let post = -1;
    let postD = FULL_TO;
    for (let i = 1; i < s.inlets.length; i++) {
      const it = s.inlets[i];
      const d = surfDist(this.eyeU, this.eyeV, it.u, it.v);
      if (it.kind === 1 && d < inletD) {
        inlet = i;
        inletD = d;
      } else if (it.kind === 2 && d < postD) {
        post = i;
        postD = d;
      }
    }
    for (let i = 1; i < s.inlets.length; i++) {
      const it = s.inlets[i];
      if (it.kind === 1) this.inlets.stand(it.u, it.v, i !== inlet, this.whose);
      else if (it.kind === 2) this.posts.stand(it.u, it.v, i !== post, this.whose);
    }
    this.inlets.end();
    this.posts.end();
    // candy runs down a tube while something is put in at its top, and whirls in a post while that has something to take
    const down = inlet >= 0 && (s.pourInlet === inlet || s.unloadInlet === inlet || this.fed[inlet] === 1);
    this.inlet.update(inlet < 0 ? null : s.inlets[inlet], dt, down ? RUN : 0);
    // the candy in them is that of the zone they stand in, which is what they are given
    if (inlet >= 0) this.inlet.dress(this.whose(s.inlets[inlet].u, s.inlets[inlet].v), this.safe);
    if (post >= 0) this.post.dress(this.whose(s.inlets[post].u, s.inlets[post].v), this.safe);
    this.post.update(post < 0 ? null : s.inlets[post], dt, post >= 0 && (sim.inletTarget[post] ?? -1) >= 0 ? (this.calm ? WHIRL / 5 : WHIRL) : 0);
    // the flies' flag turns on its pick to show the player the face of its pennant (edge-on it would vanish)
    this.flag.visible = s.flag !== null;
    if (s.flag !== null) {
      this.making.need(this.flagGeo);
      this.flagFacing = facePennant(s.flag.u, s.flag.v, s.p.u, s.p.v, this.flagFacing);
      standAt(s.flag.u, s.flag.v, this.flagFacing, this.flag.matrix);
      this.flag.matrixWorld.copy(this.flag.matrix);
    }
    // another game: every box stands where it is (a colony picked up closes up the places after it: colonyGone)
    if (sim !== this.seenSim) {
      this.carries.length = 0;
      this.keys.length = 0;
      this.nKeys = 0;
      this.drawnU.length = 0;
      this.drawnV.length = 0;
    }
    this.seenSim = sim;
    this.carried = 0;
    let files = 0;
    let near = -1;
    let nearD = BOX_FULL_TO;
    for (let i = 0; i < s.colonies.length; i++) {
      const d = surfDist(this.eyeU, this.eyeV, s.colonies[i].u, s.colonies[i].v);
      if (d < nearD) {
        near = i;
        nearD = d;
      }
    }
    let alone = 0;
    for (let i = 0; i < s.colonies.length; i++) {
      const c = s.colonies[i];
      let u = c.u;
      let v = c.v;
      let lift = 0;
      let facing = 0;
      const k = this.carries[i];
      if (k && k.t >= 0) {
        k.t += dt;
        const f = k.t / k.dur;
        if (f >= 1) {
          // set down: its trail again from the next rebuild, which is now
          k.t = -1;
          this.rebuildIn = 0;
        } else {
          const e = f * f * (3 - 2 * f);
          const du = wrapPi(c.u - k.fromU);
          const dv = c.v - k.fromV;
          u = k.fromU + du * e;
          v = k.fromV + dv * e;
          // up off the glaze at the start, down at the end, bobbing with the steps and swaying a little between
          const up = smooth01(f / 0.12) * (1 - smooth01((f - 0.88) / 0.12));
          lift = up * (CARRY_LIFT + CARRY_BOB * Math.abs(Math.sin(Math.PI * CARRY_STEPS * k.t)));
          facing = up * 0.08 * Math.sin(2 * Math.PI * 0.7 * k.t);
          if (this.carried === 0) this.carryLift = lift;
          this.carried++;
          if (files < CARRY_DRAWN) this.carryFile(files++, k, du, dv, e, f, sim.world.tileZone[tileAt(k.fromU, k.fromV)]);
        }
      }
      // one that is carried moves in every frame, so it goes by itself; the nearest in all its detail
      const byItself = i === near || lift > 0;
      this.boxes.stand(c.u, c.v, !byItself);
      if (byItself) {
        const m = this.box(alone++);
        m.geometry = i === near ? this.colonyGeo : this.plainBox;
        this.making.need(m.geometry);
        standAt(u, v, facing, m.matrix, lift);
        m.matrixWorld.copy(m.matrix);
      }
      this.drawnU[i] = u;
      this.drawnV[i] = v;
    }
    for (let i = alone; i < this.colonies.length; i++) this.colonies[i].visible = false;
    this.boxes.end();
    this.carryMesh.visible = files > 0;
    if (files > 0) {
      const g = this.carryMesh.geometry;
      g.setDrawRange(0, files * CARRY_SEGS * 6);
      g.getAttribute('position').needsUpdate = true;
      g.getAttribute('aTrail').needsUpdate = true;
    }
    this.rebuildIn -= dt;
    if (this.trailsChanged(sim) || this.rebuildIn <= 0) this.buildTrails(sim, this.rebuildIn <= 0);
    this.walk(files);
  }

  /** The ants near the eye, on their trails and behind the boxes being carried (`files` of those). */
  private walk(files: number): void {
    const ants = this.ants;
    ants.begin();
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.nKeys; i++) {
        const k = this.keys[i];
        if (k.from < 0) continue;
        if (pass === 0) ants.tally(this.trailPos, this.trailAt, k.from, k.segs);
        else ants.walk(this.trailPos, this.trailAt, k.from, k.segs, k.zone);
      }
      for (let i = 0; i < files; i++) {
        if (pass === 0) ants.tally(this.carryPos, this.carryTrail, i * (CARRY_SEGS + 1) * 2, CARRY_SEGS);
        else ants.walk(this.carryPos, this.carryTrail, i * (CARRY_SEGS + 1) * 2, CARRY_SEGS, this.carryOf[i]);
      }
      if (pass === 0) ants.settle();
    }
    ants.end(this.making);
  }

  /** For tests: how many ants are drawn now, the finest, the plainer ones and those far off. */
  get antsDrawn(): readonly [number, number, number] {
    return this.ants.drawn;
  }

  /** The `i`th of the boxes drawn one by one. */
  private box(i: number): Mesh {
    if (i >= this.colonies.length) {
      const m = this.fixed(new Mesh(this.colonyGeo, this.solid));
      this.colonies.push(m);
      this.group.add(m);
    }
    this.colonies[i].visible = true;
    return this.colonies[i];
  }

  /** An event of the rules (renderer.onEvent): a colony moved itself, or a colony was picked up. */
  event(sim: Sim, ev: SimEvent): void {
    if (ev.t === 'colonyMoved') this.colonyMoved(sim, ev.index);
    else if (ev.t === 'pickup' && ev.kind === 'colony') this.colonyGone(sim, ev.index);
  }

  /**
   * Colony `i` was picked up: the rules took it out of their list, and each one after it moved down a place.
   * Where each box was drawn and a carry under way move down with them, so a box being carried goes on to
   * where the rules put it, and the place at the end is free for one put down later.
   */
  private colonyGone(sim: Sim, i: number): void {
    // another game's boxes: its first update starts them again
    if (sim !== this.seenSim) return;
    if (i < this.carries.length) this.carries.splice(i, 1);
    if (i < this.drawnU.length) {
      this.drawnU.splice(i, 1);
      this.drawnV.splice(i, 1);
    }
  }

  /**
   * A colony moved itself (the colonyMove house rule): its box is carried over from where it was drawn
   * to where the rules put it. A box not drawn yet simply stands at its new place.
   */
  private colonyMoved(sim: Sim, i: number): void {
    const c = sim.s.colonies[i];
    if (sim !== this.seenSim || !c || i >= this.drawnU.length) return;
    const d = surfDist(this.drawnU[i], this.drawnV[i], c.u, c.v);
    if (d < 0.05) return;
    const k = this.carries[i] ?? (this.carries[i] = { fromU: 0, fromV: 0, t: -1, dur: 0 });
    k.fromU = this.drawnU[i];
    k.fromV = this.drawnV[i];
    k.t = 0;
    k.dur = Math.min(CARRY_MAX, Math.max(CARRY_MIN, d * CARRY_PACE));
    saw('boxMoved');
  }

  /**
   * File `n` of ants behind a carried box: a ribbon one lane wide along the way it came, as long as the
   * way so far (at most CARRY_TAIL), the ants filing back into the box as it sets down. They walk with
   * the box (still on the ribbon), each with a piece of the zone they come from: they take their work with them.
   */
  private carryFile(n: number, k: { fromU: number; fromV: number; dur: number }, du: number, dv: number, e: number, f: number, zone: number): void {
    const ring = ringAt(k.fromV + dv * e);
    const total = Math.hypot(du * ring, dv * R_TUBE) || 1;
    const len = Math.min(CARRY_TAIL, total * e) * (1 - smooth01((f - 0.82) / 0.18));
    const pos = this.carryPos;
    const tr = this.carryTrail;
    this.carryOf[n] = zone;
    for (let j = 0; j <= CARRY_SEGS; j++) {
      const d = TRAIL_START + (len * j) / CARRY_SEGS;
      const back = Math.max(0, e - d / total);
      const u = k.fromU + du * back;
      const v = k.fromV + dv * back;
      surfaceStand(u, v, TRAIL_LIFT, _p, _f);
      const ax = du * ringAt(v);
      const ay = dv * R_TUBE;
      const al = Math.sqrt(ax * ax + ay * ay) || 1;
      const tx = (ax / al) * _f[0] + (ay / al) * _f[3];
      const ty = (ax / al) * _f[1] + (ay / al) * _f[4];
      const tz = (ax / al) * _f[2] + (ay / al) * _f[5];
      const cx = _f[7] * tz - _f[8] * ty;
      const cy = _f[8] * tx - _f[6] * tz;
      const cz = _f[6] * ty - _f[7] * tx;
      for (let side = 0; side < 2; side++) {
        const vi = (n * (CARRY_SEGS + 1) + j) * 2 + side;
        const o = (side - 0.5) * TRAIL_HALF;
        pos[vi * 3] = _p[0] + cx * o;
        pos[vi * 3 + 1] = _p[1] + cy * o;
        pos[vi * 3 + 2] = _p[2] + cz * o;
        // one lane, the one that comes home with a piece (across 0..1), standing still on the ribbon
        tr[vi * 4] = d;
        tr[vi * 4 + 1] = side;
        tr[vi * 4 + 2] = CARRY_GAP;
        tr[vi * 4 + 3] = 0;
      }
    }
  }

  /** The ants' spacing and speed for this rate, worked out only when it changes. */
  private marchAt(rate: number): void {
    if (rate === this.marchRate) return;
    this.marchRate = rate;
    const march = antMarch(rate);
    this.gap = march.gap;
    this.speed = march.speed;
  }

  /** Has anything the drawn trails were built from changed? */
  private trailsChanged(sim: Sim): boolean {
    const cols = sim.s.colonies;
    this.marchAt(sim.d.antRate);
    if (cols.length !== this.nKeys) return true;
    for (let i = 0; i < cols.length; i++) {
      const key = this.keys[i];
      if (key.u !== cols[i].u || key.v !== cols[i].v || key.cell !== colonyWorkCell(sim, i) || key.gap !== this.gap || key.speed !== this.speed) return true;
    }
    return false;
  }

  /**
   * One ribbon per working colony, from the box to the cell its ants are working, written into the buffers made once.
   * With `all`, every one is written again; otherwise those whose ends and place in the buffers are the same stay as they are.
   */
  private buildTrails(sim: Sim, all: boolean): void {
    this.rebuildIn = 2;
    const cols = sim.s.colonies;
    this.marchAt(sim.d.antRate);
    const gap = this.gap;
    const speed = this.speed;
    const pos = this.trailPos;
    const trail = this.trailAt;
    const idx = this.trailIdx;
    let nv = 0;
    let ni = 0;
    let budget = TRAIL_BUDGET_M;
    let drawn = 0;
    let metres = 0;
    this.nKeys = cols.length;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const cell = colonyWorkCell(sim, i);
      const key = this.keys[i] ?? (this.keys[i] = { u: 0, v: 0, cell: -1, zone: 0, gap: 0, speed: 0, from: -1, at: 0, segs: 0, use: 0 });
      const same = !all && key.from >= 0 && key.u === c.u && key.v === c.v && key.cell === cell && key.gap === gap && key.speed === speed;
      const was = key.from;
      key.from = -1;
      key.u = c.u;
      key.v = c.v;
      key.cell = cell;
      key.zone = cell < 0 ? 0 : sim.world.tileZone[tileOfCell(cell)];
      key.gap = gap;
      key.speed = speed;
      const carry = this.carries[i];
      // a box on the move has its ants with it: its trail starts again where it is set down
      if (cell < 0 || speed <= 0 || budget <= 0 || drawn >= TRAILS_DRAWN || (carry !== undefined && carry.t >= 0)) continue;
      // the middle of the cell the ants are taking sprinkles from
      const tu = ((cell & GU_MASK) + 0.5) * DU;
      const tv = -V_MAX + ((cell >>> GU_SHIFT) + 0.5) * DV;
      const dU = wrapPi(tu - c.u);
      const dV = tv - c.v;
      const ring = ringAt(c.v + dV * 0.5);
      const len = Math.sqrt((dU * ring) ** 2 + (dV * R_TUBE) ** 2);
      if (len <= TRAIL_START + 0.05) continue;
      const use = Math.min(len, TRAIL_START + budget);
      budget -= use - TRAIL_START;
      const segs = Math.max(1, Math.ceil((use - TRAIL_START) / TRAIL_STEP));
      drawn++;
      metres += use - TRAIL_START;
      const kept = same && was === nv && key.at === ni && key.segs === segs && key.use === use;
      key.from = nv;
      key.at = ni;
      key.segs = segs;
      key.use = use;
      if (kept) {
        nv += (segs + 1) * 2;
        ni += segs * 6;
        continue;
      }
      for (let k = 0; k <= segs; k++) {
        const d = TRAIL_START + ((use - TRAIL_START) * k) / segs;
        const f = d / len;
        const u = c.u + dU * f;
        const v = c.v + dV * f;
        surfaceStand(u, v, TRAIL_LIFT, _p, _f);
        // across = N x along, along = direction of (dU * ring, dV * R_TUBE) in the tangent plane
        const ax = dU * ringAt(v);
        const ay = dV * R_TUBE;
        const al = Math.sqrt(ax * ax + ay * ay) || 1;
        const tx = (ax / al) * _f[0] + (ay / al) * _f[3];
        const ty = (ax / al) * _f[1] + (ay / al) * _f[4];
        const tz = (ax / al) * _f[2] + (ay / al) * _f[5];
        const cx = _f[7] * tz - _f[8] * ty;
        const cy = _f[8] * tx - _f[6] * tz;
        const cz = _f[6] * ty - _f[7] * tx;
        if (k < segs) {
          idx[ni] = nv;
          idx[ni + 1] = nv + 1;
          idx[ni + 2] = nv + 2;
          idx[ni + 3] = nv + 1;
          idx[ni + 4] = nv + 3;
          idx[ni + 5] = nv + 2;
          ni += 6;
        }
        for (let side = -1; side <= 1; side += 2) {
          pos[nv * 3] = _p[0] + cx * TRAIL_HALF * side;
          pos[nv * 3 + 1] = _p[1] + cy * TRAIL_HALF * side;
          pos[nv * 3 + 2] = _p[2] + cz * TRAIL_HALF * side;
          trail[nv * 4] = d;
          trail[nv * 4 + 1] = side;
          trail[nv * 4 + 2] = gap;
          trail[nv * 4 + 3] = speed;
          nv++;
        }
      }
    }
    const g = this.trailMesh.geometry;
    if (ni > 0) {
      g.setDrawRange(0, ni);
      this.send(g.getAttribute('position') as BufferAttribute, nv * 3);
      this.send(g.getAttribute('aTrail') as BufferAttribute, nv * 4);
      this.send(g.getIndex()!, ni);
    }
    this.trailMesh.visible = ni > 0;
    this.trails = drawn;
    this.trailMetres = metres;
  }

  /** The first `n` numbers of a buffer have changed: only those go to the graphics card. */
  private send(a: BufferAttribute, n: number): void {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n);
    a.needsUpdate = true;
  }

  /** The see-through model of what is being placed, tinted when the spot is refused. */
  setGhost(kind: PlaceKind | null, u: number, v: number, ok: boolean): void {
    if (kind && !this.ghostInlet.visible && !this.ghostPost.visible && !this.ghostColony.visible && !this.ghostFlag.visible) saw('carried');
    this.ghostInlet.visible = kind === 'inlet';
    this.ghostPost.visible = kind === 'post';
    this.ghostColony.visible = kind === 'colony';
    this.ghostFlag.visible = kind === 'flag';
    if (!kind) return;
    const m = kind === 'inlet' ? this.ghostInlet : kind === 'post' ? this.ghostPost : kind === 'flag' ? this.ghostFlag : this.ghostColony;
    this.making.need(m.geometry);
    standAt(u, v, kind === 'flag' ? facePennant(u, v, this.eyeU, this.eyeV, 0) : 0, _m);
    m.matrix.copy(_m);
    m.matrixWorld.copy(_m);
    const col = this.ghostMat.uniforms.uGhostCol.value as Vector3;
    if (ok) col.set(0.55, 1.0, 0.82);
    else col.set(1.0, 0.32, 0.38);
    this.ghostMat.uniforms.uGhostA.value = ok ? 0.62 : 0.5;
  }

  /** What the player has placed, for its shadows on the glaze (castmap.ts); a box being carried casts one where it is drawn. */
  casts(sim: Sim, to: Casts): void {
    const s = sim.s;
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind === 1) to.shape(inl.u, inl.v, 0, CAST_INLET);
      else if (inl.kind === 2) to.shape(inl.u, inl.v, 0, CAST_POST);
    }
    for (let i = 0; i < s.colonies.length; i++) {
      if (i < this.drawnU.length) to.shape(this.drawnU[i], this.drawnV[i], 0, CAST_COLONY);
      else to.shape(s.colonies[i].u, s.colonies[i].v, 0, CAST_COLONY);
    }
    if (s.flag !== null) to.shape(s.flag.u, s.flag.v, this.flagFacing, CAST_FLAG);
  }

  dispose(): void {
    for (const it of [this.inlets, this.posts, this.boxes, this.inlet, this.post, this.ants]) it.dispose();
    for (const box of this.boxesOn.values()) for (const g of box) g.dispose();
    this.flagGeo.dispose();
    this.trailMesh.geometry.dispose();
    this.carryMesh.geometry.dispose();
  }
}

/** 0 below 0, 1 above 1, smooth between. */
function smooth01(x: number): number {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}
