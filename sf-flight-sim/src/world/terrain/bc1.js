// BC1 (DXT1) compression of the satellite imagery, run in a terrain worker at load time. The three
// imagery rasters take ~85 MB of GPU memory as RGBA8 with mipmaps; as sRGB BC1 (4 bits per texel,
// WEBGL_compressed_texture_s3tc_srgb: every desktop GPU) they take ~12 MB. The source JPEGs stay as
// they are (the data agent's files); GPUs without the extension keep the RGBA8 path (index.js).
//
// Encoder: per 4x4 block the principal colour axis (power iteration on the covariance) gives the
// endpoints, indices by projection (the palette is colinear), then one least-squares refit of the
// endpoints for those indices (kept if it lowers the error); flat blocks use the exact
// single-colour tables (endpoints whose 1/3 interpolant hits the colour). Mip levels are box-filtered
// in linear light, like a GPU's generateMipmap on an sRGB texture.
// Pure JS (worker / Node tests).

/** Padded raster sizes are multiples of this: mip levels 0..6 keep dimensions that are multiples of 4. */
export const BC1_PAD = 256;

// ------------------------------------------------------------------------------------ sRGB helpers
const S2L = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  S2L[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const L2S_N = 4096;
const L2S = new Uint8Array(L2S_N + 1); // linear (quantised) -> sRGB byte
for (let i = 0; i <= L2S_N; i++) {
  const c = i / L2S_N;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  L2S[i] = Math.max(0, Math.min(255, Math.round(s * 255)));
}

/**
 * Copies an RGBA8 raster (w x h) into a W x H one, repeating its last column / row into the padding
 * (clamp-to-edge filtering at the data's edge, at every mip level).
 */
export function padRGBA(src, w, h, W, H) {
  if (w === W && h === H) return src;
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const sy = y < h ? y : h - 1;
    const s = sy * w * 4;
    const o = y * W * 4;
    out.set(src.subarray(s, s + w * 4), o);
    const lr = src[s + (w - 1) * 4];
    const lg = src[s + (w - 1) * 4 + 1];
    const lb = src[s + (w - 1) * 4 + 2];
    for (let x = w; x < W; x++) {
      const k = o + x * 4;
      out[k] = lr;
      out[k + 1] = lg;
      out[k + 2] = lb;
      out[k + 3] = 255;
    }
  }
  return out;
}

/** Next mip level of an RGBA8 sRGB raster (even W, H): 2x2 box filter in linear light. */
export function downsampleRGBA(src, W, H) {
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
      for (let c = 0; c < 3; c++) {
        const v = (S2L[src[a + c]] + S2L[src[a + 4 + c]] + S2L[src[b + c]] + S2L[src[b + 4 + c]]) * 0.25;
        out[o + c] = L2S[Math.round(v * L2S_N)];
      }
      out[o + 3] = 255;
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------ encoder
const exp5 = (v) => (v << 3) | (v >> 2);
const exp6 = (v) => (v << 2) | (v >> 4);

/**
 * Single-colour tables: for an 8-bit value v the endpoint pair (a, b) (quantised) whose index-2
 * colour (2a + b) / 3 reproduces v best (cf. stb_dxt's OMatch tables).
 */
function singleColourTable(bits) {
  const n = 1 << bits;
  const exp = bits === 5 ? exp5 : exp6;
  const t = new Uint8Array(256 * 2);
  for (let v = 0; v < 256; v++) {
    let best = 1e9;
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const c = (2 * exp(a) + exp(b)) / 3;
        const e = Math.abs(c - v) + 0.03 * Math.abs(exp(a) - exp(b)); // prefer close endpoints
        if (e < best) {
          best = e;
          t[v * 2] = a;
          t[v * 2 + 1] = b;
        }
      }
    }
  }
  return t;
}
let OMATCH5 = null;
let OMATCH6 = null;

const px = new Float32Array(48); // the block's 16 pixels, r g b
const pal = new Float32Array(12); // decoded palette
const idx = new Uint8Array(16);
const idx2 = new Uint8Array(16);

