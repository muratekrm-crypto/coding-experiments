/**
 * The hot street poster (design §8), as tools. Everything that is drawn goes through this file, so that people, bus, hand,
 * street and signs look printed on one press:
 *
 *  - a brush: aubergine lines of uneven width, heavier on the side away from the light;
 *  - colour plates a touch out of register: the fill slips by REG and leaves a sliver of paper along the ink;
 *  - one tone plate: shade is halftone dots, overprinted in a rosy tomato, never grey;
 *  - paper grain and flecks where the screen did not print; a slow "boil" of the line, off when `boil` is 0.
 *
 * Two ways to use it. `Painter` draws finished pictures on a 2D canvas (scenery, bus, signs). `GLSL_PRINT` does the same
 * in a shader for things that change colour or shape every frame (people).
 */
import { Bounds, Buffer, BufferImageSource, BufferUsage, Geometry, Mesh, Shader, Texture, type TextureSource } from 'pixi.js';
import { dry } from '../engine/strips.ts';
import { css, INK, mix, PAPER, rgb, TOMATO } from './palette.ts';

/** How far the colour plates slip against the ink, in design units. */
export const REG = { x: 3.4, y: 2.6 } as const;
/** Unit vector pointing to the light: high, from the left. */
export const LIGHT = { x: -0.5, y: -0.866 } as const;
/** Distance between halftone dots, in design units, and the angle of the screen. */
export const DOT_PITCH = 7.5;
export const DOT_ANGLE = 0.42;
/** The tone plate: what overprinting it does to a colour is a multiplication. */
const TONE_PLATE = mix(PAPER, TOMATO, 0.62);

/** A colour with the tone plate printed over it. `k` = 1 is full strength. */
export function toned(color: number, k = 1): number {
  const c = rgb(color);
  const t = rgb(TONE_PLATE);
  let out = 0;
  for (let i = 0; i < 3; i++) out = (out << 8) | Math.round(255 * c[i]! * (1 - k + k * t[i]!));
  return out;
}

// ---------------------------------------------------------------------------------------------------------------- shapes

/** x0, y0, x1, y1, … A smooth curve runs through all points. A point given twice in a row is a sharp corner. */
export type Pts = readonly number[];

export function ell(cx: number, cy: number, rx: number, ry = rx, rot = 0, n = 14): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push(cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot));
  }
  return out;
}

/** An arc from angle a0 to a1 (radians, clockwise on screen). */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 9): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    out.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return out;
}

/** Straight lines with sharp corners. */
export function poly(...p: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < p.length; i += 2) out.push(p[i]!, p[i + 1]!, p[i]!, p[i + 1]!);
  return out;
}

/** A rectangle with round corners and very slightly bowed sides, as a hand draws it. */
export function rrect(x: number, y: number, w: number, h: number, r: number, bow = 0.01): number[] {
  const k = r * 0.3;
  const b = bow * Math.min(w, h);
  return [
    x + r, y, x + w / 2, y - b, x + w - r, y, x + w - k, y + k, x + w, y + r, x + w + b, y + h / 2, x + w, y + h - r,
    x + w - k, y + h - k, x + w - r, y + h, x + w / 2, y + h + b, x + r, y + h, x + k, y + h - k, x, y + h - r, x - b, y + h / 2,
    x, y + r, x + k, y + k,
  ];
}

/** Move, turn, scale: for placing a shape drawn around the origin. */
export function put(p: Pts, x: number, y: number, rot = 0, sx = 1, sy = sx): number[] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out: number[] = [];
  for (let i = 0; i < p.length; i += 2) {
    const px = p[i]! * sx;
    const py = p[i + 1]! * sy;
    out.push(x + px * c - py * s, y + px * s + py * c);
  }
  return out;
}

export function flipX(p: Pts, axis = 0): number[] {
  return p.map((v, i) => (i % 2 ? v : 2 * axis - v));
}

/** The curve itself: Catmull-Rom through the points, `per` samples from one to the next. */
export function curve(p: Pts, closed: boolean, per = 10): number[] {
  const n = p.length / 2;
  const out: number[] = [];
  const at = (i: number): number => (closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i)));
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const x1 = p[b * 2]!;
    const y1 = p[b * 2 + 1]!;
    const x2 = p[c * 2]!;
    const y2 = p[c * 2 + 1]!;
    if (x1 === x2 && y1 === y2) continue;
    const tx1 = (x2 - p[a * 2]!) / 2;
    const ty1 = (y2 - p[a * 2 + 1]!) / 2;
    const tx2 = (p[d * 2]! - x1) / 2;
    const ty2 = (p[d * 2 + 1]! - y1) / 2;
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const h1 = 2 * t3 - 3 * t2 + 1;
      const h2 = t3 - 2 * t2 + t;
      const h3 = -2 * t3 + 3 * t2;
      const h4 = t3 - t2;
      out.push(h1 * x1 + h2 * tx1 + h3 * x2 + h4 * tx2, h1 * y1 + h2 * ty1 + h3 * y2 + h4 * ty2);
    }
  }
  if (!closed) out.push(p[n * 2 - 2]!, p[n * 2 - 1]!);
  return out;
}

export function pathOf(p: Pts, closed = true): Path2D {
  const c = curve(p, closed);
  const path = new Path2D();
  for (let i = 0; i < c.length; i += 2) i ? path.lineTo(c[i]!, c[i + 1]!) : path.moveTo(c[i]!, c[i + 1]!);
  if (closed) path.closePath();
  return path;
}

