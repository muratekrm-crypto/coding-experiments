import { Buffer, BufferUsage, Geometry, Shader } from 'pixi.js';
import { type InkBatch, noise1, noiseTexture, PrintMesh } from '../ink.ts';
import { INK, mix, PAPER, rgb, SUNFLOWER, TOMATO } from '../palette.ts';
import { clamp01, outBack, outCubic, smooth } from './ease.ts';

const SPIKES = 17;
const N = SPIKES * 2;

/** The ink star of an explosion: it jumps open, tears from the inside and flies apart. Redrawn 12 times a second, as by hand. */
export class InkStar {
  private x = 0;
  private y = 0;
  private rx = 1;
  private ry = 1;
  private age = Infinity;
  private seed = 1;
  private calm = false;
  private readonly rim = new Float32Array(N);
  private readonly hole = new Float32Array(N);
  private readonly turn = new Float32Array(N);

  get on(): boolean {
    return this.age < 0.62;
  }

  /** `calm`: without the inverted first pictures. */
  fire(x: number, y: number, rx: number, ry: number, seed: number, calm: boolean): void {
    Object.assign(this, { x, y, rx, ry, seed, calm, age: 0 });
  }

  update(dt: number): void {
    this.age += dt;
  }

  stop(): void {
    this.age = Infinity;
  }

  draw(b: InkBatch): void {
    if (!this.on) return;
    const t = this.age;
    const redraw = Math.floor(t * 12);
    const open = outBack(clamp01((t + 0.012) / 0.1), 2.2) * (1 + 0.16 * outCubic(clamp01((t - 0.08) / 0.5)));
    const torn = smooth((t - 0.13) / 0.42) * 1.2;
    for (let i = 0; i < N; i++) {
      const tip = i % 2 === 0;
      const j = noise1(i * 1.37 + 0.3, this.seed) * 0.17 + noise1(i * 2.1 + redraw * 7.7, this.seed + 1) * 0.05;
      this.turn[i] = ((i + 0.5 * noise1(i * 1.9, this.seed + 2)) / N) * Math.PI * 2 + 0.1;
      this.rim[i] = (tip ? 1 + j * 1.3 : 0.63 + j * 0.6) * open;
      // The tear has its own points, half a step off, so that what is left are separate flakes.
      this.hole[i] = torn * (tip ? 0.82 : 1) * (0.96 + 0.4 * noise1(i * 0.83 + 5, this.seed + 3));
    }
    const line = 13 * (1 - 0.35 * clamp01(t / 0.6));
    if (!this.calm && t < 0.034) {
      // Impact: ink where there will be light.
      this.band(b, 1.18, 0, INK, 0, 0);
      this.band(b, 0.62, 0, PAPER, 0, 0);
      return;
    }
    this.band(b, 1, line, INK, line, 0);
    this.band(b, 1, 0, TOMATO, 0, 0.55);
    this.band(b, 0.8, 0, SUNFLOWER, 0, 0.35);
    this.band(b, 0.56, 0, mix(PAPER, SUNFLOWER, 0.12), 0, 0);
  }

  /** The part of the star between the tear and `k` of its rim. */
  private band(b: InkBatch, k: number, grow: number, color: number, into: number, tone: number): void {
    let first = -1;
    let last = -1;
    const mean = (this.rx + this.ry) / 2;
    for (let i = 0; i <= N; i++) {
      const j = i % N;
      const c = Math.cos(this.turn[j]!);
      const s = Math.sin(this.turn[j]!);
      const o = this.rim[j]! * k + (grow * (j % 2 ? 1 : 1.9)) / mean;
      const h = Math.max(0, Math.min(o, this.hole[j]! - into / mean));
      const q = b.corner(this.x + c * h * this.rx, this.y + s * h * this.ry, 0, 0, 0, 0, 4, color, 1, 0, tone * h * 0.4, 0);
      b.corner(this.x + c * o * this.rx, this.y + s * o * this.ry, 0, 0, 0, 0, 4, color, 1, 0, tone * (0.5 + 0.5 * s) * o, 0);
      if (first < 0) first = q;
      if (last >= 0) {
        b.tri(last, last + 1, q);
        b.tri(last + 1, q + 1, q);
      }
      last = q;
    }
  }
}

/** The ring of pressure: brush marks on an ellipse that runs outwards. */
export class InkRing {
  private x = 0;
  private y = 0;
  private r = 1;
  private flat = 1;
  private age = Infinity;
  private life = 0.5;
  private seed = 1;
  private readonly pts = new Float32Array(16);
  private readonly wide = new Float32Array(8);
  private readonly fat = new Float32Array(8);

  get on(): boolean {
    return this.age >= 0 && this.age < this.life;
  }
  fire(x: number, y: number, r: number, flat: number, life: number, seed: number): void {
    Object.assign(this, { x, y, r, flat, life, seed, age: -0.06 });
  }
  update(dt: number): void {
    this.age += dt;
  }
  stop(): void {
    this.age = Infinity;
  }

