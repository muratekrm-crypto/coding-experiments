/**
 * Packs: typed arrays in one file that the page may load, see docs/architecture.md, section 13. The same as
 * art/kit/pack.py, for tools in Node: sounds, labels, checks.
 */
import { deflateRawSync, inflateRawSync } from 'node:zlib';

const TYPES = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array };
/** Half floats are only written by Python. Here they are read as their bits, which is what the graphics card wants. */
const READ_TYPES = { ...TYPES, f16: Uint16Array };

const EMPTY_MODULE = Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]);
const SECTION = Buffer.from('utw');
const VERSION = 1;
const DEFLATED = 1;

/** Returns the file. `blocks` are typed arrays by name, `meta` is any JSON. */
export function writePack({ kind, name, blocks, meta = null }, { compress = true } = {}) {
  const table = {};
  const parts = [];
  let size = 0;
  for (const [block, array] of Object.entries(blocks)) {
    const type = Object.keys(TYPES).find((key) => array instanceof TYPES[key]);
    if (!type) throw new TypeError(`${name}: block ${block} is not one of ${Object.keys(TYPES).join(', ')}`);
    let data = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    table[block] = { type, n: array.length, off: size };
    if (compress && array.BYTES_PER_ELEMENT > 1) {
      const shuffled = shuffle(data, array.BYTES_PER_ELEMENT);
      if (deflateRawSync(shuffled).length < deflateRawSync(data).length) {
        table[block].filter = 'shuffle';
        data = shuffled;
      }
    }
    const padding = Buffer.alloc(-data.length & 3);
    parts.push(data, padding);
    size += data.length + padding.length;
  }

  const text = Buffer.from(JSON.stringify({ kind, name, blocks: table, meta }));
  const body = Buffer.concat(parts);
  const head = Buffer.alloc(16);
  head.write('UTWP');
  head.writeUInt32LE(VERSION, 4);
  head.writeUInt32LE(compress ? DEFLATED : 0, 8);
  head.writeUInt32LE(text.length, 12);
  const content = Buffer.concat([leb(SECTION.length), SECTION, head, text, compress ? deflateRawSync(body, { level: 9 }) : body]);
  return Buffer.concat([EMPTY_MODULE, Buffer.from([0]), leb(content.length), content]);
}

/** The way back, from the bytes of a file. */
export function readPack(file) {
  const bytes = Buffer.from(file);
  if (!bytes.subarray(0, 8).equals(EMPTY_MODULE) || bytes[8] !== 0) throw new Error('This is not a pack');
  const section = readLeb(bytes, 9);
  if (section.end + section.number !== bytes.length) throw new Error('This pack is cut off or has something behind its end');
  const label = readLeb(bytes, section.end);
  const head = bytes.subarray(label.end + label.number);
  if (head.toString('latin1', 0, 4) !== 'UTWP' || head.readUInt32LE(4) !== VERSION) throw new Error(`This is not a pack of version ${VERSION}`);
  const bodyAt = 16 + head.readUInt32LE(12);
  const { kind, name, blocks: table, meta } = JSON.parse(head.toString('utf8', 16, bodyAt));
  const packed = head.subarray(bodyAt);
  const body = head.readUInt32LE(8) & DEFLATED ? inflateRawSync(packed) : packed;

  const blocks = {};
  for (const [block, { type, n, off, filter }] of Object.entries(table)) {
    const List = READ_TYPES[type];
    let data = body.subarray(off, off + n * List.BYTES_PER_ELEMENT);
    if (filter === 'shuffle') data = unshuffle(data, List.BYTES_PER_ELEMENT);
    // Copied, because numbers must begin at a multiple of their size.
    blocks[block] = new List(Uint8Array.from(data).buffer);
  }
  return { kind, name, blocks, meta };
}

/** First the first bytes of all numbers, then all second bytes, and so on. */
function shuffle(data, size) {
  const count = data.length / size;
  const result = Buffer.alloc(data.length);
  for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) result[k * count + i] = data[i * size + k];
  return result;
}

function unshuffle(data, size) {
  return shuffle(data, data.length / size || 1);
}

/** WebAssembly writes sizes in groups of seven bits, the lowest first. */
function leb(number) {
  const groups = [];
  let rest = number;
  while (rest > 0x7f) {
    groups.push((rest & 0x7f) | 0x80);
    rest >>>= 7;
  }
  return Buffer.from([...groups, rest]);
}

function readLeb(bytes, start) {
  let number = 0;
  for (let i = 0; ; i++) {
    const group = bytes[start + i];
    number |= (group & 0x7f) << (7 * i);
    if (group < 0x80) return { number, end: start + i + 1 };
  }
}
