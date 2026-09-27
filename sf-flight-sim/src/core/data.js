// Data files live in public/data/ and are served at ./data/. ALWAYS load them through these helpers
// (never a bare fetch): the same code then works in dev, in the static build and in the claude.ai
// artifact build, whose host only serves web types — there every `*.bin` ships as `*.bin.b64.txt`
// (built with VITE_ARTIFACT=1, see tools/artifact.mjs) and loadBinary() decodes it transparently.

const ARTIFACT = !!import.meta.env?.VITE_ARTIFACT;

/** URL of public/data/<name> for the running build. */
export function dataUrl(name) {
  const base = import.meta.env?.BASE_URL ?? './';
  return `${base}data/${name}`;
}

async function fetchChecked(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
  return res;
}

/** Reads a Response body fully, reporting progress 0..1 when the size is known. */
async function readBody(res, onProgress) {
  const total = Number(res.headers.get('content-length')) || 0;
  if (!onProgress || !res.body || !total) {
    const buf = await res.arrayBuffer();
    onProgress?.(1);
    return new Uint8Array(buf);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(got / total, 1));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  onProgress(1);
  return out;
}

function base64ToBytes(text) {
  const clean = text.replace(/\s+/g, '');
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(clean);
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Loads public/data/<name> as an ArrayBuffer.
 * @param {string} name e.g. 'terrain.bin'
 * @param {{onProgress?:(f:number)=>void, signal?:AbortSignal}} [opts]
 */
export async function loadBinary(name, { onProgress, signal } = {}) {
  if (ARTIFACT && name.endsWith('.bin')) {
    const res = await fetchChecked(dataUrl(`${name}.b64.txt`), signal);
    const bytes = await readBody(res, onProgress);
    return base64ToBytes(new TextDecoder().decode(bytes)).buffer;
  }
  const res = await fetchChecked(dataUrl(name), signal);
  return (await readBody(res, onProgress)).buffer;
}

/** Loads public/data/<name> as parsed JSON. */
export async function loadJSON(name, { signal } = {}) {
  return (await fetchChecked(dataUrl(name), signal)).json();
}

/**
 * Loads an image (png/jpg/webp) from public/data as an ImageBitmap with NO colour-space conversion
 * and NO premultiplication (safe for data rasters). flipY defaults to false: row 0 = top of file.
 */
export async function loadImageBitmap(name, { flipY = false, signal } = {}) {
  const blob = await (await fetchChecked(dataUrl(name), signal)).blob();
  return createImageBitmap(blob, {
    imageOrientation: flipY ? 'flipY' : 'from-image',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
}

/** Loads an image and returns its raw RGBA pixels: { width, height, data: Uint8ClampedArray }. */
export async function loadImagePixels(name, opts) {
  const bmp = await loadImageBitmap(name, opts);
  const canvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(bmp.width, bmp.height)
      : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const g = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  g.drawImage(bmp, 0, 0);
  const img = g.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close?.();
  return { width: img.width, height: img.height, data: img.data };
}
