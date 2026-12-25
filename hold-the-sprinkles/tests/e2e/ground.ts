// What the frame shows of the frosting, pixel by pixel, for the near and far field's tests (job M6-19): the
// ground point under each pixel (a ray from the camera the renderer reports, h.render(), cast onto the torus),
// and the colour sums those tests compare, in linear light and in CIE Lab.
//
// The ray meets the smooth torus; the drawn frosting is the mesh of one quad a tile, which lies under it by at
// most a few millimetres, so the cell found is the cell drawn but for pixels on a cell's very edge. The tests
// read regions many cells across and keep away from their edges.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { DU, DV, GU, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX, ringAt } from '../../src/sim/geom.ts';
import { decodePng } from '../../tools/png.ts';
import { expect } from './fixtures.ts';

/** The camera as h.render() reports it: position, the axes of its frame, and the vertical field of view (degrees). */
export interface Cam {
  camX: number;
  camY: number;
  camZ: number;
  fwdX: number;
  fwdY: number;
  fwdZ: number;
  upX: number;
  upY: number;
  upZ: number;
  rightX: number;
  rightY: number;
  rightZ: number;
  fov: number;
}

/** Where a pixel's ray meets the frosting: cell coordinates (fractional), and how far the camera is, metres. */
export interface Hit {
  cx: number;
  cy: number;
  t: number;
}

/** The ground under pixel (x, y) of a W x H frame, or null for the room (or ground farther than maxT metres). */
export function hitAt(c: Cam, x: number, y: number, W: number, H: number, maxT = 600): Hit | null {
  const ty = Math.tan((c.fov * Math.PI) / 360);
  const tx = (ty * W) / H;
  const nx = ((x + 0.5) / W) * 2 - 1;
  const ny = 1 - ((y + 0.5) / H) * 2;
  let dx = c.fwdX + c.rightX * nx * tx + c.upX * ny * ty;
  let dy = c.fwdY + c.rightY * nx * tx + c.upY * ny * ty;
  let dz = c.fwdZ + c.rightZ * nx * tx + c.upZ * ny * ty;
  const l = Math.hypot(dx, dy, dz);
  dx /= l;
  dy /= l;
  dz /= l;
  const f = (t: number): number => {
    const px = c.camX + dx * t;
    const py = c.camY + dy * t;
    const pz = c.camZ + dz * t;
    const q = Math.hypot(px, pz) - R_MAJOR;
    return q * q + py * py - R_TUBE * R_TUBE;
  };
  // march out in growing steps to the first crossing of the surface, then halve the interval
  let a = 0.05;
  let fa = f(a);
  for (let b = 0.1; b < maxT; b *= 1.01) {
    const fb = f(b);
    if (fb < 0 !== fa < 0) {
      let lo = a;
      let hi = b;
      for (let k = 0; k < 40; k++) {
        const m = (lo + hi) / 2;
        if (f(m) < 0 === fa < 0) lo = m;
        else hi = m;
      }
      const px = c.camX + dx * lo;
      const py = c.camY + dy * lo;
      const pz = c.camZ + dz * lo;
      let u = Math.atan2(pz, px);
      if (u < 0) u += 2 * Math.PI;
      const v = Math.atan2(Math.hypot(px, pz) - R_MAJOR, py);
      if (Math.abs(v) >= V_MAX) return null;
      return { cx: u / DU, cy: (v + V_MAX) / DV, t: lo };
    }
    a = b;
    fa = fb;
  }
  return null;
}

/** Every pixel's ground of a W x H frame: cell x, cell y (NaN for the room) and the camera's distance. */
export function groundOf(c: Cam, W: number, H: number): { cx: Float32Array; cy: Float32Array; t: Float32Array } {
  const cx = new Float32Array(W * H).fill(NaN);
  const cy = new Float32Array(W * H).fill(NaN);
  const t = new Float32Array(W * H).fill(NaN);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const g = hitAt(c, x, y, W, H);
      if (!g) continue;
      const i = y * W + x;
      cx[i] = g.cx;
      cy[i] = g.cy;
      t[i] = g.t;
    }
  }
  return { cx, cy, t };
}