// ----------------------------------------------------------------------------------------------------------------- brush

/** Smooth noise along a line, -1..1. */
export function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const h = (n: number): number => {
    let v = Math.imul(n ^ Math.imul(seed | 0, 0x27d4eb2d), 0x85ebca6b);
    v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35);
    return ((v ^ (v >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return h(i) * (1 - u) + h(i + 1) * u;
}

export interface Brush {
  /** Full width of the line. */
  w: number;
  closed?: boolean;
  /** Width at the two ends as a part of `w`. A pen that lands and lifts: [0.4, 0.2]. Default: none for closed lines. */
  ends?: readonly [number, number];
  /** How much the width wanders, 0..1. */
  uneven?: number;
  /** Extra weight on the side away from the light, 0..1. Closed shapes must run clockwise. */
  press?: number;
  seed?: number;
}

/** The inked line as one path: fill it. */
export function brushPath(p: Pts, o: Brush): Path2D {
  const { w, closed = false, uneven = 0.2, press = closed ? 0.28 : 0, seed = 1 } = o;
  const ends = closed ? null : (o.ends ?? [0.55, 0.45]);
  const raw = curve(p, closed, 12);
  if (closed) raw.push(raw[0]!, raw[1]!);
  // Even spacing, so that the width does not depend on how the points were set. Only ever measured by the line itself: some
  // pictures are drawn in pixels, and some in heads.
  const gap = w * 0.28;
  const s: number[] = [raw[0]!, raw[1]!];
  let left = gap;
  let total = 0;
  for (let i = 2; i < raw.length; i += 2) {
    let x0 = raw[i - 2]!;
    let y0 = raw[i - 1]!;
    const x1 = raw[i]!;
    const y1 = raw[i + 1]!;
    let d = Math.hypot(x1 - x0, y1 - y0);
    total += d;
    while (d >= left && d > 0) {
      x0 += ((x1 - x0) * left) / d;
      y0 += ((y1 - y0) * left) / d;
      d -= left;
      left = gap;
      s.push(x0, y0);
    }
    left -= d;
  }
  const n = s.length / 2;
  const path = new Path2D();
  // A strip of quads that share their corners, and a disc wherever the line begins, ends or turns sharply. A disc at every place
  // would look the same and take four times as long, and all the pictures of the game are waiting.
  let [ax, ay, bx, by] = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const x = s[i * 2]!;
    const y = s[i * 2 + 1]!;
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const [ix, iy] = [x - s[a * 2]!, y - s[a * 2 + 1]!];
    const [ox, oy] = [s[b * 2]! - x, s[b * 2 + 1]! - y];
    const [tx, ty] = [ix + ox, iy + oy];
    const len = Math.hypot(tx, ty) || 1;
    const dist = i * gap;
    let r = 0.5 * w * (1 + uneven * noise1(dist / (w * 5), seed));
    if (press) r *= 1 - press * ((ty / len) * LIGHT.x - (tx / len) * LIGHT.y);
    if (ends) {
      const reach = Math.min(total * 0.45, w * 6);
      const e0 = Math.min(1, dist / reach);
      const e1 = Math.min(1, Math.max(0, total - dist) / reach);
      r *= (ends[0] + (1 - ends[0]) * Math.sqrt(e0)) * (ends[1] + (1 - ends[1]) * Math.sqrt(e1));
    }
    const [ux, uy] = [(-ty / len) * r, (tx / len) * r];
    if (i) {
      path.moveTo(ax, ay);
      path.lineTo(bx, by);
      path.lineTo(x - ux, y - uy);
      path.lineTo(x + ux, y + uy);
      path.closePath();
    }
    [ax, ay, bx, by] = [x + ux, y + uy, x - ux, y - uy];
    if (i === 0 || i === n - 1 || ix * ox + iy * oy < 0.96 * Math.hypot(ix, iy) * Math.hypot(ox, oy)) {
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  return path;
}

// --------------------------------------------------------------------------------------------------------------- painter

export interface FillOpts {
  /** Slip of this plate, in units of REG. Default 1; 0 = in register. */
  slip?: number;
  /** Colour of the sliver that shows where the plate slipped. null = nothing. Default PAPER. */
  under?: number | null;
}

/**
 * Paints finished pictures in the style on a 2D canvas. Units are design units; `scale` is canvas pixels per unit.
 * Order as on the press: fills and tones first, then ink. `solid()` does all three for the usual case.
 */
export class Painter {
  private seed = 7;

  constructor(
    readonly g: CanvasRenderingContext2D,
    readonly scale = 1,
  ) {}

  /** Flat colour, out of register. */
  fill(shape: Pts, color: number, o: FillOpts = {}): this {
    const { slip = 1, under = PAPER } = o;
    const g = this.g;
    const path = pathOf(shape);
    if (slip !== 0 && under !== null) {
      g.fillStyle = css(under);
      g.fill(path);
    }
    g.save();
    // Clip to a slightly larger shape: colour may bleed over the line, but only by the slip.
    g.translate(REG.x * slip, REG.y * slip);
    g.fillStyle = css(color);
    g.fill(path);
    g.restore();
    return this;
  }

  /** Halftone inside `shape`. `amount(x, y)` 0..1 gives the size of the dots. */
  tone(shape: Pts, color: number, amount: (x: number, y: number) => number, o: { pitch?: number; slip?: number } = {}): this {
    const { pitch = DOT_PITCH, slip = 1 } = o;
    const g = this.g;
    const c = curve(shape, true, 6);
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < c.length; i += 2) {
      x0 = Math.min(x0, c[i]!);
      x1 = Math.max(x1, c[i]!);
      y0 = Math.min(y0, c[i + 1]!);
      y1 = Math.max(y1, c[i + 1]!);
    }
    g.save();
    g.translate(REG.x * slip, REG.y * slip);
    g.clip(pathOf(shape));
    g.fillStyle = css(color);
    const cos = Math.cos(DOT_ANGLE);
    const sin = Math.sin(DOT_ANGLE);
    const reach = Math.hypot(x1 - x0, y1 - y0) / 2 + pitch;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const n = Math.ceil(reach / pitch);
    g.beginPath();
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const x = cx + (i * cos - j * sin) * pitch;
        const y = cy + (i * sin + j * cos) * pitch;
        if (x < x0 - pitch || x > x1 + pitch || y < y0 - pitch || y > y1 + pitch) continue;
        const a = Math.max(0, Math.min(1, amount(x, y)));
        if (a < 0.03) continue;
        const r = pitch * 0.72 * Math.sqrt(a);
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    g.fill();
    g.restore();
    return this;
  }

  /** An ink line. */
  line(p: Pts, w: number, o: Omit<Brush, 'w'> & { color?: number } = {}): this {
    this.g.fillStyle = css(o.color ?? INK);
    this.g.fill(brushPath(p, { seed: this.seed++, ...o, w }));
    return this;
  }

  /** Solid ink. */
  blot(shape: Pts, color = INK): this {
    this.g.fillStyle = css(color);
    this.g.fill(pathOf(shape));
    return this;
  }

  /** Fill, shade on the side away from the light, outline: the normal way to draw a thing. */
  solid(shape: Pts, color: number, w: number, o: FillOpts & { shade?: number; toneColor?: number } = {}): this {
    this.fill(shape, color, o);
    const shade = o.shade ?? 0.55;
    if (shade > 0) this.tone(shape, o.toneColor ?? toned(color), away(shape, shade));
    return this.line(shape, w, { closed: true });
  }

  /** Text in one of our two fonts, painted like the rest: colour out of register over an ink shadow or outline. */
  text(s: string, x: number, y: number, size: number, color: number, o: { font?: string; outline?: number; shadow?: number; slip?: number; align?: CanvasTextAlign } = {}): this {
    const g = this.g;
    g.save();
    g.font = `400 ${size}px "${o.font ?? 'Tabela Display'}"`;
    g.textAlign = o.align ?? 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    if (o.shadow) {
      g.fillStyle = css(INK);
      const n = Math.max(1, Math.ceil(o.shadow * this.scale));
      for (let i = 1; i <= n; i++) g.fillText(s, x + (o.shadow * i) / n, y + (o.shadow * i) / n);
    }
    if (o.outline) {
      g.strokeStyle = css(INK);
      g.lineWidth = o.outline * 2;
      g.strokeText(s, x, y);
    }
    g.fillStyle = css(color);
    g.fillText(s, x + REG.x * (o.slip ?? 0), y + REG.y * (o.slip ?? 0));
    g.restore();
    return this;
  }

  /** Paper flecks over what is already painted, inside the given box: where the screen did not print. */
  flecks(x: number, y: number, w: number, h: number, density = 1, color = PAPER): this {
    const g = this.g;
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = css(color);
    g.beginPath();
    const n = Math.round((w * h * density) / 900);
    for (let i = 0; i < n; i++) {
      const a = noise1(i * 1.7 + 0.31, 11) * 0.5 + 0.5;
      const b = noise1(i * 2.3 + 0.77, 23) * 0.5 + 0.5;
      const r = 0.25 + 0.75 * Math.pow(noise1(i * 3.1 + 0.5, 5) * 0.5 + 0.5, 4);
      const px = x + a * w;
      const py = y + b * h;
      g.moveTo(px + r, py);
      g.ellipse(px, py, r, r * 0.8, a * 6, 0, Math.PI * 2);
    }
    g.globalAlpha = 0.5;
    g.fill();
    g.restore();
    return this;
  }
}

/** Shade amount for `Painter.tone`: grows from the middle of a shape to its side away from the light. */
export function away(shape: Pts, strength = 0.6): (x: number, y: number) => number {
  let [lo, hi] = [Infinity, -Infinity];
  for (let i = 0; i < shape.length; i += 2) {
    const d = -(shape[i]! * LIGHT.x + shape[i + 1]! * LIGHT.y);
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  const span = hi - lo || 1;
  return (x, y) => {
    const t = (-(x * LIGHT.x + y * LIGHT.y) - lo) / span;
    return strength * Math.max(0, (t - 0.5) / 0.5);
  };
}

/** A canvas of w × h units with a Painter whose origin is (ox, oy). */
export function sheet(w: number, h: number, scale: number, ox = 0, oy = 0): { canvas: HTMLCanvasElement; p: Painter } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(ox, oy);
  return { canvas, p: new Painter(g, scale) };
}

// -------------------------------------------------------------------------------------------------------------- shaders

/**
 * Tiling noise, 256 × 256: r = fine grain, g and b = soft hills (for wobble), a = rare flecks.
 * Sample it at design units / 256. One texture for the whole game.
 */
let noiseSource: BufferImageSource | null = null;
export function noiseTexture(): BufferImageSource {
  if (noiseSource) return noiseSource;
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  const rnd = (x: number, y: number, s: number): number => {
    let v = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca77) ^ Math.imul(s + 1, 0xc2b2ae3d);
    v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
    v = Math.imul(v ^ (v >>> 12), 0x297a2d39);
    return ((v ^ (v >>> 15)) >>> 0) / 4294967296;
  };
  const hills = (x: number, y: number, cell: number, s: number): number => {
    const m = n / cell;
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    const u = smooth(x / cell - gx);
    const v = smooth(y / cell - gy);
    const at = (i: number, j: number): number => rnd((gx + i) % m, (gy + j) % m, s);
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      data[i] = 255 * (0.3 * rnd(x, y, 1) + 0.42 * hills(x, y, 4, 2) + 0.28 * hills(x, y, 8, 3));
      data[i + 1] = 255 * (0.7 * hills(x, y, 32, 4) + 0.3 * hills(x, y, 16, 5));
      data[i + 2] = 255 * (0.7 * hills(x, y, 32, 6) + 0.3 * hills(x, y, 16, 7));
      const f = hills(x, y, 4, 8) * 0.72 + hills(x, y, 32, 9) * 0.28;
      data[i + 3] = 255 * Math.max(0, Math.min(1, (f - 0.7) / 0.1));
    }
  }
  noiseSource = new BufferImageSource({
    resource: data, width: n, height: n, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha',
    addressMode: 'repeat', scaleMode: 'linear', autoGenerateMipmaps: true,
  });
  return noiseSource;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

const glsl3 = (c: number): string => `vec3(${rgb(c).map((v) => v.toFixed(4)).join(', ')})`;

/** The press, for fragment shaders. Needs `uniform sampler2D uNoise`. All positions are in design units. */
export const GLSL_PRINT = /* glsl */ `
const vec3 cInk = ${glsl3(INK)};
const vec3 cPaper = ${glsl3(PAPER)};
const vec3 cTone = ${glsl3(TONE_PLATE)};

// Edge of a plate: v is a soft coverage from an atlas, k = texels per pixel, rough moves the edge as dry ink does.
float plate(float v, float k, float rough) {
  float w = clamp(k * 0.16, 0.10, 0.5);
  return smoothstep(0.5 - w, 0.5 + w, v + rough * (1.0 - w * 1.4));
}

// Halftone: 1 inside a dot. amount 0..1; p in design units. Turns into an even tint when the dots get too small to see.
float halftone(vec2 p, float amount) {
  vec2 g = mat2(${Math.cos(DOT_ANGLE).toFixed(4)}, ${(-Math.sin(DOT_ANGLE)).toFixed(4)}, ${Math.sin(DOT_ANGLE).toFixed(4)}, ${Math.cos(DOT_ANGLE).toFixed(4)}) * p / ${DOT_PITCH.toFixed(2)};
  float aa = max(length(vec2(dFdx(g.x), dFdy(g.x))), 1e-4);
  float r = 0.72 * sqrt(clamp(amount, 0.0, 1.0));
  float d = length(fract(g) - 0.5);
  float dot_ = smoothstep(r + aa * 0.75, r - aa * 0.75, d) * step(0.03, amount);
  return mix(dot_, amount, smoothstep(0.30, 0.55, aa));
}

vec3 overprint(vec3 c, float k) { return c * mix(vec3(1.0), cTone, k); }

// Where to look up the noise for a place: turned, so that its grid does not show.
vec2 grainAt(vec2 p) { return mat2(0.829, -0.559, 0.559, 0.829) * p * 0.0052; }

// Paper showing through flat colour. n = the noise texel at this place.
vec3 grain(vec3 c, vec4 n) {
  c = mix(c, cPaper, n.a * 0.42);
  return c * (1.0 + (n.r - 0.5) * 0.10);
}
`;

/** An open eye, for people and for the bus. Needs GLSL_PRINT. */
export const GLSL_EYE = /* glsl */ `
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

// e: place, the eyeball is the unit circle and the inner corner is on the left. lids: upper and lower, 0 open .. 1 shut.
// look, pr: place and size of the pupil. slant > 0: upper lid falls inwards, angry. lw: width of the line in eyeballs.
vec4 openEye(vec2 e, vec2 lids, vec2 look, float pr, float slant, float lw, vec3 lidColor, float seed, float bag, float lash, vec2 here, float rough) {
  float ang = atan(e.y, e.x);
  float shape = 1.0 + 0.045 * sin(ang * 2.0 + seed * 5.0) + 0.03 * sin(ang * 3.0 - seed * 9.0);
  float r = length(e) / shape;
  float aa = max(length(vec2(dFdx(e.y), dFdy(e.y))), 1e-4) * 0.75;
  float inside = smoothstep(1.0 + aa, 1.0 - aa, r);
  float bow = 1.0 - e.x * e.x;
  float top = mix(-1.12, 1.0, lids.x) + slant * e.x * -1.0 - 0.16 * (1.0 - 2.0 * lids.x) * bow;
  float low = mix(1.12, -1.0, lids.y) - 0.22 * bow * lids.y;
  vec3 col = cPaper;
  vec2 pu = (e - look) / vec2(0.86, 1.0);
  float pupil = smoothstep(pr + aa, pr - aa, length(pu));
  pupil *= 1.0 - smoothstep(0.30 * pr + aa, 0.30 * pr - aa, length(pu + vec2(0.34, 0.38) * pr)) * step(0.2, pr);
  col = mix(col, cInk, pupil);
  float lid = max(smoothstep(top + aa, top - aa, e.y), smoothstep(low - aa, low + aa, e.y));
  col = mix(col, mix(lidColor, overprint(lidColor, 0.95), halftone(here, 0.42 * smoothstep(1.0, -1.0, e.y))), lid);
  float edge = max(
    smoothstep(lw * 0.62 + aa, lw * 0.62 - aa, abs(e.y - top)) * step(0.02, lids.x),
    smoothstep(lw * 0.42 + aa, lw * 0.42 - aa, abs(e.y - low)) * step(0.02, lids.y));
  float weight = lw * (0.44 + 0.22 * smoothstep(0.2, -0.9, e.y));
  float outline = smoothstep(weight + aa, weight - aa, abs(r - 1.0) + rough * 0.05);
  float ink = max(edge * inside, outline);
  float a = max(inside, outline);
  if (bag > 0.5) {
    float under = abs(length((e - vec2(0.0, 0.06)) / vec2(1.0, 1.06)) - 1.34);
    float b = smoothstep(lw * 0.30 + aa, lw * 0.30 - aa, under + 0.5 * lw * smoothstep(0.75, 0.2, e.y)) * step(0.35, e.y);
    ink = max(ink, b); a = max(a, b);
  }
  if (lash > 0.5) {
    float d = min(seg(e, vec2(0.93, -0.36), vec2(1.40, -0.62)), min(seg(e, vec2(0.74, -0.68), vec2(1.10, -1.08)), seg(e, vec2(0.44, -0.90), vec2(0.64, -1.36))));
    float b = smoothstep(lw * 0.34 + aa, lw * 0.34 - aa, d);
    ink = max(ink, b); a = max(a, b);
  }
  return vec4(mix(col, cInk, ink), 1.0) * a;
}
`;

/** Pictures per second of the boil: the line is redrawn this often, as on paper. */
export const BOIL_RATE = 5;

/** A mesh whose bounds are told, not measured: its vertices only get their places in the shader. */
export class PrintMesh extends Mesh<Geometry, Shader> {
  readonly area = new Bounds(0, 0, 1, 1);
  override get bounds(): Bounds {
    return this.area;
  }
  override updateBounds(): void {
    this._bounds.copyFrom(this.area);
  }
}

// ---------------------------------------------------------------------------------------------------------------- press

const BATCH_VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec4 aPlace;  // x, y, u, v
in vec4 aLocal;  // place on the thing (2), kind, colour
in vec4 aMore;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vUv;
out vec2 vL;
out vec2 vHere;
out vec4 vMore;
flat out float vKind;
flat out vec3 vCol;
void main() {
  vUv = aPlace.zw;
  vL = aLocal.xy;
  vHere = aPlace.xy;
  vMore = aMore;
  vKind = aLocal.z;
  float c = aLocal.w;
  vCol = vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPlace.xy, 1.0)).xy, 0.0, 1.0);
}
`;

const BATCH_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vHere;
in vec4 vMore;
flat in float vKind;
flat in vec3 vCol;
uniform sampler2D uAtlas;
uniform sampler2D uNoise;
uniform vec4 uPress;  // boil time, boil strength, 1 / atlas width, 1 / atlas height
uniform vec4 uPin;    // what halftone and grain sit on (2)
out vec4 finalColor;
${GLSL_PRINT}
${GLSL_EYE}
void main() {
  vec2 here = vHere - uPin.xy;
  vec4 n = texture(uNoise, grainAt(here));
  float rough = (n.r - 0.5) * 0.34;
  int kind = int(floor(vKind));
  if (kind == 0) {
    // A finished picture. x = opacity.
    vec2 wob = (texture(uNoise, (here + floor(uPress.x) * 37.0) / 220.0).gb - 0.5) * uPress.y * 2.6 * fwidth(vUv) / max(fwidth(vHere), vec2(1e-4));
    finalColor = texture(uAtlas, vUv + wob) * vMore.x;
    finalColor.rgb *= 1.0 + (n.r - 0.5) * 0.10;
    // Its colour may have left it: y = how much, z = what is left of light and dark in the pale print, and that in the colour of the corner.
    if (vMore.y > 0.0) {
      float light = dot(finalColor.rgb, vec3(0.3, 0.55, 0.15)) / max(finalColor.a, 1e-3);
      finalColor.rgb = mix(finalColor.rgb, mix(vCol, cInk, (1.0 - light) * vMore.z) * finalColor.a, vMore.y);
    }
    return;
  }
  if (kind == 1) {
    // An eye. more = lids and look; uv = pupil, slant; the fraction of the kind is the line.
    finalColor = openEye(vL, vMore.xy, vMore.zw, vUv.x, vUv.y, fract(vKind), vCol, 0.3, 0.0, 0.0, here, rough);
    return;
  }
  if (kind == 2) {
    // A ribbon or a disc: vL = offset from its middle line. more = half width, line, tone, 1 = also paper sliver.
    float d = length(vL) - vMore.x - rough * 0.8;
    float aa = max(fwidth(length(vL)), 1e-3) * 0.6;
    float a = smoothstep(aa, -aa, d);
    float ink = vMore.y > 0.0 ? smoothstep(-aa, aa, d + vMore.y) : 0.0;
    vec3 col = mix(vCol, overprint(vCol, 0.95), halftone(here, vMore.z));
    col = distance(vCol, cInk) < 0.01 ? vCol : grain(col, n);
    finalColor = vec4(mix(col, cInk, ink), 1.0) * a;
    return;
  }
  if (kind == 3) {
    // A band of sheet metal. vL.y = 0 at the inner edge .. more.x at the outer; more.y = line, more.z = tone, more.w = where the sliver of paper is, uv.x = how much of it.
    float t = vL.y, w = vMore.x, lw = vMore.y;
    float aa = max(fwidth(vL.y), 1e-3) * 0.6;
    float a = smoothstep(-aa, aa, t + lw * 0.5) * smoothstep(aa, -aa, t - w - lw * 0.5);
    float ink = max(smoothstep(lw * 0.5 + aa, lw * 0.5 - aa, abs(t) + rough), smoothstep(lw * 0.62 + aa, lw * 0.62 - aa, abs(t - w) + rough));
    vec3 col = mix(vCol, overprint(vCol, 0.95), halftone(here, vMore.z));
    // The colour plate has slipped: a sliver of paper along the lit edge.
    float slip = smoothstep(aa, -aa, abs(t - vMore.w) - 1.6) * vUv.x;
    col = mix(grain(col, n), cPaper, slip);
    finalColor = vec4(mix(col, cInk, ink), 1.0) * a;
    return;
  }
  // Flat colour with tone. more.z = tone.
  vec3 col = mix(vCol, overprint(vCol, 0.95), halftone(here, vMore.z));
  finalColor = vec4(distance(vCol, cInk) < 0.01 ? vCol : grain(col, n), 1.0) * vMore.x;
}
`;