const pack565 = (r, g, b) => (r << 11) | (g << 5) | b;
/** Weight of the second endpoint per palette index (0: c0, 1: c1, 2: 2/3 c0 + 1/3 c1, 3: 1/3 c0 + 2/3 c1). */
const IDX_W = new Float32Array([0, 1, 1 / 3, 2 / 3]);

/** Decoded 4-colour palette of two 565 colours (c0 > c1) into pal; returns nothing. */
function palette(c0, c1) {
  const r0 = exp5(c0 >> 11);
  const g0 = exp6((c0 >> 5) & 63);
  const b0 = exp5(c0 & 31);
  const r1 = exp5(c1 >> 11);
  const g1 = exp6((c1 >> 5) & 63);
  const b1 = exp5(c1 & 31);
  pal[0] = r0;
  pal[1] = g0;
  pal[2] = b0;
  pal[3] = r1;
  pal[4] = g1;
  pal[5] = b1;
  pal[6] = (2 * r0 + r1) / 3;
  pal[7] = (2 * g0 + g1) / 3;
  pal[8] = (2 * b0 + b1) / 3;
  pal[9] = (r0 + 2 * r1) / 3;
  pal[10] = (g0 + 2 * g1) / 3;
  pal[11] = (b0 + 2 * b1) / 3;
}

/**
 * Nearest palette entries (pal, perceptually weighted) for the block's pixels into `ix`; returns the
 * weighted squared error. The 4-colour palette is colinear, so the nearest entry follows from the
 * projection onto the c0 -> c1 segment (one dot product per pixel).
 */
const WR = 0.3;
const WG = 0.59;
const WB = 0.11;
const SEL = new Uint8Array([0, 2, 3, 1]); // palette index of the segment positions 0, 1/3, 2/3, 1
function assign(ix) {
  const r0 = pal[0];
  const g0 = pal[1];
  const b0 = pal[2];
  const dr = pal[3] - r0;
  const dg = pal[4] - g0;
  const db = pal[5] - b0;
  const dd = WR * dr * dr + WG * dg * dg + WB * db * db;
  const inv = dd > 1e-9 ? 3 / dd : 0;
  let err = 0;
  for (let i = 0; i < 16; i++) {
    const pr = px[i * 3] - r0;
    const pg = px[i * 3 + 1] - g0;
    const pb = px[i * 3 + 2] - b0;
    let t = Math.round((WR * pr * dr + WG * pg * dg + WB * pb * db) * inv); // 0..3 along the segment
    t = t < 0 ? 0 : t > 3 ? 3 : t;
    const k = SEL[t];
    ix[i] = k;
    const er = pr - (pal[k * 3] - r0);
    const eg = pg - (pal[k * 3 + 1] - g0);
    const eb = pb - (pal[k * 3 + 2] - b0);
    err += WR * er * er + WG * eg * eg + WB * eb * eb;
  }
  return err;
}

const q5 = (v) => Math.max(0, Math.min(31, Math.round((v * 31) / 255)));
const q6 = (v) => Math.max(0, Math.min(63, Math.round((v * 63) / 255)));

/** Writes one block (c0, c1, indices) at out[o]; orders the endpoints for 4-colour mode. */
function writeBlock(out, o, c0, c1, ix) {
  let swap = false;
  if (c0 < c1) {
    const t = c0;
    c0 = c1;
    c1 = t;
    swap = true;
  }
  let bits = 0;
  if (c0 !== c1) {
    for (let i = 15; i >= 0; i--) {
      let k = ix[i];
      if (swap) k = k < 2 ? 1 - k : 5 - k; // 0<->1, 2<->3
      bits = (bits << 2) | k;
    }
  }
  out[o] = c0 & 255;
  out[o + 1] = c0 >> 8;
  out[o + 2] = c1 & 255;
  out[o + 3] = c1 >> 8;
  out[o + 4] = bits & 255;
  out[o + 5] = (bits >>> 8) & 255;
  out[o + 6] = (bits >>> 16) & 255;
  out[o + 7] = (bits >>> 24) & 255;
}

