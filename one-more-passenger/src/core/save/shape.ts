/**
 * Reads a value from text that anybody may have written: gives back a clean copy with nothing extra in it, or throws. A shape
 * is typed by what it reads, so the compiler notices a field that was added to the state and forgotten here.
 */
export type Shape<T> = (x: unknown, at: string) => T;

export class Unreadable extends Error {
  constructor(at: string, want: string) {
    super(`${at} must be ${want}`);
  }
}

export const num = (min: number, max: number): Shape<number> => (x, at) => {
  if (typeof x !== 'number' || !(x >= min && x <= max)) throw new Unreadable(at, `a number from ${min} to ${max}`);
  return x;
};

export const int = (min: number, max: number): Shape<number> => (x, at) => {
  if (!Number.isInteger(num(min, max)(x, at))) throw new Unreadable(at, 'a whole number');
  return x as number;
};

export const flag: Shape<boolean> = (x, at) => {
  if (typeof x !== 'boolean') throw new Unreadable(at, 'true or false');
  return x;
};

export const text = (most = 60): Shape<string> => (x, at) => {
  if (typeof x !== 'string' || x.length > most) throw new Unreadable(at, `text of at most ${most} letters`);
  return x;
};

export const oneOf = <T extends string>(known: readonly T[]): Shape<T> => (x, at) => {
  if (!known.includes(x as T)) throw new Unreadable(at, `one of ${known.join(', ')}`);
  return x as T;
};

export const maybe = <T>(shape: Shape<T>): Shape<T | null> => (x, at) => (x === null ? null : shape(x, at));

export const list = <T>(shape: Shape<T>, most: number): Shape<T[]> => (x, at) => {
  if (!Array.isArray(x) || x.length > most) throw new Unreadable(at, `a list of at most ${most}`);
  return x.map((y, i) => shape(y, `${at}[${i}]`));
};

const plain = (x: unknown, at: string): Record<string, unknown> => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Unreadable(at, 'an object');
  return x as Record<string, unknown>;
};

/** An object with these fields. */
export const object = <T extends object>(fields: { readonly [K in keyof T]-?: Shape<T[K]> }): Shape<T> => (x, at) => {
  const from = plain(x, at);
  const out = {} as T;
  for (const key of Object.keys(fields) as (keyof T & string)[]) out[key] = fields[key](from[key], `${at}.${key}`);
  return out;
};

/** An object with any of the known keys. Others are left out: a part that no longer exists must not cost anybody their game. */
export const table = <T>(shape: Shape<T>, known: (key: string) => boolean, most = 1000): Shape<Record<string, T>> => (x, at) => {
  const from = plain(x, at);
  const keys = Object.keys(from).filter((key) => key !== '__proto__' && known(key));
  if (keys.length > most) throw new Unreadable(at, `a table of at most ${most}`);
  return Object.fromEntries(keys.map((key) => [key, shape(from[key], `${at}.${key}`)]));
};