/** Affine placement of a picture: x' = a x + c y + tx, y' = b x + d y + ty. */
export interface Place {
  x: number;
  y: number;
  rot?: number;
  sx?: number;
  sy?: number;
}

/** A picture in a batch's atlas. `box` is in design units around the picture's origin. */
export interface Pic {
  box: readonly [number, number, number, number];
  uv: readonly [number, number, number, number];
}

const FLOATS = 12;

/**
 * Things that change shape every frame, collected into one draw call: call `begin()`, draw back to front, `end()`.
 * Pictures come from one atlas; ribbons, discs, bands and eyes are drawn by the shader with the same ink.
 */
export class InkBatch {
  private readonly geometry: Geometry;
  readonly view: PrintMesh;
  boil = 1;
  /** Pictures drawn from now on lose their colour: `k` 0..1 of the way to a pale print in `color`, in which dark places stay darker by `keep`. `begin` ends it. */
  wash: { color: number; k: number; keep: number } | null = null;
  private data = new Float32Array(4096 * FLOATS);
  private idx = new Uint32Array(8192);
  private n = 0;
  private m = 0;
  private readonly buffer: Buffer;
  private readonly index: Buffer;
  private readonly press = new Float32Array(4);
  private readonly pin = new Float32Array(4);
  private readonly shader: Shader;

