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
import { wrapPi } from '../sim/dmath.ts';
import { colonyWorkCell } from '../sim/crew.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_TUBE, V_MAX, ringAt, surfDist, surfaceStand } from '../sim/geom.ts';
import type { PlaceKind } from '../sim/place.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, linearRgb } from './build.ts';
import { HEADER, LIGHTING, TORUS } from './glsl.ts';
import { makeSolidMaterial } from './solid.ts';

const TEAL = '#1F7A78';
const AQUA = '#7ED8CF';
const CHROME = '#C9CED6';
const KRAFT = '#C9A27A';
const KRAFT_DARK = '#A97F57';
const CHOC = '#3B2218';
const CHERRY = '#D7263D';
const BUTTER = '#FFD25A';
const PICK = '#E8C89A';
const SUGAR = '#FAFAF7';
/** The flag's pennant flies this high, metres (the swarm hovers about it when it has nothing to do). */
export const FLAG_TOP = 1.75;

/** Ant trail: half width (two lanes side by side), height above the glaze, sample spacing, metres. */
const TRAIL_HALF = 0.036;
const TRAIL_LIFT = 0.006;
const TRAIL_STEP = 0.4;
/** Where a trail leaves the box: this far from the colony's centre. */
const TRAIL_START = 0.26;
/** Ant walking speed at low rates, metres per second, and the closest spacing (the cap on visible ants). */
export const ANT_SPEED = 0.22;
export const ANT_MIN_GAP = 0.045;
/** At most this many trail metres are drawn in all (the cap on visible things). */
const TRAIL_BUDGET_M = 400;
/** At most this many colonies' trails are drawn (more than the catalog sells), and the corners that needs with the budget above. */
const TRAILS_DRAWN = 16;
const TRAIL_VERTS = 2 * (Math.ceil(TRAIL_BUDGET_M / TRAIL_STEP) + 2 * TRAILS_DRAWN);
/** Soft shadows on the glaze for at most this many placed things, nearest first. */
export const PLACED_BLOBS = 6;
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

/** A tube inlet: a teal pipe out of the glaze with an aqua funnel; the pour aims at 0.8 m, just inside. */
function inletModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(CHROME, 0.9).lathe(
    [
      [0.17, -0.05],
      [0.17, 0.03],
      [0.11, 0.06],
    ],
    16,
    false,
  );
  b.color(TEAL, 0.55).cyl(0, 0, -0.05, 0.62, 0.085, 16);
  b.color(CHROME, 0.9).cyl(0, 0, 0.5, 0.55, 0.095, 16);
  b.color(AQUA, 0.6).lathe(
    [
      [0.085, 0.6],
      [0.11, 0.64],
      [0.33, 0.83],
      [0.35, 0.83],
      [0.35, 0.87],
    ],
    20,
    false,
  );
  b.color(CHROME, 0.92).lathe(
    [
      [0.35, 0.87],
      [0.365, 0.885],
      [0.33, 0.885],
    ],
    20,
    false,
  );
  // the inside, darker, seen from above
  b.color('#13504E', 0.3).lathe(
    [
      [0.33, 0.885],
      [0.1, 0.66],
      [0.0, 0.64],
    ],
    20,
    false,
  );
  return b;
}

/** Where a suction post's mouth is: the pour aims there, and what it pulls in flies there. */
export const POST_MOUTH = 0.92;

/**
 * A suction post: a cherry skirt flat on the glaze with a dark intake ring, a
 * chrome column, and the same funnel as a tube inlet on top (it is one), in cherry.
 */
function postModel(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(CHERRY, 0.5).lathe(
    [
      [0.44, -0.04],
      [0.44, 0.02],
      [0.36, 0.06],
      [0.16, 0.12],
      [0.1, 0.13],
    ],
    20,
    false,
  );
  // the intake: a dark ring all the way round, just above the glaze
  b.color(CHOC, 0.15).lathe(
    [
      [0.445, 0.0],
      [0.445, 0.018],
    ],
    20,
    false,
  );
  b.color(CHROME, 0.92).cyl(0, 0, 0.1, 0.72, 0.065, 14);
  b.color(CHROME, 0.92).cyl(0, 0, 0.34, 0.38, 0.08, 14);
  b.color(CHERRY, 0.55).lathe(
    [
      [0.065, 0.7],
      [0.09, 0.74],
      [0.3, 0.9],
      [0.32, 0.9],
      [0.32, 0.94],
    ],
    20,
    false,
  );
  b.color(CHROME, 0.92).lathe(
    [
      [0.32, 0.94],
      [0.335, 0.955],
      [0.3, 0.955],
    ],
    20,
    false,
  );
  b.color('#5A1019', 0.3).lathe(
    [
      [0.3, 0.955],
      [0.08, 0.76],
      [0.0, 0.74],
    ],
    20,
    false,
  );
  // a butter-yellow band on the column, so that it reads apart from an inlet from afar
  b.color(BUTTER, 0.45).cyl(0, 0, 0.5, 0.56, 0.07, 14);
  return b;
}

