// The small moments on screen (docs/SPEC.md, "Small moments"; D134, D142).
//
// The drip: the giant hand brings the coffee mug in over a spot near the
// player; a drop swells at the rim, lets go and falls, its shadow gathering on
// the glaze below, and where it lands there is a splash and a puddle over the
// tiles it took, which dries to a darker ring and fades. The light dims a little
// while the mug is over the lamps. The timeline is DRIP_SHOW in
// content/moments.ts; the rules land the drip, take the tiles and pay for them
// on the tick shown here as the splash (sim/moments.ts), so the counter drops as
// the coffee lands.
//
// The housefly: a small model of a housefly where the fly clock
// (app/moments.ts) puts it, sitting with its wings folded, rubbing its front
// legs now and then, or in the air with its wings a blur.
//
// Everything here reads state and the clocks; nothing decides.

import { BufferGeometry, DoubleSide, GLSL3, Group, Matrix4, Mesh, RawShaderMaterial, Vector3, Vector4, type IUniform } from 'three';
import { DRIP_SHOW } from '../content/moments.ts';
import { wrapPi } from '../sim/dmath.ts';
import { DU, DV, GU, R_TUBE, V_MAX, ringAt, surfaceFrame, surfacePoint, tileCenterU, tileCenterV } from '../sim/geom.ts';
import { DRIP_FALL_TICKS } from '../sim/moments.ts';
import { TICK_HZ } from '../sim/state.ts';
import { saw } from '../platform/sights.ts';
import { MeshBuilder, ellipsoid, wire } from './build.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { standAt } from './placed.ts';
import { SKIN } from './rig.ts';
import { makeSolidMaterial } from './solid.ts';

/** Where the housefly is and what it does this frame (from the fly clock). */
export interface FlyPose {
  /** 1 while there is a fly to draw. */
  on: number;
  u: number;
  v: number;
  /** Height above the glaze, metres. */
  h: number;
  /** Heading on the glaze: 0 along +u, π/2 along +v. */
  heading: number;
  /** 1 while its wings beat. */
  flying: number;
  /** How loud its buzz is (0..1). */
  buzz: number;
  /** 0..1: rubbing its front legs together. */
  rub: number;
  /** Nose up in flight, radians. */
  tilt: number;
}

/** The drip on its way (from the drip clock): seconds since the mug was lifted (-1: none), where it lands, the tiles it falls for. */
export interface DripView {
  since: number;
  u: number;
  v: number;
  readonly tiles: readonly number[];
}

export interface MomentsFrame {
  /** The player, for which way the mug comes in. */
  playerU: number;
  playerV: number;
  time: number;
}

/** Seconds from the mug being lifted to the drip landing. */
const LAND = DRIP_FALL_TICKS / TICK_HZ;
/** The mug: radius and height, metres; the rim's lowest point hangs this high over the spot, the mug tilted this much toward the player. */
export const MUG_R = 40;
export const MUG_H = 92;
export const DROP_FROM = 36;
const MUG_TILT = 0.14;
/** Where the mug comes in from and is taken off to: metres farther from the player, and up. */
const MUG_FAR = 170;
const MUG_FAR_UP = 40;
const MUG_OFF = 150;
const MUG_OFF_UP = 120;
/** How much the light dims while the mug is over the lamps. */
export const MUG_DIM = 0.16;
/** The drop: its length, metres; how far it stretches as it falls. */
const DROP_LEN = 1.3;
const DROP_STRETCH = 0.45;
/** Its shadow on the glaze: radius as it lets go and as it lands, metres; darkness then. */
const SHADE_R0 = 3.2;
const SHADE_R1 = 1.5;
const SHADE_K0 = 0.12;
const SHADE_K1 = 0.5;
/** The splash: droplets, their gravity (m/s²), and how long the shadow takes to go after the landing. */
export const SPLASH_N = 20;
const SPLASH_G = 22;
const SHADE_OFF = 0.25;
/** The fly is built at this size (metres from head to tail, about). */
export const FLY_LEN = 0.24;

