import { Bus } from '../engine/bus.ts';
import type { Wish } from '../engine/quality.ts';
import { KEYS, type Store } from './store.ts';

/** What the player can turn. Amounts are 0..1. The pause menu (src/ui/menu) changes it through `SettingsBox.set`. */
export interface Settings {
  music: number;
  effects: number;
  /** How hard the picture jumps. */
  shake: number;
  /** Sudden bright light. */
  flash: boolean;
  /** Ink and paper: dots and grain over the whole picture. */
  print: boolean;
  /** A longer moment to land each shove. */
  wideTiming: boolean;
  fullscreen: boolean;
  /** How fine the picture is: `auto` steps down where frames come too late. */
  quality: Wish;
}
export type SettingId = keyof Settings;

export const DEFAULTS: Readonly<Settings> = { music: 0.8, effects: 0.9, shake: 1, flash: true, print: true, wideTiming: false, fullscreen: false, quality: 'auto' };

/** For whoever has asked their system for less motion: until they choose for themselves. */
const CALM: Partial<Settings> = { shake: 0.3, flash: false };
const wantsCalm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The settings, live. `on(fn)` hears every change, and nothing else; read the object once at the start. */
export class SettingsBox {
  readonly now: Settings;
  private readonly bus = new Bus<{ change: { key: SettingId; value: number | boolean | string } }>();

  constructor(private readonly store: Store, calm = wantsCalm()) {
    this.now = { ...DEFAULTS, ...(calm ? CALM : {}), ...read(store.get(KEYS.settings)) };
    // A page cannot open in fullscreen by itself: the browser wants a click for that.
    this.now.fullscreen = false;
  }

  set<K extends SettingId>(key: K, value: Settings[K]): void {
    const clean = tidy(key, value);
    if (clean === undefined || this.now[key] === clean) return;
    this.now[key] = clean as Settings[K];
    this.store.set(KEYS.settings, JSON.stringify(this.now));
    this.bus.emit('change', { key, value: clean });
  }

  on(fn: (key: SettingId, value: number | boolean | string) => void): () => void {
    return this.bus.on('change', ({ key, value }) => fn(key, value));
  }
}

function tidy(key: SettingId, value: unknown): number | boolean | string | undefined {
  if (typeof value !== typeof DEFAULTS[key]) return undefined;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : undefined;
  if (key === 'quality') return value === 'auto' || value === 'high' || value === 'low' ? value : undefined;
  return value as boolean;
}

/** Whatever is in the drawer: only what we know, and only if it makes sense. */
function read(text: string | null): Partial<Settings> {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (typeof raw !== 'object' || raw === null) return {};
    const out: Record<string, number | boolean | string> = {};
    for (const key of Object.keys(DEFAULTS) as SettingId[]) {
      const value = tidy(key, raw[key]);
      if (value !== undefined) out[key] = value;
    }
    return out as Partial<Settings>;
  } catch {
    return {};
  }
}
