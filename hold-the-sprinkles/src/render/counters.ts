// The inlet's own counter (the feedback table's "Pouring at an inlet": "the inlet's own counter spins";
// JUICE-005; job M6-21). Every inlet has a little tally of drums, five digits in cream windows: the chute's
// sits in the tally box on its side (pass.ts), a tube inlet's and a suction post's on a swivel on the pipe,
// turned toward the player. A pour (or the Glazier's hopper unloading) starts it from 0; it rolls up through
// every number as the pieces go down, the ones drum spinning, the others turning over as on an odometer, and
// holds the run's total after it, until the next run there. Drawn for the chute and the nearest others (8 in
// all); one instanced quad a digit, laid out on the CPU each frame (no allocation), digits from a small atlas.
// Each counter is kept by its inlet's place in the rules' list and follows it: when an inlet or a post is picked
// up, the ones after it move down a place, and so do their counters (`gone`, on the rules' `pickup` event, which
// names the place; job M7-16). Another game starts with every counter at 0.

import {
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  PlaneGeometry,
  RawShaderMaterial,
  SRGBColorSpace,
  type IUniform,
} from 'three';
import { FEEDBACK_CAPS } from '../content/feedback.ts';
import { passProp } from '../content/pass.ts';
import { wrapPi } from '../sim/dmath.ts';
import { R_TUBE, ringAt, surfDist } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { HEADER, LIGHTING } from './glsl.ts';
import { standAt } from './placed.ts';
import { FONT_DISPLAY } from './signs.ts';

/** Digits on a counter, and their windows (metres). */
export const COUNTER_DIGITS = 5;
const DIGIT_W = 0.044;
const DIGIT_H = 0.08;
/** The chute's tally box face (pass.ts: the butter face at x 0.255, 0.5 m up), and a swivel counter's place on a pipe: out from its axis, and up. */
const CHUTE_FACE: readonly [number, number] = [0.262, 0.5];
const SWIVEL: Record<number, readonly [number, number]> = { 1: [0.115, 0.42], 2: [0.12, 0.56] };
/** Counters are drawn for the chute within this many metres, and for other inlets within this many. */
export const CHUTE_RANGE = 45;
export const OTHER_RANGE = 25;
/** How fast a counter closes on its run's count, a second (as a share of what is left), and a swivel turns (radians a second). */
const ROLL_RATE = 12;
const SWIVEL_RATE = 4;