/** What the glaze below throws back up at the mug (linear). */
const BOUNCE = new Vector3(0.5, 0.4, 0.34);
const MUG_WHITE = '#EFE6D6';
const MUG_FOOT = '#C9B496';
const MUG_STRIPE = '#B8463A';
const COFFEE = '#3A2213';
const SLEEVE = '#5A6A7E';
const CUFF = '#E9E4DA';
const FLY_DARK = '#3D3C40';
const FLY_BAND = '#8C7B5A';
const FLY_EYE = '#8A1D12';
const FLY_WING = '#D8D3C6';
const FLY_LEG = '#2B2A2C';

/** The mug in its own frame: the axis along z from the foot (z = 0) up, the handle on +y, x toward the player. */
function buildMug(): MeshBuilder {
  const b = new MeshBuilder();
  const R = MUG_R;
  const H = MUG_H;
  // the glazed bottom, recessed inside the unglazed ring it stands on
  b.color(MUG_WHITE, 0.55);
  b.lathe(
    [
      [0, 1.2],
      [R - 9, 1.2],
    ],
    56,
    false,
  );
  b.color(MUG_FOOT, 0.12);
  b.lathe(
    [
      [R - 9, 1.2],
      [R - 8, 0],
      [R - 4, 0],
    ],
    56,
    false,
  );
  b.color(MUG_WHITE, 0.55);
  // the foot's bevel, the wall, a rolled rim, and the inside down to the coffee
  b.lathe(
    [
      [R - 4, 0],
      [R - 0.8, 0.8],
      [R, 4],
      [R, H - 3],
      [R + 0.5, H - 1.2],
      [R - 0.4, H],
      [R - 2.6, H],
      [R - 3, H - 2],
      [R - 3, H - 14],
    ],
    56,
    false,
  );
  b.color(COFFEE, 0.8);
  b.lathe(
    [
      [R - 3, H - 14],
      [0, H - 14],
    ],
    56,
    false,
  );
  // a diner stripe
  b.color(MUG_STRIPE, 0.5);
  b.lathe(
    [
      [R + 0.2, H - 22],
      [R + 0.2, H - 17],
    ],
    56,
    false,
  );
  b.lathe(
    [
      [R + 0.2, H - 27],
      [R + 0.2, H - 25.5],
    ],
    56,
    false,
  );
  // the handle: a loop on +y
  b.color(MUG_WHITE, 0.55);
  const hy = (k: number): number => R - 1 + k;
  const handle = [
    [0, hy(0), 72],
    [0, hy(12), 71],
    [0, hy(19), 63],
    [0, hy(21), 50],
    [0, hy(18), 37],
    [0, hy(9), 30],
    [0, hy(0), 30],
  ];
  wire(b, handle, 4.6, 12);
  // the hand: fingers through the loop, wrapped round its outer bar; the thumb on top; the palm outside
  const barY = hy(20.5);
  // skin (a gloss below 0: solid.ts lights it as skin, rig.ts SKIN)
  b.color(SKIN.albedo, -0.25);
  for (let i = 0; i < 4; i++) {
    const z = 62 - i * 8.5;
    const rf = 8.6 - i * 0.5;
    const pts: number[][] = [];
    for (let k = 0; k <= 7; k++) {
      const a = (-0.35 + (k / 7) * 4.6) * (i === 3 ? 0.92 : 1);
      pts.push([Math.cos(a) * rf + 1, barY + Math.sin(a) * rf, z - k * 0.35]);
    }
    wire(b, pts, 3.4 - i * 0.25, 8);
    b.sphere(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[pts.length - 1][2], 3.4 - i * 0.25, 8, 4);
  }
  ellipsoid(b, 11, barY + 9, 50, 7, 11, 17, 14, 8);
  wire(
    b,
    [
      [12, barY + 6, 62],
      [8, barY + 1, 70],
      [2, barY - 4, 74],
      [-3, barY - 8, 74.5],
    ],
    3.6,
    8,
  );
  b.sphere(-3, barY - 8, 74.5, 3.6, 8, 4);
  // the wrist and the sleeve, off toward the customer
  const wrist = [13, barY + 17, 44];
  const elbow = [30, barY + 150, 8];
  wire(b, [wrist, [16, barY + 30, 38]], 9, 14);
  b.color(CUFF, 0.3);
  wire(b, [[16, barY + 30, 38], [17.5, barY + 36, 35.5]], 12.5, 16);
  b.color(SLEEVE, 0.2);
  wire(b, [[17.5, barY + 36, 35.5], elbow], 15, 16);
  return b;
}

