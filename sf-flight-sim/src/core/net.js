// Network helpers for loading baked data. All URLs are resolved relative to the page
// (works in dev, in dist/ and when published as a multi-file web artifact).

export function resolveUrl(path) {
  return new URL(path, document.baseURI).toString();
}

/**
 * fetch -> ArrayBuffer with byte progress callback (loaded, total|0).
 * Files named `*.bin.png` are binary payloads wrapped in a lossless grayscale PNG container by
 * tools/build.mjs (the web-artifact host only serves standard media types); they are unwrapped
 * here with our own PNG reader (no canvas / colour management), so callers get the original bytes.
 */
export async function fetchArrayBuffer(path, onProgress) {
  const buf = await fetchRaw(path, onProgress);
  return path.endsWith('.bin.png') ? unwrapPngPayload(buf) : buf;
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
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out.buffer;
}

/**
 * Unwrap a payload PNG written by tools/build.mjs: 8-bit grayscale, filter 0 on every row,
 * first 8 pixel bytes = payload length (uint32 LE lo, hi), then the payload bytes.
 */
export async function unwrapPngPayload(buffer) {
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) if (u8[i] !== SIG[i]) throw new Error('payload PNG: bad signature');
  let off = 8, width = 0, height = 0;
  const idat = [];
  let idatLen = 0;
  while (off + 8 <= u8.length) {
    const len = dv.getUint32(off);
    const type = String.fromCharCode(u8[off + 4], u8[off + 5], u8[off + 6], u8[off + 7]);
    const data = u8.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { width = dv.getUint32(off + 8); height = dv.getUint32(off + 12); }
    else if (type === 'IDAT') { idat.push(data); idatLen += len; }
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const z = new Uint8Array(idatLen);
  let o = 0;
  for (const c of idat) { z.set(c, o); o += c.length; }
  const raw = new Uint8Array(await inflate(z, 'deflate'));
  const stride = width + 1;
  if (raw.length < stride * height) throw new Error('payload PNG: truncated');
  const pixels = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) {
    if (raw[r * stride] !== 0) throw new Error('payload PNG: unexpected row filter');
    pixels.set(raw.subarray(r * stride + 1, r * stride + stride), r * width);
  }
  const n = pixels[0] | (pixels[1] << 8) | (pixels[2] << 16) | (pixels[3] << 24);
  const nHi = pixels[4] | (pixels[5] << 8) | (pixels[6] << 16) | (pixels[7] << 24);
  const len = (n >>> 0) + nHi * 4294967296;
  return pixels.slice(8, 8 + len).buffer;
}

export async function fetchJSON(path) {
  const res = await fetch(resolveUrl(path));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.json();
}

/**
 * Inflate zlib ('deflate'), raw deflate ('deflate-raw') or gzip ('gzip') data using the
 * native DecompressionStream (Chrome 80+, Safari 16.4+, Firefox 113+).
 */
export async function inflate(buffer, format = 'deflate') {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const ds = new DecompressionStream(format);
  const stream = new Blob([u8]).stream().pipeThrough(ds);
  return new Response(stream).arrayBuffer();
}

/** Load an image as ImageBitmap without color-space conversion / premultiply (safe for data images). */
export async function fetchImageBitmap(path, { flipY = false } = {}) {
  const res = await fetch(resolveUrl(path));
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  const blob = await res.blob();
  return createImageBitmap(blob, {
    imageOrientation: flipY ? 'flipY' : 'from-image',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
}

/** Read the pixels of an ImageBitmap / image into a Uint8ClampedArray (RGBA). */
export function readPixels(img) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(img.width, img.height) : Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const ctx = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height).data;
}

/** Yield to the browser (lets the loading screen repaint during long init work). */
export function nextFrame() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}
