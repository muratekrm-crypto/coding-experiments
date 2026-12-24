/** What players choose for themselves. It is kept in the browser, apart from the saved shops. */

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
  /** Overlays that can be read without telling red from green. */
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
}

const PLACE = 'small-change/settings';

/** `storage` is null where nothing may be kept: in tests, or when the browser refuses. */
export function createSettings(storage: Pick<Storage, 'getItem' | 'setItem'> | null): Settings {
  /** Only what differs from the defaults, so that better defaults reach everybody. */
  const chosen = read(storage);
  const listeners = new Map<string, Set<(value: never) => void>>();
  const get: Settings['get'] = (name) => chosen[name] ?? DEFAULT_SETTINGS[name];

  return {
    get,
    set(name, value) {
      if (value === DEFAULT_SETTINGS[name]) delete chosen[name];
      else chosen[name] = value;
      try {
        storage?.setItem(PLACE, JSON.stringify(chosen));
      } catch {
        // Full or forbidden: the choice holds until the page is closed.
      }
      for (const listener of listeners.get(name) ?? []) listener(value as never);
    },
    watch(name, listener) {
      const others = listeners.get(name) ?? new Set();
      listeners.set(name, others.add(listener));
      listener(get(name));
      return () => void others.delete(listener);
    },
  };
}

/** What was kept, without anything this version does not know. */
function read(storage: Pick<Storage, 'getItem'> | null): Partial<SettingValues> {
  try {
    const kept: Record<string, unknown> = JSON.parse(storage?.getItem(PLACE) ?? '{}');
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
