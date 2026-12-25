// The settings store. Settings are kept apart from progress (their own storage
// key), so a save moved to another machine does not carry graphics and controls
// with it. Every comfort option lives here and is available from the first
// minute; nothing in this file is an unlock.

import { sanitizeBindings, settleNewer } from './rebind.ts';

export type HoldToggle = 'hold' | 'toggle';
export type Preset = 'auto' | 'low' | 'medium' | 'high';
export type LanguageSetting = 'auto' | 'en' | 'tr';
export type MusicMood = 'off' | 'morning' | 'lunch' | 'closing';
export type RideCamera = 'third' | 'first';

export interface Settings {
  // --- language ---
  language: LanguageSetting;

  // --- hands ---
  /** Tool action on foot: hold the button, or press once to start and again to stop. */
  useMode: HoldToggle;
  /** The ride-on's throttle. */
  throttleMode: HoldToggle;
  steadyMode: HoldToggle;
  sprintMode: HoldToggle;
  /** Pour as soon as the player stands at an inlet (off: hold Interact). */
  autoPour: boolean;
  mouseSens: number;
  stickSensX: number;
  stickSensY: number;
  steadySens: number;
  invertYMouse: boolean;
  invertYPad: boolean;
  deadZone: number;
  /** Exponent of the stick response curve: 1 is linear. */
  stickCurve: number;
  aimSmoothing: boolean;
  /** Rebinding: action id -> list of binding codes. Missing actions use the defaults. */
  bindings: Record<string, string[]>;

  // --- stomach ---
  fov: number;
  /** 0..100 percent. */
  shake: number;
  reducedMotion: boolean;
  /** Movement speed limiter, percent of what the upgrades allow. */
  speedLimit: number;
  rideRecentre: boolean;
  rideCamera: RideCamera;
  tubeFade: boolean;
  centreDot: boolean;
  /** 0..150 percent. */
  brightness: number;
  bloom: number;

  // --- eyes ---
  reduceFlashing: boolean;
  colourBlind: boolean;
  /** 80..150 percent. */
  textScale: number;
  highContrastReticle: boolean;

  // --- attention ---
  pauseOnBlur: boolean;
  shiftClock: boolean;
  paybackEstimates: boolean;

  // --- sound ---
  volMaster: number;
  volMusic: number;
  volSfx: number;
  volAmbience: number;
  volUi: number;
  podcast: boolean;
  music: MusicMood;

  // --- graphics ---
  preset: Preset;
  /** 0 = automatic; otherwise a fixed percentage of the window's resolution. */
  renderScale: number;
  perfOverlay: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  language: 'auto',
  useMode: 'hold',
  throttleMode: 'hold',
  steadyMode: 'hold',
  sprintMode: 'hold',
  autoPour: true,
  mouseSens: 50,
  stickSensX: 50,
  stickSensY: 40,
  steadySens: 50,
  invertYMouse: false,
  invertYPad: false,
  deadZone: 15,
  stickCurve: 1.6,
  aimSmoothing: false,
  bindings: {},
  fov: 80,
  shake: 100,
  reducedMotion: false,
  speedLimit: 100,
  rideRecentre: false,
  rideCamera: 'third',
  tubeFade: false,
  centreDot: false,
  brightness: 100,
  bloom: 100,
  reduceFlashing: false,
  colourBlind: false,
  textScale: 100,
  highContrastReticle: false,
  pauseOnBlur: false,
  shiftClock: false,
  paybackEstimates: true,
  volMaster: 80,
  volMusic: 60,
  volSfx: 80,
  volAmbience: 60,
  volUi: 70,
  podcast: false,
  music: 'morning',
  preset: 'auto',
  renderScale: 0,
  perfOverlay: false,
};

type NumericKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];

/** Allowed ranges: [min, max, step]. The settings screen builds its sliders from this. */
export const RANGES: Record<NumericKey, readonly [number, number, number]> = {
  mouseSens: [5, 200, 5],
  stickSensX: [5, 200, 5],
  stickSensY: [5, 200, 5],
  steadySens: [5, 200, 5],
  deadZone: [0, 40, 1],
  stickCurve: [1, 3, 0.1],
  fov: [60, 110, 1],
  shake: [0, 100, 5],
  speedLimit: [30, 100, 5],
  brightness: [50, 150, 5],
  bloom: [0, 150, 5],
  textScale: [80, 150, 5],
  volMaster: [0, 100, 5],
  volMusic: [0, 100, 5],
  volSfx: [0, 100, 5],
  volAmbience: [0, 100, 5],
  volUi: [0, 100, 5],
  renderScale: [0, 100, 5],
};

