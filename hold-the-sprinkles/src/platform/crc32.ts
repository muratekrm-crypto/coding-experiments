// CRC-32 (the IEEE polynomial used by zip and PNG), for save checksums. A save
// carries one sum for each of its parts and one over those sums, so a damaged
// record is caught when it is read, and a part that did not change since the
// last save keeps the sum it was given when it was compressed.

const TABLE = ((): Uint32Array => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 of the bytes; pass an earlier result as `crc` to continue it over more bytes. */
export function crc32(bytes: Uint8Array, crc = 0): number {
  let c = (crc ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const utf8 = new TextEncoder();

/** CRC-32 of a string's UTF-8 bytes. */
export function crc32Text(text: string): number {
  return crc32(utf8.encode(text));
}

/** CRC-32 of a list of 32-bit numbers, little-endian, as one would write them to a file. */
export function crc32Words(words: readonly number[]): number {
  const bytes = new Uint8Array(words.length * 4);
  for (let i = 0; i < words.length; i++) {
    const w = words[i] >>> 0;
    bytes[i * 4] = w & 0xff;
    bytes[i * 4 + 1] = (w >>> 8) & 0xff;
    bytes[i * 4 + 2] = (w >>> 16) & 0xff;
    bytes[i * 4 + 3] = w >>> 24;
  }
  return crc32(bytes);
}
