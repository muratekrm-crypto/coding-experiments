/**
 * A shop as one line of text, and back. The line can be kept, sent in a letter and pasted again:
 *
 *   SC1.<how>.<checksum>.<header>.<body>
 *
 * how       z: the body is packed (raw deflate, base64url). j: it is the plain JSON.
 * checksum  over everything else. One changed or missing character, and the line is refused. Later formats keep this
 *           beginning, so that a line from a newer build is not taken for a damaged one.
 * header    JSON in base64url, readable without touching the body.
 *
 * The codec knows nothing about the state but that it is plain data.
 */
import { hashText } from '../shared/hash';
import { toHeader, type Header } from './header';

const FORMAT = 'SC1';
/** Bytes that are packed at once: well under a millisecond of work. */
const PORTION = 32 * 1024;

/** `damaged`: not what was written. `newer`: written by a later build than this one. `silent`: it could not be read at all. */
export type Fault = 'damaged' | 'newer' | 'silent';

export class SaveError extends Error {
  readonly fault: Fault;
  constructor(fault: Fault, message: string) {
    super(message);
    this.name = 'SaveError';
    this.fault = fault;
  }
}

/** The state of some build, before it is lifted to this one. */
export type OldState = Record<string, unknown> & { version: number };

/**
 * Packs `json`, the state as it was at one moment. `rest` is awaited between any two portions of the work, so that the
 * page can draw in between; the text it works on cannot change meanwhile.
 */
export async function encode(header: Header, json: string, rest: () => Promise<void> = async () => undefined): Promise<string> {
  const head = toBase64(new TextEncoder().encode(JSON.stringify(header)));
  await rest();
  let body: string;
  try {
    const packed = await deflate(new TextEncoder().encode(json), rest);
    await rest();
    body = toBase64(packed);
  } catch {
    // An old browser without this kind of packing. Longer, but nothing is lost.
    return line('j', head, json);
  }
  await rest();
  return line('z', head, body);
}

/** At once and unpacked, for the moment in which the page goes away: packing takes several turns, and there may be none left. */
export function encodeNow(header: Header, json: string): string {
  return line('j', toBase64(new TextEncoder().encode(JSON.stringify(header))), json);
}

/** Only the header, without a look at the rest. null if there is none to be read. */
export function readHeader(text: string): Header | null {
  try {
    return toHeader(JSON.parse(fromBase64Text(cut(text).head)));
  } catch {
    return null;
  }
}

/** Throws a SaveError unless every character is as it was written. */
export async function decode(text: string): Promise<{ header: Header; state: OldState }> {
  const { format, how, sum, body, rest } = cut(text);
  if (sum !== checksum(`${format}.${how}.${rest}`)) throw new SaveError('damaged', 'The checksum is wrong');
  if (format !== FORMAT || !'zj'.includes(how)) throw new SaveError('newer', `The format ${format}.${how} is unknown`);
  const header = readHeader(text);
  if (!header) throw new SaveError('damaged', 'The header cannot be read');
  let state: unknown;
  try {
    state = JSON.parse(how === 'z' ? new TextDecoder().decode(await inflate(fromBase64(body))) : body);
  } catch (error) {
    throw new SaveError('damaged', `The body cannot be read: ${String(error)}`);
  }
  if (typeof state !== 'object' || state === null || !Number.isInteger((state as OldState).version)) {
    throw new SaveError('damaged', 'There is no state in it');
  }
  return { header, state: state as OldState };
}

/** 16 hexadecimal digits. */
export function checksum(text: string): string {
  return hashText(text)
    .map((part) => part.toString(16).padStart(8, '0'))
    .join('');
}

function line(how: 'z' | 'j', head: string, body: string): string {
  const rest = `${head}.${body}`;
  return `${FORMAT}.${how}.${checksum(`${FORMAT}.${how}.${rest}`)}.${rest}`;
}

function cut(text: string) {
  const match = /^((SC\d+)\.([a-z])\.([0-9a-f]{16})\.)([\w-]+)\./.exec(text);
  if (!match) throw new SaveError('damaged', 'This is no saved shop');
  const [start, front = '', format = '', how = '', sum = '', head = ''] = match;
  return { format, how, sum, head, body: text.slice(start.length), rest: text.slice(front.length) };
}

/* ------------------------------------------------------------------ bytes */

async function deflate(bytes: Uint8Array<ArrayBuffer>, rest: () => Promise<void>): Promise<Uint8Array> {
  const { readable, writable } = new CompressionStream('deflate-raw');
  const writer = writable.getWriter();
  const write = async () => {
    for (let from = 0; from < bytes.length; from += PORTION) {
      await writer.write(bytes.subarray(from, from + PORTION));
      await rest();
    }
    await writer.close();
  };
  const [packed] = await Promise.all([collect(readable), write()]);
  return packed;
}

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const { readable, writable } = new DecompressionStream('deflate-raw');
  const writer = writable.getWriter();
  const write = async () => {
    await writer.write(bytes);
    await writer.close();
  };
  const [unpacked] = await Promise.all([collect(readable), write()]);
  return unpacked;
}

async function collect(readable: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const reader = readable.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) parts.push(next.value);
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** The kind without + / =, which survives letters and addresses. */
function toBase64(bytes: Uint8Array): string {
  const step = 3 * 8192;
  let text = '';
  for (let from = 0; from < bytes.length; from += step) text += btoa(String.fromCharCode(...bytes.subarray(from, from + step)));
  return text.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function fromBase64Text(text: string): string {
  return new TextDecoder().decode(fromBase64(text));
}