  constructor(atlas: TextureSource | null, label = 'ink') {
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label });
    this.index = new Buffer({ data: this.idx, usage: BufferUsage.INDEX | BufferUsage.COPY_DST, label });
    const stride = FLOATS * 4;
    this.geometry = new Geometry({
      attributes: {
        aPlace: { buffer: this.buffer, format: 'float32x4', stride, offset: 0 },
        aLocal: { buffer: this.buffer, format: 'float32x4', stride, offset: 16 },
        aMore: { buffer: this.buffer, format: 'float32x4', stride, offset: 32 },
      },
      indexBuffer: this.index,
    });
    const source = atlas ?? Texture.WHITE.source;
    this.press[2] = 1 / source.width;
    this.press[3] = 1 / source.height;
    this.shader = Shader.from({
      gl: { vertex: BATCH_VERTEX, fragment: BATCH_FRAGMENT, name: 'ink-batch' },
      resources: {
        uAtlas: source,
        uNoise: noiseTexture(),
        pressUniforms: { uPress: { value: this.press, type: 'vec4<f32>' }, uPin: { value: this.pin, type: 'vec4<f32>' } },
      },
    });
    this.view = new PrintMesh({ geometry: this.geometry, shader: this.shader, label });
  }

  /** `pinX, pinY`: halftone and grain move with this point. */
  begin(pinX = 0, pinY = 0): void {
    this.n = this.m = 0;
    this.wash = null;
    this.pin[0] = pinX;
    this.pin[1] = pinY;
  }

  end(time: number): void {
    let [x0, y0, x1, y1] = [0, 0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      const x = this.data[i * FLOATS]!;
      const y = this.data[i * FLOATS + 1]!;
      if (i === 0) [x0, y0, x1, y1] = [x, y, x, y];
      if (x < x0) x0 = x;
      else if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      else if (y > y1) y1 = y;
    }
    this.view.area.set(x0, y0, x1, y1);
    this.press[0] = Math.floor(time * BOIL_RATE) % 64;
    this.press[1] = this.boil;
    this.shader.resources.pressUniforms.uniforms.uPress = this.press;
    this.shader.resources.pressUniforms.uniforms.uPin = this.pin;
    // Only what is in use goes to the graphics card, and only that is drawn.
    this.geometry.indexCount = this.m;
    this.view.visible = this.m > 0;
    if (this.m === 0) return;
    this.buffer.update(this.n * FLOATS * 4);
    this.index.update(this.m * 4);
  }

  destroy(): void {
    // The room that it hung in may be gone already, and has taken the view along.
    this.view.destroy();
    this.geometry.destroy(true);
    this.shader.destroy();
  }

  /** One corner; returns its number for `tri`. */
  corner(x: number, y: number, u: number, v: number, lx: number, ly: number, kind: number, color: number, a: number, b: number, c: number, d: number): number {
    if ((this.n + 1) * FLOATS > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.buffer.data = this.data = bigger;
    }
    let i = this.n * FLOATS;
    const f = this.data;
    f[i++] = x;
    f[i++] = y;
    f[i++] = u;
    f[i++] = v;
    f[i++] = lx;
    f[i++] = ly;
    f[i++] = kind;
    f[i++] = color;
    f[i++] = a;
    f[i++] = b;
    f[i++] = c;
    f[i++] = d;
    return this.n++;
  }

  tri(a: number, b: number, c: number): void {
    if (this.m + 3 > this.idx.length) {
      const bigger = new Uint32Array(this.idx.length * 2);
      bigger.set(this.idx);
      this.index.data = this.idx = bigger;
    }
    this.idx[this.m++] = a;
    this.idx[this.m++] = b;
    this.idx[this.m++] = c;
  }

  private quad(a: number): void {
    this.tri(a, a + 1, a + 2);
    this.tri(a + 1, a + 3, a + 2);
  }

  /** A picture, moved, turned and scaled about its origin. */
  pic(p: Pic, at: Place, alpha = 1): void {
    const { x, y, rot = 0, sx = 1, sy = sx } = at;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const [x0, y0, x1, y1] = p.box;
    const [u0, v0, u1, v1] = p.uv;
    const w = this.wash;
    const put = (px: number, py: number, u: number, v: number): number =>
      this.corner(x + px * sx * c - py * sy * s, y + px * sx * s + py * sy * c, u, v, 0, 0, 0, w?.color ?? 0, alpha, w?.k ?? 0, w?.keep ?? 0, 0);
    const a = put(x0, y0, u0, v0);
    put(x1, y0, u1, v0);
    put(x0, y1, u0, v1);
    put(x1, y1, u1, v1);
    this.quad(a);
  }

  /** A picture bent by `map`, which takes places in the picture's own units. */
  bent(p: Pic, nx: number, ny: number, map: (x: number, y: number, out: { x: number; y: number }) => void, alpha = 1): void {
    const [x0, y0, x1, y1] = p.box;
    const [u0, v0, u1, v1] = p.uv;
    const base = this.n;
    const o = { x: 0, y: 0 };
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const a = i / nx;
        const b = j / ny;
        map(x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, o);
        this.corner(o.x, o.y, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, 0, 0, 0, 0, alpha, 0, 0, 0);
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        this.tri(a, a + 1, a + nx + 1);
        this.tri(a + 1, a + nx + 2, a + nx + 1);
      }
    }
  }

  /** An eye with radii rx, ry. See openEye in GLSL_EYE. `flip` puts the inner corner on the right. */
  eye(x: number, y: number, rx: number, ry: number, o: { top: number; low: number; lookX: number; lookY: number; pupil: number; slant: number; line: number; color: number; rot?: number; flip?: boolean }): void {
    const c = Math.cos(o.rot ?? 0);
    const s = Math.sin(o.rot ?? 0);
    const f = o.flip ? -1 : 1;
    const kind = 1 + Math.min(0.95, o.line / ((rx + ry) / 2));
    const b = 1.25;
    const put = (ex: number, ey: number): number =>
      this.corner(x + ex * f * rx * c - ey * ry * s, y + ex * f * rx * s + ey * ry * c, o.pupil, o.slant, ex, ey, kind, o.color, o.top, o.low, o.lookX * f, o.lookY);
    const a = put(-b, -b);
    put(b, -b);
    put(-b, b);
    put(b, b);
    this.quad(a);
  }

  /** A round spot of radius r. `line` > 0 inks its edge inwards. `round` = extra tone on the side away from the light. */
  disc(x: number, y: number, r: number, color: number, line = 0, tone = 0, round = 0): void {
    const e = r + 1.5;
    const [gx, gy] = [-LIGHT.x * round, -LIGHT.y * round];
    const a = this.corner(x - e, y - e, 0, 0, -e, -e, 2, color, r, line, tone - gx - gy, 0);
    this.corner(x + e, y - e, 0, 0, e, -e, 2, color, r, line, tone + gx - gy, 0);
    this.corner(x - e, y + e, 0, 0, -e, e, 2, color, r, line, tone - gx + gy, 0);
    this.corner(x + e, y + e, 0, 0, e, e, 2, color, r, line, tone + gx + gy, 0);
    this.quad(a);
  }

  /** A ribbon along points x, y, … with half widths w (one number, or one per point). Ends are square: add discs for round ones. `round` as for discs. */
  ribbon(p: ArrayLike<number>, w: number | ArrayLike<number>, color: number, line = 0, tone: number | ArrayLike<number> = 0, round = 0): void {
    const n = p.length / 2;
    let last = -1;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      let nx = -(p[b * 2 + 1]! - p[a * 2 + 1]!);
      let ny = p[b * 2]! - p[a * 2]!;
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      const r = typeof w === 'number' ? w : w[i]!;
      const t = typeof tone === 'number' ? tone : tone[i]!;
      const e = r + 1.5;
      const x = p[i * 2]!;
      const y = p[i * 2 + 1]!;
      const g = -(nx * LIGHT.x + ny * LIGHT.y) * round;
      const q = this.corner(x - nx * e, y - ny * e, 0, 0, -e, 0, 2, color, r, line, t - g, 0);
      this.corner(x + nx * e, y + ny * e, 0, 0, e, 0, 2, color, r, line, t + g, 0);
      if (last >= 0) this.quad(last);
      last = q;
    }
  }

  /** Flat colour in a shape that its first point can see all of. `tone(x, y)` gives the halftone. */
  area(p: ArrayLike<number>, color: number, tone?: (x: number, y: number) => number, alpha = 1): void {
    const base = this.n;
    let cx = 0;
    let cy = 0;
    const n = p.length / 2;
    for (let i = 0; i < n; i++) {
      cx += p[i * 2]! / n;
      cy += p[i * 2 + 1]! / n;
    }
    this.corner(cx, cy, 0, 0, 0, 0, 4, color, alpha, 0, tone?.(cx, cy) ?? 0, 0);
    for (let i = 0; i < n; i++) this.corner(p[i * 2]!, p[i * 2 + 1]!, 0, 0, 0, 0, 4, color, alpha, 0, tone?.(p[i * 2]!, p[i * 2 + 1]!) ?? 0, 0);
    for (let i = 0; i < n; i++) this.tri(base, base + 1 + i, base + 1 + ((i + 1) % n));
  }
}