/** The pixel a point of the glaze (cell coordinates) is seen at, or null where it lies behind the camera. */
export function pixelOf(c: Cam, cx: number, cy: number): [number, number] | null {
  const u = cx * DU;
  const v = cy * DV - V_MAX;
  const ring = R_MAJOR + R_TUBE * Math.sin(v);
  const x = ring * Math.cos(u) - c.camX;
  const y = R_TUBE * Math.cos(v) - c.camY;
  const z = ring * Math.sin(u) - c.camZ;
  const ahead = x * c.fwdX + y * c.fwdY + z * c.fwdZ;
  if (ahead < 0.05) return null;
  const ty = Math.tan((c.fov * Math.PI) / 360) * ahead;
  const right = (x * c.rightX + y * c.rightY + z * c.rightZ) / ((ty * W) / H);
  const up = (x * c.upX + y * c.upY + z * c.upZ) / ty;
  return [((right + 1) / 2) * W, ((1 - up) / 2) * H];
}

/** The tile a point of cell coordinates lies in. */
export function tileOfXY(cx: number, cy: number): number {
  const x = ((Math.floor(cx) % GU) + GU) % GU;
  return ((Math.floor(cy) >> 3) << TU_SHIFT) | (x >> 3);
}

/**
 * Metres along the surface between two points given in cell coordinates, as the near field measures them
 * (field.ts): round the ring at the ring's radius where the field is centred, across the tube at the tube's.
 */
export function cellMetres(ax: number, ay: number, bx: number, by: number, ringAtCentre: number): number {
  let du = ax - bx;
  du -= GU * Math.round(du / GU);
  return Math.hypot(du * ringAtCentre * DU, (ay - by) * R_TUBE * DV);
}

const decode = (x: number): number => {
  const c = x / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** sRGB byte to linear light, by table. */
export const LIN = Float64Array.from({ length: 256 }, (_, i) => decode(i));

/** Linear RGB to CIE Lab (D65). */
export function labOf(rgb: readonly number[]): [number, number, number] {
  const [r, g, b] = rgb;
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389) / 27 / 116 + 16 / 116);
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE76 difference of two linear RGB colours. */
export function deltaE(a: readonly number[], b: readonly number[]): number {
  const p = labOf(a);
  const q = labOf(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** A running sum of pixels in linear light: their mean colour, and how many. */
export class Mean {
  r = 0;
  g = 0;
  b = 0;
  n = 0;
  add(rgba: Uint8Array, i: number): void {
    this.r += LIN[rgba[i]];
    this.g += LIN[rgba[i + 1]];
    this.b += LIN[rgba[i + 2]];
    this.n++;
  }
  get rgb(): [number, number, number] {
    const n = Math.max(1, this.n);
    return [this.r / n, this.g / n, this.b / n];
  }
}

/** sRGB bytes of a linear colour, for the logs. */
export function hexOf(rgb: readonly number[]): string {
  const enc = (x: number): number => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)));
  return '#' + rgb.map((x) => enc(x).toString(16).padStart(2, '0')).join('');
}

// ---- the whole donut: candy, sugar or static ----

/**
 * What a picture of the whole donut shows, over the frosting in it, as mean differences between pixels (of 255): one pixel to the
 * next, one to the third from it, and what is left of five pixels apart once every pixel is the mean of the nine about it.
 *
 * Static is as different from one pixel to the next as from one to any other, and evens out to nothing. Candy that can be made out is
 * several pixels to a piece: its neighbours are alike, and it outlasts the blur.
 */
export interface Grain {
  next: number;
  third: number;
  left: number;
}

/** Where the frosting is in a picture taken by c, with a pixel's place on it (cell coordinates) for every fourth pixel each way. */
export function frostingOf(c: Cam, top: number, foot: number): { on: Uint8Array; at: Float64Array } {
  const w4 = W / 4 + 1;
  const at = new Float64Array(w4 * (H / 4 + 1) * 2).fill(NaN);
  for (let y = 0; y <= H / 4; y++)
    for (let x = 0; x < w4; x++) {
      const g = hitAt(c, x * 4, y * 4, W, H, 1400);
      if (g) at.set([g.cx, g.cy], (y * w4 + x) * 2);
    }
  const on = new Uint8Array(W * H);
  for (let y = top; y < foot; y++)
    for (let x = 0; x < W; x++) {
      const k = ((y >> 2) * w4 + (x >> 2)) * 2;
      if (![0, 2, w4 * 2, w4 * 2 + 2].some((d) => Number.isNaN(at[k + d]))) on[y * W + x] = 1;
    }
  return { on, at };
}