/** A drop of coffee: round below, drawn out to a point above; z up, its bottom at 0. */
function buildDrop(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(COFFEE, 0.85);
  b.lathe(
    [
      [0, 0],
      [0.25, 0.04],
      [0.4, 0.18],
      [0.46, 0.38],
      [0.42, 0.6],
      [0.3, 0.84],
      [0.16, 1.06],
      [0.05, 1.24],
      [0, DROP_LEN],
    ],
    20,
    false,
  );
  return b;
}

/**
 * The housefly, in its own frame: x forward, y to its left, z up, standing on
 * the glaze at the origin. The front legs and the wings are their own pieces
 * (they move); the body holds the rest.
 */
function buildFlyBody(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(FLY_DARK, 0.35);
  ellipsoid(b, 0, 0, 0.075, 0.042, 0.036, 0.034); // thorax
  ellipsoid(b, 0.05, 0, 0.074, 0.022, 0.034, 0.03); // head
  b.color(FLY_EYE, 0.55);
  ellipsoid(b, 0.056, 0.021, 0.082, 0.02, 0.017, 0.025);
  ellipsoid(b, 0.056, -0.021, 0.082, 0.02, 0.017, 0.025);
  // the abdomen, banded, along -x from behind the thorax
  b.push().translate(-0.03, 0, 0.068).rotate(1, -Math.PI / 2);
  const L = 0.13;
  const r = (z: number): number => 0.045 * Math.sqrt(Math.max(0, 1 - ((z - L / 2) / (L / 2)) ** 2));
  const cuts = [0, 0.018, 0.04, 0.062, 0.084, 0.106, L];
  for (let i = 0; i + 1 < cuts.length; i++) {
    b.color(i % 2 === 0 ? FLY_BAND : FLY_DARK, 0.4);
    const prof: [number, number][] = [];
    for (let k = 0; k <= 3; k++) {
      const z = cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / 3;
      prof.push([r(z), z]);
    }
    b.lathe(prof, 14, false);
  }
  b.pop();
  // the middle and hind legs
  b.color(FLY_LEG, 0.3);
  for (const sd of [1, -1]) {
    wire(
      b,
      [
        [0, 0.02 * sd, 0.055],
        [0, 0.07 * sd, 0.085],
        [-0.006, 0.1 * sd, 0.002],
      ],
      0.0055,
      5,
    );
    wire(
      b,
      [
        [-0.02, 0.018 * sd, 0.055],
        [-0.045, 0.07 * sd, 0.08],
        [-0.085, 0.095 * sd, 0.002],
      ],
      0.0055,
      5,
    );
  }
  return b;
}

/** Where the front legs join the body (they turn about it to rub). */
const SHOULDER = [0.024, 0, 0.055];

function buildFlyFrontLegs(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(FLY_LEG, 0.3);
  for (const sd of [1, -1]) {
    wire(
      b,
      [
        [0, 0.016 * sd, 0],
        [0.03, 0.058 * sd, 0.028],
        [0.07, 0.072 * sd, -0.053],
      ],
      0.0055,
      5,
    );
  }
  return b;
}

function buildFlyWings(): MeshBuilder {
  const b = new MeshBuilder();
  b.color(FLY_WING, 0.7);
  for (const sd of [1, -1]) {
    b.push().translate(-0.07, 0.03 * sd, 0.112).rotate(2, 0.22 * sd).rotate(0, 0.12 * sd);
    ellipsoid(b, 0, 0, 0, 0.085, 0.032, 0.0035, 12, 5);
    b.pop();
  }
  return b;
}

/** The wings in flight: a pale blur either side. */
function buildWingBlur(): MeshBuilder {
  const b = new MeshBuilder();
  b.color('#FFFFFF', 0);
  for (const sd of [1, -1]) {
    b.push().translate(-0.015, 0.085 * sd, 0.115).rotate(0, 0.28 * sd);
    ellipsoid(b, 0, 0, 0, 0.1, 0.075, 0.002, 16, 4);
    b.pop();
  }
  return b;
}