/**
 * All the pictures of the game take a few seconds to paint. While `patient` is on, an atlas is laid out at once but painted by and
 * by, a little in every frame (`work`), so that whatever is on the screen meanwhile keeps moving. Nobody may look at an atlas
 * before the shop is empty.
 */
export const printShop = {
  patient: false,
  jobs: [] as (() => void)[],
  done: 0,
  order(...jobs: (() => void)[]): void {
    if (this.patient) this.jobs.push(...jobs);
    else for (const job of jobs) job();
  },
  /** Paint for about so many milliseconds. True = nothing is left to do. */
  work(ms: number): boolean {
    const till = performance.now() + ms;
    while (this.jobs.length > 0) {
      this.jobs.shift()!();
      this.done++;
      if (performance.now() >= till) break;
    }
    return this.jobs.length === 0;
  },
  /** What `make` orders goes on a list of its own: whoever clears the shop's list cannot lose it. The owner has to do the work. */
  apart<T>(make: () => T): { made: T; jobs: (() => void)[] } {
    const { patient, jobs } = this;
    this.patient = true;
    this.jobs = [];
    try {
      return { made: make(), jobs: this.jobs };
    } finally {
      this.patient = patient;
      this.jobs = jobs;
    }
  },
};

/**
 * Finished pictures side by side on one canvas, painted once. `add` them, then `print`: `pics` tells where each one is.
 * Boxes are in design units; `scale` = pixels per unit.
 */