/** An ant colony: a kraft takeaway box with a door on each side and a little cherry pennant. */
function colonyModel(): MeshBuilder {
  const b = new MeshBuilder();
  const w = 0.42;
  const h = 0.3;
  b.color(KRAFT, 0.15).box(0, 0, h / 2, w, w, h);
  b.color(KRAFT_DARK, 0.15).box(0, 0, h + 0.02, w + 0.03, w + 0.03, 0.04);
  // fold lines on the lid
  b.color(KRAFT, 0.15).box(0, 0, h + 0.041, w * 0.7, 0.012, 0.004);
  // a door at the foot of each side
  for (let k = 0; k < 4; k++) {
    b.push().rotate(2, (k * Math.PI) / 2);
    b.color(CHOC, 0.1).box(w / 2 + 0.001, 0, 0.036, 0.004, 0.075, 0.072);
    b.pop();
  }
  // a toothpick with a pennant at one corner of the lid
  b.color('#E8C89A', 0.25).cyl(w * 0.32, w * 0.32, h + 0.04, h + 0.36, 0.006, 6);
  b.color(CHERRY, 0.35);
  const x = w * 0.32;
  const y = w * 0.32;
  const z0 = h + 0.24;
  const z1 = h + 0.35;
  b.tri(x, y, z0, x, y - 0.16, (z0 + z1) / 2, x, y, z1);
  b.tri(x, y, z1, x, y - 0.16, (z0 + z1) / 2, x, y, z0);
  return b;
}

/**
 * The flies' flag: a tall cocktail pick standing in a sugar cube, with an aqua
 * pennant and a cherry band, tall enough to be seen over the glaze from afar.
 */
