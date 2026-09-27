// Asset loading helpers. All paths are relative to the page (dev server, dist/, web artifact).
//
// Packed builds: the web-artifact host only serves standard media types, so tools/build.mjs wraps
// every binary file (.bin .glb .dat .ktx2 ...) into a lossless grayscale PNG container
// ("<name>.png") and writes files.json { originalPath: packedPath }. fetchArrayBuffer() consults
// that map and unwraps transparently, so modules always request ORIGINAL paths.

let fileMap = null;

export function resolveUrl(path) { return new URL(path, document.baseURI).toString(); }

/** Load files.json once (missing in dev -> identity mapping). */
export async function initFileMap() {
  if (fileMap) return fileMap;
  if (document.querySelector('script[type=importmap]')) { fileMap = {}; return fileMap; } // dev: unpacked files
  try {
    const res = await fetch(resolveUrl('files.json'));
    fileMap = res.ok ? await res.json() : {};
  } catch { fileMap = {}; }
  return fileMap;
}
export function mapPath(path) { return (fileMap && fileMap[path]) || path; }

/** fetch -> ArrayBuffer (original bytes) with progress(loaded, total). */
export async function fetchArrayBuffer(path, onProgress) {
  const mapped = mapPath(path);
  const buf = await fetchRaw(mapped, onProgress);
  return mapped !== path && mapped.endsWith('.png') ? unwrapPngPayload(buf) : buf;
}

async function fetchRaw(path, onProgress) {
  const res = await fetch(resolveUrl(path));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !onProgress) return res.arrayBuffer();
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); loaded += value.byteLength; onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out.buffer;
}

export async function fetchJSON(path) {
  const res = await fetch(resolveUrl(mapPath(path)));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.json();
}
export async function fetchText(path) {
  const res = await fetch(resolveUrl(mapPath(path)));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.text();
}

/** Image -> ImageBitmap without colour-space conversion / premultiply (exact pixels). */
export async function fetchImageBitmap(path, { flipY = false } = {}) {
  const res = await fetch(resolveUrl(mapPath(path)));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  const blob = await res.blob();
  return createImageBitmap(blob, { imageOrientation: flipY ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/** zlib ('deflate'), raw ('deflate-raw') or 'gzip' via native DecompressionStream. */
export async function inflate(buffer, format = 'deflate') {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream(format));
  return new Response(stream).arrayBuffer();
}

/**
 * Unwrap a payload PNG written by tools/build.mjs: 8-bit grayscale, filter 0 on every row,
 * pixel bytes = [u32 LE length lo, u32 LE length hi, payload..., zero padding].
 */
export async function unwrapPngPayload(buffer) {
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (u8[i] !== SIG[i]) throw new Error('payload PNG: bad signature');
  let off = 8, width = 0, height = 0, zlen = 0;
  const idat = [];
  while (off + 8 <= u8.length) {
    const len = dv.getUint32(off);
    const type = String.fromCharCode(u8[off + 4], u8[off + 5], u8[off + 6], u8[off + 7]);
    if (type === 'IHDR') { width = dv.getUint32(off + 8); height = dv.getUint32(off + 12); }
    else if (type === 'IDAT') { idat.push(u8.subarray(off + 8, off + 8 + len)); zlen += len; }
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const z = new Uint8Array(zlen);
  let o = 0;
  for (const c of idat) { z.set(c, o); o += c.length; }
  const raw = new Uint8Array(await inflate(z, 'deflate'));
  const stride = width + 1;
  if (raw.length < stride * height) throw new Error('payload PNG: truncated');
  const px = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) px.set(raw.subarray(r * stride + 1, (r + 1) * stride), r * width);
  const lo = (px[0] | (px[1] << 8) | (px[2] << 16) | (px[3] << 24)) >>> 0;
  const hi = (px[4] | (px[5] << 8) | (px[6] << 16) | (px[7] << 24)) >>> 0;
  return px.slice(8, 8 + lo + hi * 4294967296).buffer;
}

/** Read RGBA pixels of an ImageBitmap/image. */
export function readPixels(img) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(img.width, img.height) : Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height).data;
}

export function nextFrame() { return new Promise((r) => requestAnimationFrame(() => r())); }
