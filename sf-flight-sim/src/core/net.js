// Network helpers for loading baked data. All URLs are resolved relative to the page
// (works in dev, in dist/ and when published as a multi-file web artifact).

export function resolveUrl(path) {
  return new URL(path, document.baseURI).toString();
}

/** fetch -> ArrayBuffer with byte progress callback (loaded, total|0). */
export async function fetchArrayBuffer(path, onProgress) {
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