const VERT = /* glsl */ `
${HEADER}
in vec3 position;
in vec2 uv;
in vec3 aPos;
in vec3 aRight;
in vec3 aUp;
in float aVal;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec2 vUv;
out float vVal;
out vec3 vN;
out vec3 vWorld;
void main() {
  vec3 world = aPos + aRight * position.x + aUp * position.y;
  vUv = uv;
  vVal = aVal;
  vN = normalize(cross(aRight, aUp));
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAG = /* glsl */ `
${HEADER}
${LIGHTING}
in vec2 vUv;
in float vVal;
in vec3 vN;
in vec3 vWorld;
out vec4 fragColor;
uniform sampler2D uDigits;
void main() {
  // the drum: digit vVal at the window's middle, the next one rolling up from below
  float t = 1.0 - (vVal + 1.0 - vUv.y) / 11.0;
  vec3 c = texture(uDigits, vec2(vUv.x, t)).rgb;
  // a window in a chocolate frame, shaded toward its top and bottom like a drum
  vec2 q = abs(vUv - 0.5) * 2.0;
  float frame = step(0.8, q.x) + step(0.84, q.y);
  c = mix(c * (1.0 - 0.35 * q.y * q.y), vec3(0.09, 0.045, 0.03), min(frame, 1.0));
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 col = c * (diffuseLight(n) * 0.85 + 0.2);
  col = applyFog(col, length(uCamPos - vWorld));
  fragColor = finalize(col);
}
`;

interface Counter {
  /** The number it rolls toward (the run's count), and the number it shows (with the rolling fraction). */
  target: number;
  shown: number;
  /** A swivel's heading (radians from +u toward +v). */
  yaw: number;
  /** Rolling now (for tests: the drums turned this frame). */
  rolling: boolean;
}

const _m = new Matrix4();

/** The drum positions of a counter showing `shown` (0..10 each, from the leftmost digit): odometer style. */
export function drumsOf(shown: number, out: number[]): number[] {
  const x = Math.max(0, shown);
  for (let k = 0; k < COUNTER_DIGITS; k++) {
    const p = 10 ** k;
    const d = Math.floor(x / p) % 10;
    let frac: number;
    if (k === 0) frac = x - Math.floor(x);
    else {
      const rem = x % p;
      frac = rem > p - 1 ? rem - (p - 1) : 0;
    }
    out[COUNTER_DIGITS - 1 - k] = d + frac;
  }
  return out;
}

export class InletCounters {
  readonly mesh: Mesh;
  private readonly geo: InstancedBufferGeometry;
  private readonly aPos: InstancedBufferAttribute;
  private readonly aRight: InstancedBufferAttribute;
  private readonly aUp: InstancedBufferAttribute;
  private readonly aVal: InstancedBufferAttribute;
  private readonly canvas: HTMLCanvasElement | null;
  private readonly tex: CanvasTexture | null;
  /** Per inlet, by its place in the rules' list (closed up as the rules close it up: `gone`), and the game they belong to. */
  private readonly per: Counter[] = [];
  private game: Sim | null = null;
  private readonly drums: number[] = new Array<number>(COUNTER_DIGITS).fill(0);
  /** The inlets drawn this frame, for tests. */
  readonly drawn: number[] = [];
  private readonly chuteFacing = passProp('chute').facing;

  constructor(shared: Record<string, IUniform>, hdr: boolean) {
    const cap = FEEDBACK_CAPS.counters * COUNTER_DIGITS;
    const base = new PlaneGeometry(DIGIT_W, DIGIT_H);
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    geo.setIndex(base.getIndex());
    const attr = (n: number): InstancedBufferAttribute => {
      const a = new InstancedBufferAttribute(new Float32Array(cap * n), n);
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    this.aPos = attr(3);
    this.aRight = attr(3);
    this.aUp = attr(3);
    this.aVal = attr(1);
    geo.setAttribute('aPos', this.aPos);
    geo.setAttribute('aRight', this.aRight);
    geo.setAttribute('aUp', this.aUp);
    geo.setAttribute('aVal', this.aVal);
    geo.instanceCount = 0;
    this.geo = geo;
    this.canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.tex = this.canvas ? new CanvasTexture(this.canvas) : null;
    if (this.tex) {
      this.tex.colorSpace = SRGBColorSpace;
      this.tex.minFilter = LinearFilter;
      this.tex.generateMipmaps = false;
    }
    this.redraw();
    const mat = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { ...shared, uDigits: { value: this.tex } },
      side: DoubleSide,
      defines: hdr ? { HDR_TARGET: 1 } : {},
    });
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }

  /** The digits, drawn again in the display face once the fonts are in (renderer.redrawSigns). */
  redraw(): void {
    const c = this.canvas;
    if (!c || !this.tex) return;
    const w = 48;
    const h = 64;
    c.width = w;
    c.height = h * 11;
    const g = c.getContext('2d');
    if (!g) return;
    g.fillStyle = '#FFF1C9';
    g.fillRect(0, 0, w, h * 11);
    g.fillStyle = '#3B2218';
    g.font = `800 ${Math.round(h * 0.78)}px ${FONT_DISPLAY}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i <= 10; i++) g.fillText(String(i % 10), w / 2, h * i + h * 0.54);
    this.tex.needsUpdate = true;
  }

  /** The counters of `sim`'s game: another game (a new shift, a save loaded) starts with none, every one at 0. */
  private of(sim: Sim): Counter[] {
    if (sim !== this.game) {
      this.game = sim;
      this.per.length = 0;
    }
    return this.per;
  }

  private at(sim: Sim, i: number): Counter {
    const per = this.of(sim);
    while (per.length <= i) per.push({ target: 0, shown: 0, yaw: 0, rolling: false });
    return per[i];
  }

  /** A run starts at inlet `i` (a pour or an unload): its counter starts again from 0. */
  start(sim: Sim, i: number): void {
    const c = this.at(sim, i);
    c.target = 0;
    c.shown = 0;
  }

  /** A run at inlet `i` ended with `n` sprinkles: the counter rolls to that and holds it. */
  end(sim: Sim, i: number, n: number): void {
    this.at(sim, i).target = n;
  }

  /**
   * Inlet `i` (a tube inlet or a post) was picked up: the rules took it out of their list, and each one after it
   * moved down a place. Its counter goes, and each one after it moves down with its inlet, so the place at the end
   * is free for one put down later, which starts at 0. A run into it ended before (its end names the same place).
   */
  gone(sim: Sim, i: number): void {
    const per = this.of(sim);
    if (i < per.length) per.splice(i, 1);
  }

  /** What inlet `i`'s counter shows and is rolling toward, for tests. */
  peek(i: number): { shown: number; target: number; rolling: boolean } {
    const c = this.per[i];
    return c ? { shown: c.shown, target: c.target, rolling: c.rolling } : { shown: 0, target: 0, rolling: false };
  }

  update(sim: Sim, u: number, v: number, dt: number): void {
    const s = sim.s;
    const inl = s.inlets;
    const per = this.of(sim);
    // the runs going on now
    if (s.pourInlet >= 0) this.at(sim, s.pourInlet).target = s.pourRunN;
    if (s.unloadInlet >= 0) this.at(sim, s.unloadInlet).target = s.unloadRunN;
    for (let i = 0; i < per.length && i < inl.length; i++) {
      const c = per[i];
      const before = c.shown;
      c.shown = c.target - (c.target - c.shown) * Math.exp(-dt * ROLL_RATE);
      if (Math.abs(c.target - c.shown) < 0.02) c.shown = c.target;
      c.rolling = c.shown !== before;
    }
    // which to draw: the chute, then the nearest others in range
    const drawn = this.drawn;
    let nd = 0;
    for (let i = 0; i < inl.length; i++) {
      if (inl[i].kind === 0 && surfDist(u, v, inl[i].u, inl[i].v) <= CHUTE_RANGE) drawn[nd++] = i;
    }
    while (nd < FEEDBACK_CAPS.counters) {
      let best = -1;
      let bestD = OTHER_RANGE;
      for (let i = 0; i < inl.length; i++) {
        if (inl[i].kind === 0) continue;
        let taken = false;
        for (let k = 0; k < nd; k++) if (drawn[k] === i) taken = true;
        if (taken) continue;
        const d = surfDist(u, v, inl[i].u, inl[i].v);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best < 0) break;
      drawn[nd++] = best;
    }
    if (drawn.length !== nd) drawn.length = nd;
    let n = 0;
    const P = this.aPos.array as Float32Array;
    const R = this.aRight.array as Float32Array;
    const U = this.aUp.array as Float32Array;
    const V = this.aVal.array as Float32Array;
    for (let k = 0; k < nd; k++) {
      const i = drawn[k];
      const it = inl[i];
      const c = this.at(sim, i);
      const face = it.kind === 0 ? CHUTE_FACE : (SWIVEL[it.kind] ?? SWIVEL[1]);
      const out = face[0];
      const up = face[1];
      let facing: number;
      if (it.kind === 0) {
        facing = this.chuteFacing;
      } else {
        // turned toward the player, easing round
        const want = Math.atan2((v - it.v) * R_TUBE, wrapPi(u - it.u) * ringAt(it.v));
        const d = wrapPi(want - c.yaw);
        c.yaw += Math.sign(d) * Math.min(Math.abs(d), SWIVEL_RATE * dt);
        facing = c.yaw;
      }
      const m = standAt(it.u, it.v, facing, _m).elements;
      // the face: out along the model's x, digits along its y (left to right as seen from in front), up its z
      const fx = m[0];
      const fy = m[1];
      const fz = m[2];
      const yx = m[4];
      const yy = m[5];
      const yz = m[6];
      const zx = m[8];
      const zy = m[9];
      const zz = m[10];
      const ox = m[12] + fx * out + zx * up;
      const oy = m[13] + fy * out + zy * up;
      const oz = m[14] + fz * out + zz * up;
      drumsOf(c.shown, this.drums);
      for (let j = 0; j < COUNTER_DIGITS; j++) {
        const along = (j - (COUNTER_DIGITS - 1) / 2) * DIGIT_W;
        P[n * 3] = ox + yx * along;
        P[n * 3 + 1] = oy + yy * along;
        P[n * 3 + 2] = oz + yz * along;
        R[n * 3] = yx;
        R[n * 3 + 1] = yy;
        R[n * 3 + 2] = yz;
        U[n * 3] = zx;
        U[n * 3 + 1] = zy;
        U[n * 3 + 2] = zz;
        V[n] = this.drums[j];
        n++;
      }
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.aPos.needsUpdate = true;
      this.aRight.needsUpdate = true;
      this.aUp.needsUpdate = true;
      this.aVal.needsUpdate = true;
    }
  }
}