export function grainOf(rgba: Uint8Array, on: Uint8Array): Grain {
  const blur = new Float32Array(W * H * 3);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += rgba[((y + j) * W + x + i) * 4 + c];
        blur[(y * W + x) * 3 + c] = sum / 9;
      }
  const out = [0, 0, 0];
  let n = 0;
  for (let y = 8; y < H - 8; y++)
    for (let x = 8; x < W - 8; x++) {
      const o = y * W + x;
      for (const way of [1, W]) {
        if (!on[o - way] || !on[o + 6 * way]) continue;
        n += 3;
        for (let c = 0; c < 3; c++) {
          out[0] += Math.abs(rgba[o * 4 + c] - rgba[(o + way) * 4 + c]);
          out[1] += Math.abs(rgba[o * 4 + c] - rgba[(o + 3 * way) * 4 + c]);
          out[2] += Math.abs(blur[o * 3 + c] - blur[(o + 5 * way) * 3 + c]);
        }
      }
    }
  return { next: out[0] / n, third: out[1] / n, left: out[2] / n };
}

/** How different the same places on the frosting look in two pictures taken from two places: a's every fourth pixel, found again in b. */
export function changeOf(a: Uint8Array, b: Uint8Array, on: Uint8Array, at: Float64Array, camB: Cam): number {
  let sum = 0;
  let n = 0;
  for (let y = 0; y < H; y += 4)
    for (let x = 0; x < W; x += 4) {
      if (!on[y * W + x]) continue;
      const k = ((y >> 2) * (W / 4 + 1) + (x >> 2)) * 2;
      const p = pixelOf(camB, at[k], at[k + 1]);
      if (!p) continue;
      const px = p[0] - 0.5;
      const py = p[1] - 0.5;
      const i = Math.floor(px);
      const j = Math.floor(py);
      if (i < 0 || j < 0 || i > W - 2 || j > H - 2 || !on[j * W + i] || !on[(j + 1) * W + i + 1]) continue;
      const fx = px - i;
      const fy = py - j;
      for (let c = 0; c < 3; c++) {
        const q = (x2: number, y2: number): number => b[(y2 * W + x2) * 4 + c];
        sum += Math.abs(a[(y * W + x) * 4 + c] - ((q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy));
        n++;
      }
    }
  return sum / n;
}

// ---- the page: a fresh donut, a place to stand, frames ----

export const OUT = 'artifacts/field';
export const W = 1280;
export const H = 800;
/** The hand holding the tweezers fills the right of the frame: the ground is read left of this. */
export const HAND_X = 0.62 * W;
const EYE = 1.7;

export type Preset = 'test' | 'low' | 'high';

export interface Frame {
  rgba: Uint8Array;
  cam: Cam;
}

/** `plate`: the shift is served as this one (content/plates.ts). */
export async function open(page: Page, preset: Preset, scale = 0, plate = 0): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(([scale, plate]) => {
    const h = window.__hts!;
    h.freeze(true);
    if (plate > 0) h.plate(plate);
    h.overlay('none');
    h.command({ t: 'tool', tool: 0 });
    if (scale > 0) h.settings({ renderScale: scale });
    document.getElementById('ui')!.style.opacity = '0';
  }, [scale, plate]);
}

