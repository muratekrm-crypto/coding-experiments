/**
 * Keeps plain data between visits. The save and the settings are two separate files.
 * Storage may be missing, full or forbidden: then the game goes on, `works` turns false, and the save can be taken along as text.
 */
export interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export interface DataFile<T> {
  /** False while storage fails. Time to offer the text. */
  readonly works: boolean;
  /** What was kept, or null. A file that cannot be read is put aside under NAME.broken, not thrown away. */
  read(): T | null;
  /** After every action. False if it could not be kept. */
  write(data: T): boolean;
  clear(): void;
  asText(data: T): string;
  fromText(text: string): T | null;
}

/** The browser's own storage, if it lets us. */
export function browserStorage(): Storage | null {
  try { return (globalThis as { localStorage?: Storage }).localStorage ?? null; } catch { return null; }
}

/** `check` turns anything into good data or null; for the save: raw => readSave(index, raw). */
export function openFile<T>(name: string, check: (raw: unknown) => T | null, storage: Storage | null = browserStorage()): DataFile<T> {
  let works = !!storage;
  const attempt = <R>(f: (s: Storage) => R, otherwise: R): R => {
    if (!storage) return otherwise;
    try { const r = f(storage); works = true; return r; } catch { works = false; return otherwise; }
  };
  const fromText = (text: string): T | null => { try { return check(JSON.parse(text)); } catch { return null; } };
  return {
    get works() { return works; },
    read() {
      const text = attempt(s => s.getItem(name), null);
      if (text === null) return null;
      const data = fromText(text);
      if (data === null) attempt(s => s.setItem(name + '.broken', text), undefined);
      return data;
    },
    write: data => attempt(s => { s.setItem(name, JSON.stringify(data)); return true; }, false),
    clear: () => attempt(s => s.removeItem(name), undefined),
    asText: data => JSON.stringify(data),
    fromText,
  };
}

export type Settings = Record<string, string | number | boolean>;
/** Settings: unknown names are dropped, missing or strange values fall back to the default. */
export function settingsCheck<S extends Settings>(defaults: S): (raw: unknown) => S {
  return raw => {
    const got = typeof raw === 'object' && raw !== null ? (raw as Settings) : {}, out: Settings = { ...defaults };
    for (const k of Object.keys(defaults)) if (Object.hasOwn(got, k) && typeof got[k] === typeof defaults[k] && !Number.isNaN(got[k])) out[k] = got[k]!;
    return out as S;
  };
}
