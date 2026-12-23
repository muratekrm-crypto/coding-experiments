/**
 * Loads packs: typed arrays in one .wasm file, written by art/kit/pack.py or tools/lib/pack.mjs. The format is
 * described in docs/architecture.md, 7.1. The data is unpacked while it arrives, straight into its final place.
 */

const LISTS = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array };
type ListName = keyof typeof LISTS;
export type List = InstanceType<(typeof LISTS)[ListName]>;

export interface Pack<Meta = unknown> {
  kind: string;
  name: string;
  /** Views into one buffer that the pack has for itself. */
  blocks: Record<string, List>;
  meta: Meta;
}

interface Head {
  kind: string;
  name: string;
  blocks: Record<string, { type: ListName; n: number; off: number; filter?: 'shuffle' }>;
  meta: unknown;
}

const VERSION = 1;
const DEFLATED = 1;

/** `onBytes` hears how many bytes have arrived since the last call. */
export async function loadPack<Meta>(url: string, onBytes?: (count: number) => void): Promise<Pack<Meta>> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url} cannot be loaded (${response.status})`);
  try {
    return await readPack<Meta>(response.body, onBytes);
  } catch (error) {
    throw new Error(`${url} is damaged`, { cause: error });
  }
}

export async function readPack<Meta>(file: ReadableStream<Uint8Array<ArrayBuffer>>, onBytes?: (count: number) => void): Promise<Pack<Meta>> {
  const source = file.getReader();
  let arrived = new Uint8Array(0);

  /** The first `count` bytes of the file. What comes after them stays in `arrived` as well. */
  async function first(count: number): Promise<DataView> {
    while (arrived.length < count) {
      const { value, done } = await source.read();
      if (done) throw new Error('The file ends too early');
      onBytes?.(value.length);
      const longer = new Uint8Array(arrived.length + value.length);
      longer.set(arrived);
      longer.set(value, arrived.length);
      arrived = longer;
    }
    return new DataView(arrived.buffer, 0, count);
  }

  // Eight bytes of an empty module, a zero for "custom section", its size, and its name "sc" with a length before it.
  const start = await first(20);
  if (start.getUint32(0) !== 0x0061736d || start.getUint8(8) !== 0) throw new Error('This is not a pack');
  let at = 9;
  while (start.getUint8(at) > 0x7f) at++;
  at += 4;

  const numbers = await first(at + 16);
  if (numbers.getUint32(at) !== 0x5343504b || numbers.getUint32(at + 4, true) !== VERSION) throw new Error(`This is not a pack of version ${VERSION}`);
  const isDeflated = (numbers.getUint32(at + 8, true) & DEFLATED) !== 0;
  const bodyAt = at + 16 + numbers.getUint32(at + 12, true);
  await first(bodyAt);
  const head = JSON.parse(new TextDecoder().decode(arrived.subarray(at + 16, bodyAt))) as Head;

  const rest = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start: (controller) => controller.enqueue(arrived.slice(bodyAt)),
    async pull(controller) {
      const { value, done } = await source.read();
      if (done) return controller.close();
      onBytes?.(value.length);
      controller.enqueue(value);
    },
  });
  const body = await collect(isDeflated ? rest.pipeThrough(new DecompressionStream('deflate-raw')) : rest, sizeOf(head));

  const blocks: Record<string, List> = {};
  for (const [name, { type, n, off, filter }] of Object.entries(head.blocks)) {
    const ListOfType = LISTS[type];
    if (filter === 'shuffle') unshuffle(body.subarray(off, off + n * ListOfType.BYTES_PER_ELEMENT), ListOfType.BYTES_PER_ELEMENT);
    blocks[name] = new ListOfType(body.buffer, off, n);
  }
  return { kind: head.kind, name: head.name, blocks, meta: head.meta as Meta };
}

/** Bytes of the unpacked body: up to the end of the last block, in steps of four. */
function sizeOf(head: Head): number {
  const ends = Object.values(head.blocks).map(({ type, n, off }) => off + n * LISTS[type].BYTES_PER_ELEMENT);
  return Math.ceil(Math.max(0, ...ends) / 4) * 4;
}

async function collect(stream: ReadableStream<Uint8Array>, size: number): Promise<Uint8Array<ArrayBuffer>> {
  const body = new Uint8Array(size);
  let filled = 0;
  for (const reader = stream.getReader(); ; ) {
    const { value, done } = await reader.read();
    if (done) break;
    if (filled + value.length > size) throw new Error('The file is longer than its blocks');
    body.set(value, filled);
    filled += value.length;
  }
  if (filled < size) throw new Error('The file ends too early');
  return body;
}

/** The bytes were regrouped to compress better: first the first bytes of all numbers, then all second bytes, and so on. */
function unshuffle(bytes: Uint8Array, size: number): void {
  const grouped = bytes.slice();
  const count = bytes.length / size;
  for (let k = 0; k < size; k++) for (let i = 0; i < count; i++) bytes[i * size + k] = grouped[k * count + i] as number;
}
