/**
 * Fractional indexing (after David Greenspan / rocicorp's `fractional-indexing`).
 *
 * Produces string keys that sort lexicographically (byte order) such that a new key can
 * always be generated strictly between any two existing keys, so reordering a board
 * column or a page tree touches exactly one row and never requires renumbering.
 *
 * Database columns holding these keys MUST use `COLLATE "C"` so PostgreSQL compares
 * bytes exactly like JavaScript's `<` operator (see migration `sort_key_collation`).
 *
 * Key format: an "integer part" whose first character encodes its length
 * (`a`..`z` positive, `A`..`Z` negative) followed by an optional fractional part
 * that never ends in the zero digit.
 */

export const BASE_62_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ZERO = BASE_62_DIGITS[0] as string;
const SMALLEST_INTEGER = 'A' + ZERO.repeat(26);

function digitAt(s: string, i: number): string {
  const c = s[i];
  if (c === undefined) throw new Error(`fractional-index: index ${i} out of range`);
  return c;
}

function midpoint(a: string, b: string | null): string {
  if (b !== null && a >= b) throw new Error(`fractional-index: ${a} >= ${b}`);
  if (a.slice(-1) === ZERO || (b !== null && b.slice(-1) === ZERO)) {
    throw new Error('fractional-index: trailing zero');
  }
  if (b !== null) {
    let n = 0;
    while ((a[n] ?? ZERO) === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const digitA = a.length > 0 ? BASE_62_DIGITS.indexOf(digitAt(a, 0)) : 0;
  const digitB = b !== null ? BASE_62_DIGITS.indexOf(digitAt(b, 0)) : BASE_62_DIGITS.length;
  if (digitB - digitA > 1) {
    const mid = Math.round(0.5 * (digitA + digitB));
    return digitAt(BASE_62_DIGITS, mid);
  }
  if (b !== null && b.length > 1) return b.slice(0, 1);
  return digitAt(BASE_62_DIGITS, digitA) + midpoint(a.slice(1), null);
}

function integerLength(head: string): number {
  if (head >= 'a' && head <= 'z') return head.charCodeAt(0) - 'a'.charCodeAt(0) + 2;
  if (head >= 'A' && head <= 'Z') return 'Z'.charCodeAt(0) - head.charCodeAt(0) + 2;
  throw new Error(`fractional-index: invalid key head ${JSON.stringify(head)}`);
}

function integerPart(key: string): string {
  const len = integerLength(digitAt(key, 0));
  if (len > key.length) throw new Error(`fractional-index: invalid key ${JSON.stringify(key)}`);
  return key.slice(0, len);
}

function assertValidKey(key: string): void {
  if (key.length === 0) throw new Error('fractional-index: empty key');
  if (key === SMALLEST_INTEGER) throw new Error(`fractional-index: invalid key ${key}`);
  for (const ch of key) {
    if (!BASE_62_DIGITS.includes(ch)) {
      throw new Error(`fractional-index: invalid character in ${JSON.stringify(key)}`);
    }
  }
  const i = integerPart(key);
  const f = key.slice(i.length);
  if (f.slice(-1) === ZERO) throw new Error(`fractional-index: invalid key ${key}`);
}

export function isValidOrderKey(key: string): boolean {
  try {
    assertValidKey(key);
    return true;
  } catch {
    return false;
  }
}

function incrementInteger(x: string): string | null {
  const head = digitAt(x, 0);
  const digs = x.slice(1).split('');
  let carry = true;
  for (let i = digs.length - 1; carry && i >= 0; i--) {
    const d = BASE_62_DIGITS.indexOf(digs[i] as string) + 1;
    if (d === BASE_62_DIGITS.length) {
      digs[i] = ZERO;
    } else {
      digs[i] = digitAt(BASE_62_DIGITS, d);
      carry = false;
    }
  }
  if (!carry) return head + digs.join('');
  if (head === 'Z') return 'a' + ZERO;
  if (head === 'z') return null;
  const h = String.fromCharCode(head.charCodeAt(0) + 1);
  if (h > 'a') digs.push(ZERO);
  else digs.pop();
  return h + digs.join('');
}

function decrementInteger(x: string): string | null {
  const head = digitAt(x, 0);
  const digs = x.slice(1).split('');
  const maxDigit = BASE_62_DIGITS.slice(-1);
  let borrow = true;
  for (let i = digs.length - 1; borrow && i >= 0; i--) {
    const d = BASE_62_DIGITS.indexOf(digs[i] as string) - 1;
    if (d === -1) {
      digs[i] = maxDigit;
    } else {
      digs[i] = digitAt(BASE_62_DIGITS, d);
      borrow = false;
    }
  }
  if (!borrow) return head + digs.join('');
  if (head === 'a') return 'Z' + maxDigit;
  if (head === 'A') return null;
  const h = String.fromCharCode(head.charCodeAt(0) - 1);
  if (h < 'Z') digs.push(maxDigit);
  else digs.pop();
  return h + digs.join('');
}

/**
 * Returns a key strictly between `a` and `b`. `null` means "unbounded" on that side:
 * `keyBetween(null, null)` gives a first key, `keyBetween(last, null)` appends.
 */
export function keyBetween(a: string | null, b: string | null): string {
  if (a !== null) assertValidKey(a);
  if (b !== null) assertValidKey(b);
  if (a !== null && b !== null && a >= b) {
    throw new Error(`fractional-index: ${a} >= ${b}`);
  }
  if (a === null) {
    if (b === null) return 'a' + ZERO;
    const ib = integerPart(b);
    const fb = b.slice(ib.length);
    if (ib === SMALLEST_INTEGER) return ib + midpoint('', fb);
    if (ib < b) return ib;
    const res = decrementInteger(ib);
    if (res === null) throw new Error('fractional-index: cannot decrement any more');
    return res;
  }
  if (b === null) {
    const ia = integerPart(a);
    const fa = a.slice(ia.length);
    const i = incrementInteger(ia);
    return i === null ? ia + midpoint(fa, null) : i;
  }
  const ia = integerPart(a);
  const fa = a.slice(ia.length);
  const ib = integerPart(b);
  const fb = b.slice(ib.length);
  if (ia === ib) return ia + midpoint(fa, fb);
  const i = incrementInteger(ia);
  if (i === null) throw new Error('fractional-index: cannot increment any more');
  if (i < b) return i;
  return ia + midpoint(fa, null);
}

/** Returns `n` ascending keys strictly between `a` and `b`, spread evenly. */
export function keysBetween(a: string | null, b: string | null, n: number): string[] {
  if (n === 0) return [];
  if (n === 1) return [keyBetween(a, b)];
  if (b === null) {
    let c = keyBetween(a, b);
    const result = [c];
    for (let i = 0; i < n - 1; i++) {
      c = keyBetween(c, b);
      result.push(c);
    }
    return result;
  }
  if (a === null) {
    let c = keyBetween(a, b);
    const result = [c];
    for (let i = 0; i < n - 1; i++) {
      c = keyBetween(a, c);
      result.push(c);
    }
    return result.reverse();
  }
  const mid = Math.floor(n / 2);
  const c = keyBetween(a, b);
  return [...keysBetween(a, c, mid), c, ...keysBetween(c, b, n - mid - 1)];
}

/** Byte-order comparison matching PostgreSQL `COLLATE "C"`. */
export function compareOrderKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
