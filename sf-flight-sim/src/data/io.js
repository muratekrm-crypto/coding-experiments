// Shared binary input helpers for the data loaders (src/data/*.js).

/**
 * Anything a data loader accepts as its source.
 * - string | URL: fetched with `fetch()` (use `ctx.dataUrl('buildings.bin')` in the app)
 * - ArrayBuffer | ArrayBufferView (e.g. a Node Buffer read with fs in tests)
 * - Response | Blob
 * @typedef {string | URL | ArrayBuffer | ArrayBufferView | Response | Blob} DataSource
 */

/**
 * Resolve a {@link DataSource} to an ArrayBuffer.
 * @param {DataSource} src
 * @returns {Promise<ArrayBuffer>}
 */
export async function readBinary(src) {
  if (src instanceof ArrayBuffer) return src;
  if (ArrayBuffer.isView(src)) {
    return src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength);
  }
  if (typeof Response !== 'undefined' && src instanceof Response) {
    if (!src.ok) throw new Error(`data fetch failed: ${src.status} ${src.url}`);
    return src.arrayBuffer();
  }
  if (typeof Blob !== 'undefined' && src instanceof Blob) return src.arrayBuffer();
  if (typeof src === 'string' || (typeof URL !== 'undefined' && src instanceof URL)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`data fetch failed: ${res.status} ${String(src)}`);
    return res.arrayBuffer();
  }
  throw new TypeError('readBinary: unsupported source ' + Object.prototype.toString.call(src));
}

/**
 * Inflate a zlib ('deflate') stream using the platform DecompressionStream
 * (browsers, Node >= 18). Returns an ArrayBuffer.
 * @param {Uint8Array} bytes
 * @returns {Promise<ArrayBuffer>}
 */
export async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is not available in this environment');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Response(stream).arrayBuffer();
}