function flagModel(): MeshBuilder {
  const b = new MeshBuilder();
  const cube = 0.24;
  b.color(SUGAR, 0.2).box(0, 0, cube / 2, cube, cube, cube);
  b.color(PICK, 0.25).cyl(0, 0, cube - 0.02, FLAG_TOP + 0.12, 0.016, 8);
  b.color(CHERRY, 0.5).sphere(0, 0, FLAG_TOP + 0.13, 0.04, 10, 6);
  // the pennant, both faces, and a cherry band across it
  const z0 = FLAG_TOP - 0.42;
  const z1 = FLAG_TOP + 0.06;
  const zm = (z0 + z1) / 2;
  const len = 0.62;
  b.color(AQUA, 0.35);
  b.tri(0, 0, z0, len, 0, zm, 0, 0, z1);
  b.tri(0, 0, z1, len, 0, zm, 0, 0, z0);
  b.color(CHERRY, 0.4);
  const f = 0.42;
  const zb0 = z0 + (zm - z0) * f;
  const zb1 = z1 - (z1 - zm) * f;
  // each band just off its face of the pennant, wound to face away from it
  b.quad([len * f - 0.06, -0.002, zb0 + 0.02], [len * f + 0.06, -0.002, zb0 + 0.055], [len * f + 0.06, -0.002, zb1 - 0.055], [len * f - 0.06, -0.002, zb1 - 0.02]);
  b.quad([len * f - 0.06, 0.002, zb1 - 0.02], [len * f + 0.06, 0.002, zb1 - 0.055], [len * f + 0.06, 0.002, zb0 + 0.055], [len * f - 0.06, 0.002, zb0 + 0.02]);
  return b;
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

const TRAIL_VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec4 aTrail;     // metres from the box along the trail, across (-1..1), gap between ants, speed
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec4 vTrail;
out vec3 vWorld;
void main() {
  vTrail = aTrail;
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAG = /* glsl */ `
${HEADER}
${TORUS}
${LIGHTING}
in vec4 vTrail;
in vec3 vWorld;
uniform vec3 uAntCol;
uniform vec3 uCrumbs[4];
out vec4 fragColor;

float h11(float x) { return fract(sin(x * 12.9898) * 43758.5453); }

// signed distance to an ellipse-ish blob with half axes r (approximate, fine at this size)
float blob(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }

void main() {
  float s = vTrail.x;
  float w = vTrail.y;
  float gap = vTrail.z;
  float speed = vTrail.w;
  // lane 1 (w < 0) walks out to the tile, lane 2 (w > 0) comes home carrying a crumb
  bool home = w > 0.0;
  float lw = (abs(w) - 0.5) * ${TRAIL_HALF.toFixed(4)};   // metres from the lane's middle
  float q = home ? s + uTime * speed : s - uTime * speed;
  float k = floor(q / gap);
  float jit = h11(k + (home ? 71.0 : 13.0));
  float x = (fract(q / gap) - 0.5) * gap - (jit - 0.5) * gap * 0.3;
  float y = lw - (h11(k * 1.7 + 5.0) - 0.5) * 0.012;
  // forward is the way the ant walks
  float xf = home ? -x : x;
  float d = blob(vec2(xf + 0.0075, y), vec2(0.0062, 0.0042));            // abdomen
  d = min(d, blob(vec2(xf, y), vec2(0.0036, 0.0026)));                   // thorax
  d = min(d, blob(vec2(xf - 0.0062, y), vec2(0.0032, 0.003)));           // head
  float crumb = home ? blob(vec2(xf - 0.0118, y), vec2(0.0042, 0.0042)) : 1.0;
  float px = max(fwidth(s), 1e-5);
  float a = 1.0 - smoothstep(-px * 0.5, px * 0.5, min(d, crumb));
  vec3 col = crumb < d ? uCrumbs[int(h11(k * 3.1) * 3.99)] : uAntCol;
  // far away the single ants are smaller than a pixel: a faint dotted line instead of shimmer
  float far = smoothstep(0.004, 0.014, px);
  float mean = 0.016 / gap;
  a = mix(a, clamp(mean, 0.05, 0.55), far);
  col = mix(col, uAntCol, far);
  if (a < 0.01) discard;
  // the surface normal: from the centre line of the tube through this point
  vec2 rxz = normalize(vWorld.xz);
  vec3 N = normalize(vWorld - vec3(rxz.x, 0.0, rxz.y) * R_MAJOR);
  vec3 lit = col * diffuseLight(N) * spotAt(vWorld);
  vec4 o = finalize(applyFog(lit, length(uCamPos - vWorld)));
  o.a = a;
  fragColor = o;
}
`;

const _p = new Float64Array(3);
const _f = new Float64Array(9);
const _m = new Matrix4();

/** World matrix for a model standing at (u, v) (or `lift` metres off the glaze), its x axis turned `facing` from +u toward +v. */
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

interface TrailKey {
  u: number;
  v: number;
  /** The cell the ants are working, or -1. */
  cell: number;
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

/** Things standing on the glaze that cast a soft shadow: u, v and radius (metres) of each; filled anew every frame, in place. */
export class BlobList {
  n = 0;
  readonly at = new Float64Array(3 * 24);

  add(u: number, v: number, r: number): void {
    const i = this.n * 3;
    if (i >= this.at.length) return;
    this.at[i] = u;
    this.at[i + 1] = v;
    this.at[i + 2] = r;
    this.n++;
  }
}

export class Placed {
  readonly group = new Group();
  /** For tests: trails drawn and ant-trail metres in the last rebuild. */
  trails = 0;
  trailMetres = 0;

  private readonly inletGeo: BufferGeometry;
  private readonly postGeo: BufferGeometry;
  private readonly colonyGeo: BufferGeometry;
  private readonly flagGeo: BufferGeometry;
  private readonly flag: Mesh;
  private readonly ghostFlag: Mesh;
  private readonly solid: RawShaderMaterial;
  private readonly inlets: Mesh[] = [];
  private readonly posts: Mesh[] = [];
  private readonly colonies: Mesh[] = [];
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
  /** nearest()'s own: u, v, radius and squared distance of the nearest so far, nearest first. */
  private readonly best = new Float64Array(PLACED_BLOBS * 4);
  private nBest = 0;
  private bestU = 0;
  private bestV = 0;
  private bestRing = 0;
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
  /** For tests: boxes being carried, and how high the first of them rides (metres). */
  carried = 0;
  carryLift = 0;
  /** Where the player stood at the last update (u, v), and the way the flag faces (it turns its pennant to them). */
  private eyeU = 0;
  private eyeV = 0;
  private flagFacing = 0;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    this.solid = makeSolidMaterial(shared, hdr);
    this.inletGeo = inletModel().geometry();
    this.postGeo = postModel().geometry();
    this.colonyGeo = colonyModel().geometry();
    this.flagGeo = flagModel().geometry();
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
    this.ghostInlet = this.fixed(new Mesh(this.inletGeo, this.ghostMat));
    this.ghostPost = this.fixed(new Mesh(this.postGeo, this.ghostMat));
    this.ghostColony = this.fixed(new Mesh(this.colonyGeo, this.ghostMat));
    this.ghostFlag = this.fixed(new Mesh(this.flagGeo, this.ghostMat));
    this.flag = this.fixed(new Mesh(this.flagGeo, this.solid));
    this.flag.visible = false;
    for (const g of [this.ghostInlet, this.ghostPost, this.ghostColony, this.ghostFlag]) {
      g.visible = false;
      g.renderOrder = 6;
    }
    const ant = linearRgb('#2A1712');
    const crumbs = ['#FF4FA3', '#FFD25A', '#3FE0D0', '#FAFAF7'].map((h) => {
      const c = linearRgb(h);
      return new Vector3(c[0], c[1], c[2]);
    });
    this.trailMat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: { ...shared, uAntCol: { value: new Vector3(ant[0], ant[1], ant[2]) }, uCrumbs: { value: crumbs } },
      defines,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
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
    this.group.add(this.ghostInlet, this.ghostPost, this.ghostColony, this.ghostFlag, this.flag, this.trailMesh, this.carryMesh);
    this.group.matrixAutoUpdate = false;
  }

  private fixed(m: Mesh): Mesh {
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    return m;
  }

  private pool(list: Mesh[], geo: BufferGeometry, n: number): void {
    while (list.length < n) {
      const m = this.fixed(new Mesh(geo, this.solid));
      m.renderOrder = 0;
      list.push(m);
      this.group.add(m);
    }
    for (let i = 0; i < list.length; i++) list[i].visible = i < n;
  }

  /** Follow the simulation's lists. Cheap when nothing moved. */
  update(sim: Sim, dt: number): void {
    const s = sim.s;
    let n = 0;
    let np = 0;
    for (let i = 0; i < s.inlets.length; i++) {
      if (s.inlets[i].kind === 1) n++;
      else if (s.inlets[i].kind === 2) np++;
    }
    this.pool(this.inlets, this.inletGeo, n);
    this.pool(this.posts, this.postGeo, np);
    let k = 0;
    let kp = 0;
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind !== 1 && inl.kind !== 2) continue;
      const m = inl.kind === 1 ? this.inlets[k++] : this.posts[kp++];
      // most stand where they stood
      if (m.userData.u === inl.u && m.userData.v === inl.v) continue;
      m.userData.u = inl.u;
      m.userData.v = inl.v;
      standAt(inl.u, inl.v, 0, m.matrix);
      m.matrixWorld.copy(m.matrix);
    }
    // the flies' flag turns on its pick to show the player the face of its pennant (edge-on it would vanish)
    this.eyeU = s.p.u;
    this.eyeV = s.p.v;
    this.flag.visible = s.flag !== null;
    if (s.flag !== null) {
      this.flagFacing = facePennant(s.flag.u, s.flag.v, s.p.u, s.p.v, this.flagFacing);
      standAt(s.flag.u, s.flag.v, this.flagFacing, this.flag.matrix);
      this.flag.matrixWorld.copy(this.flag.matrix);
    }
    this.pool(this.colonies, this.colonyGeo, s.colonies.length);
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
    for (let i = 0; i < s.colonies.length; i++) {
      const c = s.colonies[i];
      const m = this.colonies[i];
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
          if (files < CARRY_DRAWN) this.carryFile(files++, k, du, dv, e, f);
        }
      }
      standAt(u, v, facing, m.matrix, lift);
      m.matrixWorld.copy(m.matrix);
      this.drawnU[i] = u;
      this.drawnV[i] = v;
    }
    this.carryMesh.visible = files > 0;
    if (files > 0) {
      const g = this.carryMesh.geometry;
      g.setDrawRange(0, files * CARRY_SEGS * 6);
      g.getAttribute('position').needsUpdate = true;
      g.getAttribute('aTrail').needsUpdate = true;
    }
    this.rebuildIn -= dt;
    if (this.trailsChanged(sim) || this.rebuildIn <= 0) this.buildTrails(sim, this.rebuildIn <= 0);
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
   * the box (still on the ribbon), each with a crumb: they take their work with them.
   */
  private carryFile(n: number, k: { fromU: number; fromV: number; dur: number }, du: number, dv: number, e: number, f: number): void {
    const ring = ringAt(k.fromV + dv * e);
    const total = Math.hypot(du * ring, dv * R_TUBE) || 1;
    const len = Math.min(CARRY_TAIL, total * e) * (1 - smooth01((f - 0.82) / 0.18));
    const pos = this.carryPos;
    const tr = this.carryTrail;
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
        // one lane, the one that comes home with a crumb (across 0..1), standing still on the ribbon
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
      const key = this.keys[i] ?? (this.keys[i] = { u: 0, v: 0, cell: -1, gap: 0, speed: 0, from: -1, at: 0, segs: 0, use: 0 });
      const same = !all && key.from >= 0 && key.u === c.u && key.v === c.v && key.cell === cell && key.gap === gap && key.speed === speed;
      const was = key.from;
      key.from = -1;
      key.u = c.u;
      key.v = c.v;
      key.cell = cell;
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
    standAt(u, v, kind === 'flag' ? facePennant(u, v, this.eyeU, this.eyeV, 0) : 0, _m);
    m.matrix.copy(_m);
    m.matrixWorld.copy(_m);
    const col = this.ghostMat.uniforms.uGhostCol.value as Vector3;
    if (ok) col.set(0.55, 1.0, 0.82);
    else col.set(1.0, 0.32, 0.38);
    this.ghostMat.uniforms.uGhostA.value = ok ? 0.62 : 0.5;
  }

  /** Other things standing on the glaze that cast a soft shadow (busbots, the Glazier, the housefly), filled anew every frame. */
  readonly extraBlobs = new BlobList();

  /** Placed things nearest to (u, v), for soft shadows on the glaze: u, v, radius in metres per entry, written into `out`. */
  nearest(sim: Sim, u: number, v: number, out: { [i: number]: number }): number {
    const s = sim.s;
    this.nBest = 0;
    this.bestU = u;
    this.bestV = v;
    this.bestRing = ringAt(v);
    for (let i = 0; i < s.inlets.length; i++) {
      const inl = s.inlets[i];
      if (inl.kind === 1) this.consider(inl.u, inl.v, 0.28);
      else if (inl.kind === 2) this.consider(inl.u, inl.v, 0.5);
    }
    // a box being carried casts its shadow where it is drawn
    for (let i = 0; i < s.colonies.length; i++) {
      if (i < this.drawnU.length) this.consider(this.drawnU[i], this.drawnV[i], 0.42);
      else this.consider(s.colonies[i].u, s.colonies[i].v, 0.42);
    }
    if (s.flag !== null) this.consider(s.flag.u, s.flag.v, 0.22);
    const more = this.extraBlobs;
    for (let i = 0; i < more.n; i++) this.consider(more.at[i * 3], more.at[i * 3 + 1], more.at[i * 3 + 2]);
    const best = this.best;
    for (let i = 0; i < this.nBest; i++) {
      out[i * 3] = best[i * 4];
      out[i * 3 + 1] = best[i * 4 + 1];
      out[i * 3 + 2] = best[i * 4 + 2];
    }
    return this.nBest;
  }

  /** One of them, at (cu, cv): kept among the PLACED_BLOBS nearest, in order, if it is one. */
  private consider(cu: number, cv: number, r: number): void {
    const best = this.best;
    const dx = wrapPi(cu - this.bestU) * this.bestRing;
    const dy = (cv - this.bestV) * R_TUBE;
    const d = dx * dx + dy * dy;
    let at = this.nBest;
    while (at > 0 && best[(at - 1) * 4 + 3] > d) at--;
    if (at >= PLACED_BLOBS) return;
    if (this.nBest < PLACED_BLOBS) this.nBest++;
    for (let k = this.nBest * 4 - 1; k >= at * 4 + 4; k--) best[k] = best[k - 4];
    best[at * 4] = cu;
    best[at * 4 + 1] = cv;
    best[at * 4 + 2] = r;
    best[at * 4 + 3] = d;
  }

  dispose(): void {
    this.inletGeo.dispose();
    this.postGeo.dispose();
    this.colonyGeo.dispose();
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
