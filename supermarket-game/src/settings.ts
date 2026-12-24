/**
 * What players choose for themselves. It is kept twice: in localStorage, which is there at once, and beside the saved
 * shops, for pages that are refused the first one (the frame of an app).
 */
import type { Place } from './save/places/place';

export interface SettingValues {
  /** Size of all text: 1 to 1.5. */
  textSize: number;
  /** Short fades instead of movement in the interface. */
  lessMotion: boolean;
  /** The camera sways while walking. */
  headMovement: boolean;
  /** Degrees from top to bottom: 50 to 90. */
  fieldOfView: number;
  /** 1 is normal. */
  mouseSpeed: number;
  /** Pushing the mouse away looks down. */
  invertLook: boolean;
  /** Turning the wheel towards oneself makes things more. */
  invertWheel: boolean;
  /** The cursor stays and is the aim, instead of the mouse turning the view. For trackpads, and where a page may not have the mouse. */
  freeCursor: boolean;
  /** One press starts and another one ends what is otherwise done by holding a button. */
  toggleHolds: boolean;
  /**
   * Overlays that can be read without telling red from green. Nothing in this build needs it, because no colour stands
   * alone, so it is not on the page. For the first thing that does: heat on the floor, wires of the plan.
   */
  colourSafe: boolean;
  /** Sounds in words. */
  captions: boolean;
  /** 0 to 1 each; `volume` counts for everything. */
  volume: number;
  volumeMusic: number;
  volumeEffects: number;
  volumeVoices: number;
  volumeAmbience: number;
  /** 'auto' watches the frame time. */
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Actions whose key was changed: action to KeyboardEvent.code. */
  keys: Record<string, string>;
  /** What the hands have done how often, up to three times: words about it are not needed any more. Nobody chooses this. */
  known: Record<string, number>;
  /** The player's own arms: tone of the skin, and how strong they are. */
  skin: 'light' | 'medium' | 'dark';
  build: 'broad' | 'slim';
}

export const DEFAULT_SETTINGS: SettingValues = {
  textSize: 1,
  lessMotion: false,
  headMovement: true,
  fieldOfView: 58,
  mouseSpeed: 1,
  invertLook: false,
  invertWheel: false,
  freeCursor: false,
  toggleHolds: false,
  colourSafe: false,
  captions: false,
  volume: 0.8,
  volumeMusic: 0.8,
  volumeEffects: 1,
  volumeVoices: 1,
  volumeAmbience: 1,
  quality: 'auto',
  keys: {},
  known: {},
  skin: 'light',
  build: 'broad',
};

export interface Settings {
  get<K extends keyof SettingValues>(name: K): SettingValues[K];
  set<K extends keyof SettingValues>(name: K, value: SettingValues[K]): void;
  /** Calls `listener` now and after every change. Returns a function that ends this. */
  watch<K extends keyof SettingValues>(name: K, listener: (value: SettingValues[K]) => void): () => void;
  /** Resolves when it is known what was chosen last time. Never fails, and does not wait long. */
  readonly ready: Promise<void>;
  /** Writes what is still waiting, at once, and resolves when all of it is safe. For whoever is about to leave the page. Never fails. */
  kept(): Promise<void>;
}

const PLACE = 'small-change/settings';
/** Beside the shops, whose records are called shop/…, copy/… and note/…. */
export const RECORD = 'settings';
/** Milliseconds one waits for the slow place. What comes later is still used, but then one sees it change. */
const PATIENCE = 1500;

/**
 * `storage` is null where nothing may be kept: in tests, or when the browser refuses. `open` opens the slow place; what
 * it knows is only asked for if the quick one knows nothing.
 */