const ENUMS: Partial<Record<keyof Settings, readonly string[]>> = {
  language: ['auto', 'en', 'tr'],
  useMode: ['hold', 'toggle'],
  throttleMode: ['hold', 'toggle'],
  steadyMode: ['hold', 'toggle'],
  sprintMode: ['hold', 'toggle'],
  rideCamera: ['third', 'first'],
  music: ['off', 'morning', 'lunch', 'closing'],
  preset: ['auto', 'low', 'medium', 'high'],
};

/**
 * The music that plays: the stored choice, or Off while the podcast preset is on. The preset changes no
 * stored value, so turning it off brings back the mood, and every level, the player had set before.
 */
export function effectiveMusic(s: Pick<Settings, 'music' | 'podcast'>): MusicMood {
  return s.podcast ? 'off' : s.music;
}

export const SETTINGS_KEY = 'hts.settings.v1';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Take anything (old versions, hand-edited JSON, garbage) and return valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS, bindings: {} };
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const v = src[key];
    const def = DEFAULT_SETTINGS[key];
    if (key === 'bindings') {
      // known actions, codes the input layer reads, two slots a device, Escape on Pause only, no required
      // action left empty (platform/rebind.ts)
      out.bindings = sanitizeBindings(v);
    } else if (typeof def === 'number') {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const [lo, hi] = RANGES[key as NumericKey];
        (out[key] as number) = Math.min(hi, Math.max(lo, v));
      }
    } else if (typeof def === 'boolean') {
      if (typeof v === 'boolean') (out[key] as boolean) = v;
    } else if (typeof def === 'string') {
      const allowed = ENUMS[key];
      if (typeof v === 'string' && allowed && allowed.includes(v)) (out[key] as string) = v;
    }
  }
  return out;
}

export type SettingsListener = (s: Settings, changed: keyof Settings | null) => void;

export class SettingsStore {
  s: Settings;
  /** False when the browser refused storage; the game still runs with defaults. */
  persistent = true;
  private readonly store: KeyValueStore | null;
  private readonly listeners: SettingsListener[] = [];

  constructor(store: KeyValueStore | null) {
    this.store = store;
    let raw: unknown = null;
    if (store) {
      try {
        const text = store.getItem(SETTINGS_KEY);
        if (text) raw = JSON.parse(text);
      } catch {
        this.persistent = false;
      }
    } else this.persistent = false;
    this.s = sanitizeSettings(raw);
    this.s.bindings = settleNewer(this.s.bindings, false);
  }

  get<K extends keyof Settings>(key: K): Settings[K] {
    return this.s[key];
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    const next = sanitizeSettings({ ...this.s, [key]: value });
    if (key === 'bindings') next.bindings = settleNewer(next.bindings, true);
    if (JSON.stringify(next[key]) === JSON.stringify(this.s[key])) return;
    this.s = next;
    this.save();
    for (const fn of this.listeners.slice()) fn(this.s, key);
  }

  /** Replace everything (reset to defaults, tests). */
  replace(next: Partial<Settings>): void {
    this.s = sanitizeSettings({ ...DEFAULT_SETTINGS, ...next });
    this.save();
    for (const fn of this.listeners.slice()) fn(this.s, null);
  }

  onChange(fn: SettingsListener): () => void {
    this.listeners.push(fn);
    return () => {
      const i = this.listeners.indexOf(fn);
      if (i >= 0) this.listeners.splice(i, 1);
    };
  }

  private save(): void {
    if (!this.store) return;
    try {
      this.store.setItem(SETTINGS_KEY, JSON.stringify(this.s));
    } catch {
      this.persistent = false;
    }
  }
}

/** The browser's localStorage, or null when it is blocked. */
export function browserStore(): Storage | null {
  try {
    const ls = globalThis.localStorage;
    const probe = '__hts_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}
