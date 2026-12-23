/**
 * All chance of the printed surface in one small tile, so that the shader never has to make noise itself.
 *   r  fine grain, a cell every 3 px     edges of cuts
 *   g  slow grain, a cell every 16 px    swelling and breaking of strokes
 *   b  specks where the ink did not take
 *   a  tooth of the paper
 */
import { rng } from './kit.ts';

export const TILE = 512;

export function noiseTile(seed = 9): Uint8Array {
  const N = TILE, out = new Uint8Array(N * N * 4), r = rng(seed);
  /** Smooth value noise with `cells` cells across, seamless. */
  const layer = (cells: number) => {
    const lat = new Float32Array(cells * cells); for (let i = 0; i < lat.length; i++) lat[i] = r();
    const f = cells / N, ix = new Int32Array(N), wx = new Float32Array(N); for (let x = 0; x < N; x++) { const u = x * f, i = Math.floor(u), t = u - i; ix[x] = i; wx[x] = t * t * (3 - 2 * t); }
    return (x: number, y: number) => { const i = ix[x]!, j = ix[y]!, k = (i + 1) % cells, l = ((j + 1) % cells) * cells, u = wx[x]!, v = wx[y]!, a = lat[j * cells + i]!, b = lat[j * cells + k]!, c = lat[l + i]!, d = lat[l + k]!; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  };
  const fine = layer(170), slow = layer(32), speck = layer(300), patch = layer(60), t1 = layer(102), t2 = layer(204), t3 = layer(410);
  for (let y = 0, j = 0; y < N; y++) for (let x = 0; x < N; x++, j += 4) {
    out[j] = fine(x, y) * 255; out[j + 1] = slow(x, y) * 255;
    out[j + 2] = Math.max(0, Math.min(1, (speck(x, y) - .84) * 14)) * Math.max(0, Math.min(1, (patch(x, y) - .58) * 10)) * 255;
    out[j + 3] = (t1(x, y) * .5 + t2(x, y) * .3 + t3(x, y) * .2) * 255;
  }
  return out;
}