const BLUR_VERT = /* glsl */ `
${HEADER}
in vec3 position;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 modelMatrix;
out vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const BLUR_FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec3 vWorld;
uniform float uAlpha;
out vec4 fragColor;
void main() {
  vec3 col = applyFog(vec3(0.62, 0.64, 0.68) * diffuseLight(vec3(0.0, 1.0, 0.0)) * spotAt(vWorld), length(uCamPos - vWorld));
  fragColor = vec4(finalize(col).rgb, uAlpha);
}
`;

const _f = new Float64Array(9);
const _p = new Float64Array(3);
const _m = new Matrix4();
const _r = new Matrix4();
const _s = new Matrix4();
const _a = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _n = new Vector3();
const _o = new Vector3();

interface Droplet {
  mesh: Mesh;
  /** Where it is and how it moves, metres along u, v and up from the spot, and per second. */
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  size: number;
}

/** Cell coordinates the frosting shader measures in. */
function cellX(u: number): number {
  const cx = u / DU;
  return cx - Math.floor(cx / GU) * GU;
}
function cellY(v: number): number {
  return (v + V_MAX) / DV;
}

export class MomentsView {
  readonly group = new Group();
  private readonly solid: RawShaderMaterial;
  /** The mug's own material: lit from below too, by the glaze it hangs over. */
  private readonly mugMat: RawShaderMaterial;
  private readonly blurMat: RawShaderMaterial;
  private readonly mug: Mesh;
  private readonly drop: Mesh;
  private readonly fly: Mesh;
  private readonly legs: Mesh;
  private readonly wings: Mesh;
  private readonly blur: Mesh;
  private readonly droplets: Droplet[] = [];
  private readonly dropletGeo: BufferGeometry;
  private readonly shade: Vector4;
  private readonly shadeK: IUniform;
  private readonly spill: Vector4[];
  private readonly spillK: Vector4;
  /** The drip under way, or just landed: where it lands, the way from the player to it on the glaze (fixed when it began), its tiles. */
  private du = 0;
  private dv = 0;
  private awayA = 1;
  private awayB = 0;
  private tiles: number[] = [];
  private following = false;
  /** Seconds since the last drip landed (-1: none to show). */
  private landedFor = -1;
  /** The fly has been drawn sitting since it came in (its landing recorded). */
  private sat = false;
  private seed = 7;
  /** How much the light is dimmed this frame (the renderer applies it to the key light). */
  dim = 0;
  /** For tests: what was drawn in the last frame. */
  readonly seen = { mug: false, drop: false, shade: 0, puddle: 0, splash: 0, fly: false, flying: false, rubbing: false };