  draw(b: InkBatch): void {
    if (!this.on) return;
    const t = this.age / this.life;
    const r = this.r * (0.22 + 0.78 * outCubic(t));
    const w = this.r * 0.026 * (1 - t) ** 0.8;
    const marks = 7;
    for (let pass = 0; pass < 2; pass++) {
      for (let m = 0; m < marks; m++) {
        // The ring breaks up as it runs.
        const from = (m + 0.3 * noise1(m * 1.7, this.seed)) / marks;
        const long = (0.9 - 0.5 * t + 0.16 * noise1(m * 2.3 + 1, this.seed)) / marks;
        for (let i = 0; i < 8; i++) {
          const u = i / 7;
          const a = (from + long * u) * Math.PI * 2;
          this.pts[i * 2] = this.x + Math.cos(a) * r;
          this.pts[i * 2 + 1] = this.y + Math.sin(a) * r * this.flat;
          const k = w * Math.sqrt(Math.max(0, Math.sin(u * Math.PI))) * (0.8 + 0.4 * noise1(m * 3.1 + u * 2, this.seed + 1));
          this.wide[i] = k;
          this.fat[i] = k + 5 * (1 - t);
        }
        b.ribbon(this.pts, pass ? this.wide : this.fat, pass ? PAPER : INK);
      }
    }
  }
}

const WASH_VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vHere;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uArea;
void main() {
  vHere = uArea.xy + aPosition * uArea.zw;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(vHere, 1.0)).xy, 0.0, 1.0);
}
`;
const WASH_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vHere;
out vec4 finalColor;
uniform sampler2D uNoise;
uniform vec4 uWash;  // colour, how much is left
uniform vec4 uFrom;  // middle, reach
void main() {
  // The colour leaves as halftone does: the sheet breaks into dots, the dots shrink, first around the middle.
  float far = length(vHere - uFrom.xy) / uFrom.z;
  float a = clamp(uWash.a * 1.7 - 0.7 * (1.0 - clamp(far, 0.0, 1.0)), 0.0, 1.0);
  vec2 g = mat2(0.9131, -0.4078, 0.4078, 0.9131) * vHere / 38.0;
  float d = length(fract(g) - 0.5) + (texture(uNoise, vHere / 256.0).r - 0.5) * 0.07;
  float aa = fwidth(g.x) + fwidth(g.y);
  float r = 0.78 * sqrt(a);
  float k = smoothstep(r + aa * 0.5, r - aa * 0.5, d) * step(0.004, a);
  finalColor = vec4(uWash.rgb, 1.0) * k;
}
`;

/** A flash of flat colour over the whole picture that falls apart into dots. One draw call, and only while it lasts. */
export class Wash {
  readonly view: PrintMesh;
  private readonly shader: Shader;
  private readonly wash = new Float32Array(4);
  private readonly from = new Float32Array(4);
  private readonly area = new Float32Array(4);
  private age = Infinity;
  private hold = 0;
  private out = 1;
  private since = Infinity;

  constructor() {
    const corners = new Buffer({ data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
    const index = new Buffer({ data: new Uint32Array([0, 1, 2, 1, 3, 2]), usage: BufferUsage.INDEX | BufferUsage.COPY_DST });
    const geometry = new Geometry({ attributes: { aPosition: { buffer: corners, format: 'float32x2', stride: 8, offset: 0 } }, indexBuffer: index });
    this.shader = Shader.from({
      gl: { vertex: WASH_VERTEX, fragment: WASH_FRAGMENT, name: 'fx-wash' },
      resources: {
        uNoise: noiseTexture(),
        washUniforms: { uWash: { value: this.wash, type: 'vec4<f32>' }, uFrom: { value: this.from, type: 'vec4<f32>' }, uArea: { value: this.area, type: 'vec4<f32>' } },
      },
    });
    this.view = new PrintMesh({ geometry, shader: this.shader, label: 'fx wash' });
    this.view.visible = false;
  }

  /** Never more than two in a second, whatever is asked: refused ones return false. */
  fire(color: number, x: number, y: number, hold: number, out: number): boolean {
    if (this.since < 0.5) return false;
    const c = rgb(color);
    this.wash.set(c);
    this.from.set([x, y, 1100, 0]);
    this.hold = hold;
    this.out = out;
    this.age = this.since = 0;
    return true;
  }
  stop(): void {
    this.age = Infinity;
    this.view.visible = false;
  }

  update(dt: number, visible: { x: number; y: number; width: number; height: number }): void {
    this.since += dt;
    this.age += dt;
    const left = 1 - clamp01((this.age - this.hold) / this.out);
    this.view.visible = left > 0;
    if (left <= 0) return;
    this.wash[3] = left;
    this.area.set([visible.x - 40, visible.y - 40, visible.width + 80, visible.height + 80]);
    this.view.area.set(visible.x - 40, visible.y - 40, visible.x + visible.width + 40, visible.y + visible.height + 40);
    const u = this.shader.resources.washUniforms;
    u.uniforms.uWash = this.wash;
    u.uniforms.uFrom = this.from;
    u.uniforms.uArea = this.area;
  }

  destroy(): void {
    const { geometry } = this.view;
    this.view.destroy();
    geometry.destroy(true);
    this.shader.destroy();
  }
}