export function createSettings(storage: Pick<Storage, 'getItem' | 'setItem'> | null, open?: () => Promise<Pick<Place, 'read' | 'write'>>): Settings {
  const kept = readFrom(storage);
  /** Only what differs from the defaults, so that better defaults reach everybody. */
  let chosen = parse(kept);
  /** Chosen on this page, before the slow place had answered. */
  const fresh = new Set<keyof SettingValues>();
  const listeners = new Map<string, Set<(value: never) => void>>();
  const get: Settings['get'] = (name) => chosen[name] ?? DEFAULT_SETTINGS[name];
  const tell = (name: keyof SettingValues) => {
    for (const listener of listeners.get(name) ?? []) listener(get(name) as never);
  };
  const slow = open?.().catch(() => null) ?? null;
  const later = createWriter(slow);

  function keep(): void {
    const text = JSON.stringify(chosen);
    try {
      storage?.setItem(PLACE, text);
    } catch {
      // Full or forbidden: then it is only in the slow place, or holds until the page is closed.
    }
    later.write(text);
  }

  /** What was chosen here meanwhile is newer. */
  async function comeBack(): Promise<void> {
    const text = await (await slow)?.read(RECORD).catch(() => null);
    if (!text) return;
    const before = chosen;
    chosen = { ...parse(text), ...Object.fromEntries([...fresh].filter((name) => name in before).map((name) => [name, before[name]])) };
    for (const name of fresh) if (!(name in before)) delete chosen[name];
    for (const name of Object.keys(DEFAULT_SETTINGS) as (keyof SettingValues)[]) {
      if (JSON.stringify(before[name]) !== JSON.stringify(chosen[name])) tell(name);
    }
    if (fresh.size > 0) keep();
  }

  const ready = kept === null && slow ? Promise.race([comeBack(), new Promise<void>((resolve) => setTimeout(resolve, PATIENCE))]) : Promise.resolve();

  return {
    get,
    ready,
    kept: later.finish,
    set(name, value) {
      if (value === DEFAULT_SETTINGS[name]) delete chosen[name];
      else chosen[name] = value;
      fresh.add(name);
      keep();
      tell(name);
    },
    watch(name, listener) {
      const others = listeners.get(name) ?? new Set();
      listeners.set(name, others.add(listener));
      listener(get(name));
      return () => void others.delete(listener);
    },
  };
}

interface Writer {
  write(text: string): void;
  finish(): Promise<void>;
}

/** One write after the other, and of many only the last: a slider asks for twenty in a second. */
function createWriter(slow: Promise<Pick<Place, 'write'> | null> | null): Writer {
  let place: Pick<Place, 'write'> | null = null;
  let next: string | null = null;
  let isWriting = false;
  /** Everything that was begun. */
  let all: Promise<unknown> = Promise.resolve();
  void slow?.then((opened) => (place = opened));

  /** Begins in this very turn if the place is open: a page that goes has no other one. The place keeps to the order. */
  function begin(): Promise<unknown> {
    if (next === null || !place) return Promise.resolve();
    const now = place.write(RECORD, next).catch(() => undefined);
    next = null;
    all = Promise.all([all, now]);
    return now;
  }

  return {
    async write(text) {
      next = text;
      if (!slow || isWriting) return;
      isWriting = true;
      await slow;
      if (place) while (next !== null) await begin();
      isWriting = false;
    },
    async finish() {
      if (!place) await slow;
      await begin();
      await all;
    },
  };
}

function readFrom(storage: Pick<Storage, 'getItem'> | null): string | null {
  try {
    return storage?.getItem(PLACE) ?? null;
  } catch {
    return null;
  }
}

/** What was kept, without anything this version does not know. */
function parse(text: string | null): Partial<SettingValues> {
  try {
    const kept: Record<string, unknown> = JSON.parse(text ?? '{}');
    const known = Object.entries(DEFAULT_SETTINGS).filter(([name, usual]) => typeof kept[name] === typeof usual && kept[name] !== null);
    return Object.fromEntries(known.map(([name]) => [name, kept[name]]));
  } catch {
    return {};
  }
}

/** The browser's storage, or null: even looking at it can be forbidden. */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