export class PicAtlas<K extends string> {
  readonly pics = {} as Record<K, Pic>;
  private readonly orders: { name: K; box: readonly [number, number, number, number]; draw: readonly ((p: Painter) => void)[]; scale: number }[] = [];

  /** A large picture may come in several steps, so that the shop can take a breath between them. */
  add(name: K, box: readonly [number, number, number, number], draw: ((p: Painter) => void) | readonly ((p: Painter) => void)[], scale = 1): void {
    this.orders.push({ name, box, draw: typeof draw === 'function' ? [draw] : draw, scale });
  }

  print(width: number, scale: number): HTMLCanvasElement {
    const gap = 12;
    const list = this.orders.map((o) => ({ o, w: Math.ceil((o.box[2] - o.box[0]) * scale * o.scale), h: Math.ceil((o.box[3] - o.box[1]) * scale * o.scale) })).sort((a, b) => b.h - a.h || b.w - a.w);
    const shelves: { y: number; h: number; x: number }[] = [];
    let bottom = gap;
    const spots = list.map(({ o, w, h }) => {
      if (w + gap * 2 > width) throw new Error(`Picture '${o.name}' is wider than the atlas`);
      let s = shelves.find((k) => k.h >= h && k.x + w + gap <= width);
      if (!s) {
        s = { y: bottom, h, x: gap };
        shelves.push(s);
        bottom += h + gap;
      }
      const spot = { x: s.x, y: s.y };
      s.x += w + gap;
      return spot;
    });
    // Not every machine takes a texture that is taller than this.
    if (bottom > 4096 && width <= 2048) return this.print(width * 2, scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.ceil(bottom / 64) * 64;
    const g = canvas.getContext('2d')!;
    const { patient } = printShop;
    list.forEach(({ o, w, h }, i) => {
      const s = spots[i]!;
      const k = scale * o.scale;
      this.pics[o.name] = { box: o.box, uv: [s.x / width, s.y / canvas.height, (s.x + w) / width, (s.y + h) / canvas.height] };
      for (const draw of o.draw) printShop.order(() => {
        g.save();
        g.beginPath();
        g.rect(s.x, s.y, w, h);
        g.clip();
        g.translate(s.x - o.box[0] * k, s.y - o.box[1] * k);
        g.scale(k, k);
        draw(new Painter(g, k));
        g.restore();
        if (patient) dry(canvas);
      });
    });
    return canvas;
  }
}