  constructor(shared: Record<string, IUniform>, donut: Record<string, IUniform>, hdr: boolean) {
    this.solid = makeSolidMaterial(shared, hdr);
    this.mugMat = makeSolidMaterial(shared, hdr, { bounce: true });
    this.blurMat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: BLUR_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: { ...shared, uAlpha: { value: 0.3 } },
      defines: hdr ? { HDR_TARGET: 1 } : {},
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    });
    const add = (geo: BufferGeometry, mat: RawShaderMaterial, order = 0): Mesh => {
      const m = new Mesh(geo, mat);
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.renderOrder = order;
      this.group.add(m);
      return m;
    };
    this.mug = add(buildMug().geometry(), this.mugMat);
    this.drop = add(buildDrop().geometry(), this.solid);
    this.fly = add(buildFlyBody().geometry(), this.solid);
    this.legs = add(buildFlyFrontLegs().geometry(), this.solid);
    this.wings = add(buildFlyWings().geometry(), this.solid);
    this.blur = add(buildWingBlur().geometry(), this.blurMat, 6);
    const d = new MeshBuilder().color(COFFEE, 0.8);
    d.sphere(0, 0, 0, 1, 8, 5);
    this.dropletGeo = d.geometry();
    for (let i = 0; i < SPLASH_N; i++) this.droplets.push({ mesh: add(this.dropletGeo, this.solid), x: 0, y: 0, h: -1, vx: 0, vy: 0, vh: 0, size: 0.1 });
    this.group.matrixAutoUpdate = false;
    this.shade = shared.uShade.value as Vector4;
    this.shadeK = shared.uShadeK;
    this.spill = donut.uSpill.value as Vector4[];
    this.spillK = donut.uSpillK.value as Vector4;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return this.seed / 4294967296;
  }

  /**
   * The drip landed: a splash where it fell, and the puddle over the tiles it
   * fell for (those it took, if it was not seen falling).
   */
  landed(took: readonly number[]): void {
    if (!this.following) {
      if (took.length === 0) return;
      this.tiles = took.slice();
      this.du = tileCenterU(took[0]);
      this.dv = tileCenterV(took[0]);
      this.awayA = 1;
      this.awayB = 0;
    }
    this.following = false;
    this.landedFor = 0;
    saw('splash');
    this.seed = (this.tiles[0] * 2654435761) >>> 0 || 7;
    for (const d of this.droplets) {
      const a = this.rnd() * Math.PI * 2;
      const sp = 2.5 + this.rnd() * 3.5;
      d.x = 0;
      d.y = 0;
      d.h = 0.15;
      d.vx = Math.cos(a) * sp;
      d.vy = Math.sin(a) * sp;
      d.vh = 3 + this.rnd() * 4;
      d.size = 0.045 + this.rnd() * 0.07;
    }
    const n = Math.min(this.spill.length, this.tiles.length);
    for (let i = 0; i < n; i++) {
      const t = this.tiles[i];
      const u = tileCenterU(t);
      const v = tileCenterV(t);
      this.spill[i].set(cellX(u), cellY(v), 4 * DU * ringAt(v), 4 * DV * R_TUBE);
    }
    this.spillK.set(1, 0, n, (this.tiles[0] % 97) * 1.37);
  }

  /** Forget a drip being shown (a new shift, a save loaded). */
  reset(): void {
    this.following = false;
    this.landedFor = -1;
    this.spillK.set(0, 0, 0, 0);
    this.shadeK.value = 0;
    this.dim = 0;
  }

  update(drip: DripView, fly: FlyPose, dt: number, f: MomentsFrame): void {
    const seen = this.seen;
    seen.mug = false;
    seen.drop = false;
    seen.splash = 0;
    this.shadeK.value = 0;
    this.dim = 0;
    this.mug.visible = false;
    this.drop.visible = false;

    // ---- the drip on its way ----
    if (drip.since >= 0 && drip.tiles.length > 0) {
      if (!this.following || drip.tiles[0] !== this.tiles[0]) saw('mug');
      if (!this.following || drip.tiles[0] !== this.tiles[0] || drip.since < 0.05) {
        // a new drip: the mug comes in along the way from the player to the spot, fixed from now on
        const [a, b] = [wrapPi(drip.u - f.playerU) * ringAt(drip.v), (drip.v - f.playerV) * R_TUBE];
        const l = Math.hypot(a, b);
        this.awayA = l > 1 ? a / l : 1;
        this.awayB = l > 1 ? b / l : 0;
        this.landedFor = -1;
        this.spillK.set(0, 0, 0, 0);
      }
      this.following = true;
      this.du = drip.u;
      this.dv = drip.v;
      if (this.tiles.length !== drip.tiles.length || this.tiles.some((t, i) => t !== drip.tiles[i])) this.tiles = drip.tiles.slice();
      const s = drip.since;
      const e = Math.min(1, s / DRIP_SHOW.mugIn);
      const come = 1 - (1 - e) * (1 - e) * (1 - e);
      this.dim = MUG_DIM * smooth(0, DRIP_SHOW.mugIn, s);
      this.placeMug(MUG_FAR * (1 - come), MUG_FAR_UP * (1 - come), MUG_TILT * come);
      // the drop: swelling at the rim, then falling
      if (s >= DRIP_SHOW.swell) {
        const k = Math.min(1, (s - DRIP_SHOW.swell) / Math.max(1e-3, DRIP_SHOW.detach - DRIP_SHOW.swell));
        const fall = s < DRIP_SHOW.detach ? 0 : Math.min(1, (s - DRIP_SHOW.detach) / Math.max(1e-3, LAND - DRIP_SHOW.detach));
        const size = s < DRIP_SHOW.detach ? 0.25 + 0.75 * k : 1;
        const stretch = 1 + DROP_STRETCH * fall;
        const bottom = s < DRIP_SHOW.detach ? DROP_FROM - DROP_LEN * size : (DROP_FROM - DROP_LEN) * (1 - fall * fall);
        surfaceFrame(this.du, this.dv, _f);
        surfacePoint(this.du, this.dv, bottom, _p);
        _m.makeBasis(_x.set(_f[0], _f[1], _f[2]), _y.set(_f[3], _f[4], _f[5]), _z.set(_f[6], _f[7], _f[8]));
        _m.multiply(_s.makeScale(size, size, size * stretch));
        _m.setPosition(_p[0], _p[1], _p[2]);
        this.drop.matrix.copy(_m);
        this.drop.matrixWorld.copy(_m);
        this.drop.visible = true;
        seen.drop = true;
        // its shadow on the glaze, smaller and darker as it comes
        const q = Math.min(1, (s - DRIP_SHOW.swell) / Math.max(1e-3, LAND - DRIP_SHOW.swell));
        surfacePoint(this.du, this.dv, 0, _p);
        this.shade.set(_p[0], _p[1], _p[2], SHADE_R0 + (SHADE_R1 - SHADE_R0) * q);
        this.shadeK.value = SHADE_K0 + (SHADE_K1 - SHADE_K0) * q * q;
      }
    } else if (this.following) {
      // gone without landing (a save loaded, a new shift): nothing more to show
      this.following = false;
    }

    // ---- after it lands: the mug is taken away, the splash, the puddle drying ----
    if (this.landedFor >= 0) {
      this.landedFor += dt;
      const t = this.landedFor;
      if (t < DRIP_SHOW.mugOut) {
        const k = t / DRIP_SHOW.mugOut;
        const go = k * k;
        this.dim = MUG_DIM * (1 - smooth(0, 0.8 * DRIP_SHOW.mugOut, t));
        this.placeMug(MUG_OFF * go, MUG_OFF_UP * go, MUG_TILT * (1 - go) - 0.15 * go);
      }
      if (t < SHADE_OFF) {
        surfacePoint(this.du, this.dv, 0, _p);
        this.shade.set(_p[0], _p[1], _p[2], SHADE_R1);
        this.shadeK.value = SHADE_K1 * (1 - t / SHADE_OFF);
      }
      surfaceFrame(this.du, this.dv, _f);
      const ring = ringAt(this.dv);
      for (let i = 0; i < this.droplets.length; i++) {
        const d = this.droplets[i];
        if (d.h < 0) {
          d.mesh.visible = false;
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vh -= SPLASH_G * dt;
        d.h += d.vh * dt;
        if (d.h < 0) {
          d.mesh.visible = false;
          continue;
        }
        surfacePoint(this.du + d.x / ring, this.dv + d.y / R_TUBE, d.h, _p);
        d.mesh.matrix.makeScale(d.size, d.size, d.size).setPosition(_p[0], _p[1], _p[2]);
        d.mesh.matrixWorld.copy(d.mesh.matrix);
        d.mesh.visible = true;
        seen.splash++;
      }
      const wet = 1 - smooth(0.6, DRIP_SHOW.puddle, t);
      const ringK = smooth(0.4, 1.6, t) * (1 - smooth(DRIP_SHOW.puddle, DRIP_SHOW.ring, t));
      if (t >= DRIP_SHOW.ring) {
        this.landedFor = -1;
        this.spillK.set(0, 0, 0, 0);
      } else {
        this.spillK.x = wet;
        this.spillK.y = ringK;
      }
    } else {
      for (let i = 0; i < this.droplets.length; i++) this.droplets[i].mesh.visible = false;
    }
    seen.shade = this.shadeK.value as number;
    seen.puddle = this.spillK.z > 0 ? this.spillK.x : 0;

    // ---- the housefly ----
    seen.fly = fly.on !== 0;
    seen.flying = fly.on !== 0 && fly.flying > 0.5;
    seen.rubbing = fly.on !== 0 && fly.rub > 0.05;
    // the fly drawn sitting on the glaze for the first time this visit: it has landed
    if (fly.on === 0) this.sat = false;
    else if (!seen.flying && !this.sat) {
      this.sat = true;
      saw('flyDown');
    }
    if (fly.on === 0) {
      this.fly.visible = false;
      this.legs.visible = false;
      this.wings.visible = false;
      this.blur.visible = false;
      return;
    }
    standAt(fly.u, fly.v, fly.heading, _m);
    _m.multiply(_r.makeTranslation(0, 0, fly.h));
    if (fly.tilt !== 0) _m.multiply(_r.makeRotationY(-fly.tilt));
    _m.multiply(_s.makeScale(FLY_LEN / 0.24, FLY_LEN / 0.24, FLY_LEN / 0.24));
    this.fly.matrix.copy(_m);
    this.fly.matrixWorld.copy(_m);
    this.fly.visible = true;
    // the front legs: on the glaze, or lifted and rubbed together
    const rub = fly.flying > 0.5 ? 0 : fly.rub;
    _r.makeTranslation(SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    _r.multiply(_s.makeRotationY(-0.75 * rub));
    _r.multiply(_s.makeScale(1, 1 - rub * (0.45 + 0.25 * Math.sin(f.time * 31)), 1));
    this.legs.matrix.copy(_m).multiply(_r);
    this.legs.matrixWorld.copy(this.legs.matrix);
    this.legs.visible = true;
    // folded wings at rest; a blur in the air
    const flying = fly.flying > 0.5;
    this.wings.visible = !flying;
    this.blur.visible = flying;
    if (flying) {
      _r.makeScale(1, 1 + 0.06 * Math.sin(f.time * 47), 1);
      this.blur.matrix.copy(_m).multiply(_r);
      this.blur.matrixWorld.copy(this.blur.matrix);
    } else {
      this.wings.matrix.copy(_m);
      this.wings.matrixWorld.copy(_m);
    }
  }

  /**
   * Put the mug over the drip's spot: its rim's lowest point DROP_FROM over it,
   * tilted toward the player, then moved `far` metres farther from the player and
   * `up` metres up.
   */
  private placeMug(far: number, up: number, tilt: number): void {
    surfaceFrame(this.du, this.dv, _f);
    surfacePoint(this.du, this.dv, DROP_FROM, _p);
    _n.set(_f[6], _f[7], _f[8]);
    // the way from the player to the spot, on the glaze there
    _a.set(_f[0] * this.awayA + _f[3] * this.awayB, _f[1] * this.awayA + _f[4] * this.awayB, _f[2] * this.awayA + _f[5] * this.awayB).normalize();
    // the mug's own axes: x toward the player, y along the side, z up its axis; tilted about y so the near rim dips
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    _x.copy(_a).multiplyScalar(-c).addScaledVector(_n, -s);
    _z.copy(_n).multiplyScalar(c).addScaledVector(_a, -s);
    _y.crossVectors(_z, _x).normalize();
    _o.set(_p[0], _p[1], _p[2])
      .addScaledVector(_x, -(MUG_R - 0.8))
      .addScaledVector(_z, -0.8)
      .addScaledVector(_a, far)
      .addScaledVector(_n, up);
    _m.makeBasis(_x, _y, _z).setPosition(_o);
    (this.mugMat.uniforms.uBounceDir.value as Vector3).copy(_n).negate();
    (this.mugMat.uniforms.uBounceCol.value as Vector3).copy(BOUNCE).multiplyScalar(1 - this.dim);
    this.mug.matrix.copy(_m);
    this.mug.matrixWorld.copy(_m);
    this.mug.visible = true;
    this.seen.mug = true;
  }

  /** A soft shadow under the fly while it is near the glaze: its radius, metres, or 0 for none. */
  flyShadow(fly: FlyPose): number {
    return fly.on === 0 || fly.h > 1.2 ? 0 : 0.13 * (1 - fly.h / 1.6);
  }

  dispose(): void {
    for (const m of [this.mug, this.drop, this.fly, this.legs, this.wings, this.blur]) m.geometry.dispose();
    this.dropletGeo.dispose();
    this.blurMat.dispose();
    this.solid.dispose();
    this.mugMat.dispose();
  }
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