/** Encodes the block in `px` to out[o .. o + 8]. */
function encodeBlock(out, o) {
  // mean + covariance
  let mr = 0;
  let mg = 0;
  let mb = 0;
  for (let i = 0; i < 48; i += 3) {
    mr += px[i];
    mg += px[i + 1];
    mb += px[i + 2];
  }
  mr /= 16;
  mg /= 16;
  mb /= 16;
  let crr = 0;
  let crg = 0;
  let crb = 0;
  let cgg = 0;
  let cgb = 0;
  let cbb = 0;
  for (let i = 0; i < 48; i += 3) {
    const r = px[i] - mr;
    const g = px[i + 1] - mg;
    const b = px[i + 2] - mb;
    crr += r * r;
    crg += r * g;
    crb += r * b;
    cgg += g * g;
    cgb += g * b;
    cbb += b * b;
  }
  if (crr + cgg + cbb < 2) {
    // flat block: exact single-colour endpoints, every pixel on the 2/3 entry
    OMATCH5 ??= singleColourTable(5);
    OMATCH6 ??= singleColourTable(6);
    const r = Math.round(mr);
    const g = Math.round(mg);
    const b = Math.round(mb);
    const c0 = pack565(OMATCH5[r * 2], OMATCH6[g * 2], OMATCH5[b * 2]);
    const c1 = pack565(OMATCH5[r * 2 + 1], OMATCH6[g * 2 + 1], OMATCH5[b * 2 + 1]);
    idx.fill(2);
    writeBlock(out, o, c0, c1, idx);
    return;
  }
  // principal axis: power iteration from the largest-variance channel
  let vr = crr >= cgg && crr >= cbb ? 1 : 0;
  let vg = vr ? 0 : cgg >= cbb ? 1 : 0;
  let vb = vr || vg ? 0 : 1;
  for (let it = 0; it < 6; it++) {
    const nr = crr * vr + crg * vg + crb * vb;
    const ng = crg * vr + cgg * vg + cgb * vb;
    const nb = crb * vr + cgb * vg + cbb * vb;
    const l = Math.sqrt(nr * nr + ng * ng + nb * nb);
    if (l < 1e-9) break;
    vr = nr / l;
    vg = ng / l;
    vb = nb / l;
  }
  let tmin = 1e9;
  let tmax = -1e9;
  for (let i = 0; i < 48; i += 3) {
    const t = (px[i] - mr) * vr + (px[i + 1] - mg) * vg + (px[i + 2] - mb) * vb;
    if (t < tmin) tmin = t;
    if (t > tmax) tmax = t;
  }
  let c0 = pack565(q5(mr + vr * tmax), q6(mg + vg * tmax), q5(mb + vb * tmax));
  let c1 = pack565(q5(mr + vr * tmin), q6(mg + vg * tmin), q5(mb + vb * tmin));
  if (c0 === c1) {
    // endpoints collapsed by quantisation: spread them one step along the axis
    c0 = pack565(q5(mr + vr * tmax + 4 * Math.sign(vr)), q6(mg + vg * tmax + 2 * Math.sign(vg)), q5(mb + vb * tmax + 4 * Math.sign(vb)));
  }
  palette(Math.max(c0, c1), Math.min(c0, c1));
  let e0 = assign(idx);
  let best0 = Math.max(c0, c1);
  let best1 = Math.min(c0, c1);
  // least-squares refit of the endpoints for these indices (IDX_W: weight of the second endpoint)
  let aa = 0;
  let ab = 0;
  let bb = 0;
  let ar = 0;
  let ag = 0;
  let abl = 0;
  let br = 0;
  let bg = 0;
  let bbl = 0;
  for (let i = 0; i < 16; i++) {
    const w = IDX_W[idx[i]];
    const u = 1 - w;
    aa += u * u;
    ab += u * w;
    bb += w * w;
    ar += u * px[i * 3];
    ag += u * px[i * 3 + 1];
    abl += u * px[i * 3 + 2];
    br += w * px[i * 3];
    bg += w * px[i * 3 + 1];
    bbl += w * px[i * 3 + 2];
  }
  const det = aa * bb - ab * ab;
  if (Math.abs(det) > 1e-6) {
    const inv = 1 / det;
    const r0 = (ar * bb - br * ab) * inv;
    const g0 = (ag * bb - bg * ab) * inv;
    const b0 = (abl * bb - bbl * ab) * inv;
    const r1 = (br * aa - ar * ab) * inv;
    const g1 = (bg * aa - ag * ab) * inv;
    const b1 = (bbl * aa - abl * ab) * inv;
    const n0 = pack565(q5(r0), q6(g0), q5(b0));
    const n1 = pack565(q5(r1), q6(g1), q5(b1));
    if (n0 !== n1) {
      palette(Math.max(n0, n1), Math.min(n0, n1));
      const e1 = assign(idx2);
      if (e1 < e0) {
        e0 = e1;
        best0 = Math.max(n0, n1);
        best1 = Math.min(n0, n1);
        idx.set(idx2);
      }
    }
  }
  writeBlock(out, o, best0, best1, idx);
}