/** Stand in zone `zone` where the longest run of its untouched tiles lies ahead along +u (`rows` rows either side too), near v = 0. */
export async function spot(page: Page, zone: number, rows = 4): Promise<{ u0: number; v0: number; run: number; ti: number; tj: number }> {
  return page.evaluate(
    ({ zone, rows, TU, TV, TU_SHIFT, DU, DV, V_MAX }) => {
      const h = window.__hts!;
      const all = h.tiles(Array.from({ length: TU * TV }, (_, i) => i));
      const ok = (ti: number, tj: number): boolean => {
        if (tj < 0 || tj >= TV) return false;
        const r = all[(tj << TU_SHIFT) | ((ti + TU) & (TU - 1))];
        return r[3] === zone && r[0] > 0 && r[0] === r[1];
      };
      let best = [0, 0, 0];
      let score = -1;
      for (let tj = TV / 2 - 12; tj < TV / 2 + 12; tj++) {
        for (let ti = 0; ti < TU; ti++) {
          let run = 0;
          for (; run < 40; run++) {
            let row = true;
            for (let dj = -rows; dj <= rows && row; dj++) row = ok(ti + run, tj + dj);
            if (!row) break;
          }
          const s = run * 10 - Math.abs(tj - TV / 2);
          if (s > score) {
            score = s;
            best = [ti, tj, run];
          }
        }
      }
      const u0 = (best[0] * 8 + 1) * DU;
      const v0 = -V_MAX + (best[1] * 8 + 4) * DV;
      h.teleport(u0, v0);
      return { u0, v0, run: best[2], ti: best[0], tj: best[1] };
    },
    { zone, rows, TU, TV, TU_SHIFT, DU, DV, V_MAX },
  );
}

/** Look along +u at the ground `dist` metres ahead, and draw. */
export async function lookAhead(page: Page, dist: number): Promise<void> {
  await page.evaluate((pitch) => {
    const h = window.__hts!;
    h.look(0, pitch);
    h.draw();
    h.draw();
  }, -Math.atan2(EYE, dist));
}

export async function frame(page: Page, name?: string): Promise<Frame> {
  const buf = await page.screenshot({ type: 'png' });
  if (name) {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/${name}.png`, buf);
  }
  const img = decodePng(buf);
  expect(img.width).toBe(W);
  const cam = (await page.evaluate(() => window.__hts!.render())) as unknown as Cam;
  return { rgba: img.rgba, cam };
}

export const cellOf = (u: number, v: number): [number, number] => [u / DU, (v + V_MAX) / DV];


/** A patch `dist` metres ahead of where the camera stands, read as the far field draws it and as the near field's pieces. */
export async function farNear(page: Page, at: { u0: number; v0: number }, dist: number, setups: { name: string; js: string }[], picture?: string, farLod?: [number, number]): Promise<{ name: string; far: number[]; near: number[]; dE: number }[]> {
  const ring = ringAt(at.v0);
  const uP = at.u0 + dist / ring;
  await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [at.u0, at.v0]);
  await lookAhead(page, dist);
  const cam = (await page.evaluate(() => window.__hts!.render())) as unknown as Cam;
  // the patch: ground within 1.2 m of the point (more far off, where it is thin on the screen), found round
  // the middle of the frame; the near field is held a metre wider
  const reach = Math.max(1.2, dist * 0.06);
  const [px, py] = cellOf(uP, at.v0);
  const pix: number[] = [];
  for (let y = H / 2 - 120; y < H / 2 + 120; y++) {
    for (let x = 0; x < HAND_X; x++) {
      const g = hitAt(cam, x, y, W, H, dist + 6);
      if (g && cellMetres(g.cx, g.cy, px, py, ring) < reach) pix.push(y * W + x);
    }
  }
  expect(pix.length, `pixels on the patch ${dist} m off`).toBeGreaterThan(200);
  const out: { name: string; far: number[]; near: number[]; dE: number }[] = [];
  for (const s of setups) {
    const means: number[][] = [];
    for (const near of [false, true]) {
      await page.evaluate(
        ({ js, near, u, v, farLod, radius }) => {
          const h = window.__hts!;
          new Function('h', js)(h);
          // (farLod: instead of the far field, the near field's pieces at those levels of detail)
          const [lod0, lod1] = near ? [99, 99] : (farLod ?? [0, 0]);
          h.field(near || farLod ? { at: [u, v], radius, fade: 0.01, lod0, lod1 } : null);
          h.draw();
          h.draw();
        },
        { js: s.js, near, u: uP, v: at.v0, farLod, radius: reach + 1 },
      );
      const f = await frame(page, picture && s === setups[0] ? `${picture}-${near ? 'near' : 'far'}` : undefined);
      const m = new Mean();
      for (const i of pix) m.add(f.rgba, i * 4);
      means.push(m.rgb);
    }
    out.push({ name: s.name, far: means[0], near: means[1], dE: deltaE(means[0], means[1]) });
  }
  await page.evaluate(() => window.__hts!.field(null));
  return out;
}

