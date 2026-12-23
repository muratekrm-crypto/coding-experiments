/** Text and hashes that are the same for equal data, for comparing two worlds and for seeding random streams. */

/** Two well mixed 32-bit numbers from a text (cyrb53 by bryc, public domain). */
export function hashText(text: string): [number, number] {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [a >>> 0, b >>> 0];
}

/** Fingerprint of plain data: 16 hexadecimal digits. */
export function hash(value: unknown): string {
  return hashText(stableStringify(value))
    .map((part) => part.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * JSON with sorted keys. Throws and names the place if the data could not be saved as it is
 * (undefined, NaN, functions, class instances, cycles).
 * Only for comparing: save with JSON.stringify, which keeps the order the simulation walks in.
 */
export function stableStringify(value: unknown): string {
  return write(value, '', 0);
}

function write(value: unknown, at: string, depth: number): string {
  if (value === null || typeof value === 'boolean') return String(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw notPlain(at, String(value));
    return JSON.stringify(value);
  }
  if (typeof value !== 'object') throw notPlain(at, `a value of type ${typeof value}`);
  if (depth > 60) throw notPlain(at, 'a cycle, or data nested too deeply');
  if (Array.isArray(value)) {
    return `[${Array.from(value, (item, i) => write(item, `${at}[${i}]`, depth + 1)).join(',')}]`;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw notPlain(at, 'an instance of a class');
  const fields = Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1));
  const texts = fields.map(([key, item]) => `${JSON.stringify(key)}:${write(item, at ? `${at}.${key}` : key, depth + 1)}`);
  return `{${texts.join(',')}}`;
}

function notPlain(at: string, what: string): TypeError {
  return new TypeError(`Not plain data at ${at || 'the top'}: ${what}`);
}