/**
 * BC1 blocks (8 bytes per 4x4 block, row-major) of an RGBA8 sRGB raster; W and H multiples of 4.
 * Alpha is ignored (opaque).
 */
export function encodeBC1(src, W, H) {
  const bw = W >> 2;
  const bh = H >> 2;
  const out = new Uint8Array(bw * bh * 8);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      for (let y = 0; y < 4; y++) {
        const s = ((by * 4 + y) * W + bx * 4) * 4;
        for (let x = 0; x < 4; x++) {
          const k = (y * 4 + x) * 3;
          px[k] = src[s + x * 4];
          px[k + 1] = src[s + x * 4 + 1];
          px[k + 2] = src[s + x * 4 + 2];
        }
      }
      encodeBlock(out, (by * bw + bx) * 8);
    }
  }
  return out;
}

/** Decodes BC1 blocks back to RGBA8 (tests / tools). */
export function decodeBC1(data, W, H) {
  const out = new Uint8Array(W * H * 4);
  const bw = W >> 2;
  for (let b = 0; b < data.length / 8; b++) {
    const o = b * 8;
    const c0 = data[o] | (data[o + 1] << 8);
    const c1 = data[o + 2] | (data[o + 3] << 8);
    const bits = data[o + 4] | (data[o + 5] << 8) | (data[o + 6] << 16) | (data[o + 7] << 24);
    palette(c0, c1);
    if (c0 <= c1) {
      // 3-colour mode: entry 2 = average, entry 3 = black
      pal[6] = (pal[0] + pal[3]) / 2;
      pal[7] = (pal[1] + pal[4]) / 2;
      pal[8] = (pal[2] + pal[5]) / 2;
      pal[9] = pal[10] = pal[11] = 0;
    }
    const bx = b % bw;
    const by = (b / bw) | 0;
    for (let i = 0; i < 16; i++) {
      const k = (bits >>> (2 * i)) & 3;
      const p = ((by * 4 + (i >> 2)) * W + bx * 4 + (i & 3)) * 4;
      out[p] = Math.round(pal[k * 3]);
      out[p + 1] = Math.round(pal[k * 3 + 1]);
      out[p + 2] = Math.round(pal[k * 3 + 2]);
      out[p + 3] = 255;
    }
  }
  return out;
}

/**
 * Pads an RGBA8 sRGB raster to multiples of `pad`, builds its mip chain (as long as the levels stay
 * multiples of 4 and at least 4 texels) and BC1-encodes every level.
 * @param {Uint8Array|Uint8ClampedArray} rgba
 * @returns {{width:number, height:number, srcWidth:number, srcHeight:number,
 *            mipmaps:{data:Uint8Array, width:number, height:number}[]}}
 *   width/height: padded size; the raster fills uv [0, srcWidth/width] x [0, srcHeight/height]
 */
export function compressImageBC1(rgba, w, h, { pad = BC1_PAD } = {}) {
  const W = Math.ceil(w / pad) * pad;
  const H = Math.ceil(h / pad) * pad;
  let level = padRGBA(rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length), w, h, W, H);
  let lw = W;
  let lh = H;
  const mipmaps = [];
  for (;;) {
    mipmaps.push({ data: encodeBC1(level, lw, lh), width: lw, height: lh });
    if (lw % 8 || lh % 8 || lw < 8 || lh < 8) break; // the next level would not be a multiple of 4
    level = downsampleRGBA(level, lw, lh);
    lw >>= 1;
    lh >>= 1;
  }
  return { width: W, height: H, srcWidth: w, srcHeight: h, mipmaps };
}
