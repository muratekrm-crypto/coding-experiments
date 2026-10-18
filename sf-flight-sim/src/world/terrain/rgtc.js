// RGTC2 (BC5) compression of the terrain's shading atlas (normals + cavities) for GPUs with
// EXT_texture_compression_rgtc (every desktop GPU). BC5 stores two channels as two independent BC4
// blocks (8-bit endpoints, 8 levels per 4x4 block), the classic normal-map format: the atlas becomes a
// 2-layer array texture — layer 0 = normal x, z; layer 1 = fine, coarse cavity — at 8 bits per texel
// per layer: ~54 -> ~29 MB with mipmaps, errors of about one 8-bit step on this smooth data. Still ONE
// texture unit (a sampler2DArray). Pure JS (worker / Node tests).

/** Padded atlas sizes are multiples of this: mip levels 0..6 keep dimensions that are multiples of 4. */
export const RGTC_PAD = 256;

const val = new Int32Array(16);

/**
 * One BC4 block (8 bytes) of 16 values (val) at out[o]: endpoints = max / min (8-level mode), each
 * value on its nearest level; a flat block stores its value exactly.
 */
function encodeBC4(out, o) {
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < 16; i++) {
    const v = val[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  out[o] = hi;
  out[o + 1] = lo;
  let bits0 = 0; // indices of texels 0..7 (24 bits)
  let bits1 = 0; // texels 8..15
  if (hi > lo) {
    const s = 7 / (hi - lo);
    for (let i = 0; i < 16; i++) {
      const r = Math.round((val[i] - lo) * s); // 0 (= lo) .. 7 (= hi)
      const k = r === 0 ? 1 : r === 7 ? 0 : 8 - r;
      if (i < 8) bits0 |= k << (3 * i);
      else bits1 |= k << (3 * (i - 8));
    }
  } // else: e0 == e1, every index 0 -> exactly the value
  out[o + 2] = bits0 & 255;
  out[o + 3] = (bits0 >> 8) & 255;
  out[o + 4] = (bits0 >> 16) & 255;
  out[o + 5] = bits1 & 255;
  out[o + 6] = (bits1 >> 8) & 255;
  out[o + 7] = (bits1 >> 16) & 255;
}

/**
 * BC5 blocks (16 bytes per 4x4 block: BC4 of channel cx, then BC4 of channel cy) of two channels of
 * an RGBA8 raster; W and H multiples of 4.
 */
export function encodeBC5(src, W, H, cx = 0, cy = 1) {
  const bw = W >> 2;
  const bh = H >> 2;
  const out = new Uint8Array(bw * bh * 16);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const o = (by * bw + bx) * 16;
      for (const [c, off] of [
        [cx, 0],
        [cy, 8],
      ]) {
        for (let y = 0; y < 4; y++) {
          const s = ((by * 4 + y) * W + bx * 4) * 4 + c;
          val[y * 4] = src[s];
          val[y * 4 + 1] = src[s + 4];
          val[y * 4 + 2] = src[s + 8];
          val[y * 4 + 3] = src[s + 12];
        }
        encodeBC4(out, o + off);
      }
    }
  }
  return out;
}

/** Decodes BC5 blocks to an RGBA8 raster (R, G = the two channels; tests / tools). */
export function decodeBC5(data, W, H) {
  const out = new Uint8Array(W * H * 4);
  const bw = W >> 2;
  const pal = new Float32Array(8);
  for (let b = 0; b < data.length / 16; b++) {
    const bx = b % bw;
    const by = (b / bw) | 0;
    for (let ch = 0; ch < 2; ch++) {
      const o = b * 16 + ch * 8;
      const e0 = data[o];
      const e1 = data[o + 1];
      pal[0] = e0;
      pal[1] = e1;
      if (e0 > e1) for (let i = 2; i < 8; i++) pal[i] = ((8 - i) * e0 + (i - 1) * e1) / 7;
      else {
        for (let i = 2; i < 6; i++) pal[i] = ((6 - i) * e0 + (i - 1) * e1) / 5;
        pal[6] = 0;
        pal[7] = 255;
      }
      const bits0 = data[o + 2] | (data[o + 3] << 8) | (data[o + 4] << 16);
      const bits1 = data[o + 5] | (data[o + 6] << 8) | (data[o + 7] << 16);
      for (let i = 0; i < 16; i++) {
        const k = i < 8 ? (bits0 >> (3 * i)) & 7 : (bits1 >> (3 * (i - 8))) & 7;
        const p = ((by * 4 + (i >> 2)) * W + bx * 4 + (i & 3)) * 4;
        out[p + ch] = Math.round(pal[k]);
        out[p + 3] = 255;
      }
    }
  }
  return out;
}

/** Next mip level of an RGBA8 data raster (even W, H): 2x2 box filter (data, not colour). */
export function downsampleData(src, W, H) {
  const w = W >> 1;
  const h = H >> 1;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const r0 = y * 2 * W * 4;
    const r1 = r0 + W * 4;
    for (let x = 0; x < w; x++) {
      const a = r0 + x * 8;
      const b = r1 + x * 8;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = (src[a + c] + src[a + 4 + c] + src[b + c] + src[b + 4 + c] + 2) >> 2;
    }
  }
  return out;
}

/**
 * The shading atlas (RGBA8, W x H) as a 2-layer RGTC2 array with its mip chain: the raster is padded
 * to multiples of RGTC_PAD with copies of its edge texels (nothing samples the padding), every level
 * holds layer 0 (R, G) then layer 1 (B, A), levels while they stay multiples of 4.
 * @returns {{width:number, height:number, depth:2, mipmaps:{data:Uint8Array, width:number, height:number}[]}}
 *   width/height: padded size (the atlas keeps its texel coordinates; only 1 / size changes)
 */
export function compressShadingRGTC(rgba, w, h, { pad = RGTC_PAD } = {}) {
  const W = Math.ceil(w / pad) * pad;
  const H = Math.ceil(h / pad) * pad;
  let level = rgba;
  if (W !== w || H !== h) {
    // pad with copies of the last column / row: blocks and mip texels at the edge stay undistorted
    level = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      const sy = y < h ? y : h - 1;
      const row = rgba.subarray(sy * w * 4, (sy + 1) * w * 4);
      const o = y * W * 4;
      level.set(row, o);
      for (let x = w; x < W; x++) level.set(row.subarray((w - 1) * 4, w * 4), o + x * 4);
    }
  }
  let lw = W;
  let lh = H;
  const mipmaps = [];
  for (;;) {
    const a = encodeBC5(level, lw, lh, 0, 1);
    const b = encodeBC5(level, lw, lh, 2, 3);
    const data = new Uint8Array(a.length * 2);
    data.set(a, 0);
    data.set(b, a.length);
    mipmaps.push({ data, width: lw, height: lh });
    if (lw % 8 || lh % 8 || lw < 8 || lh < 8) break;
    level = downsampleData(level, lw, lh);
    lw >>= 1;
    lh >>= 1;
  }
  return { width: W, height: H, depth: 2, mipmaps };
}
