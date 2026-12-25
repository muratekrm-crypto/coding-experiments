/** What a player can set about the picture, the sound and the paper. Looking and moving are in `src/input/settings.ts`. */
export interface GameSettings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Dots of the picture for a dot of the screen, at most. */
  sharpness: number;
  brightness: number;
  /** 1 is as it was made. By bus, as in `src/audio`, with `master` for all of them. */
  master: number;
  engine: number;
  hands: number;
  street: number;
  voices: number;
  music: number;
  interface: number;
  /** Papers are simply there and simply gone. */
  calm: boolean;
  /** People move in every picture instead of twelve times a second. */
  smooth: boolean;
  subtitles: boolean;
  /** 0 to 3. */
  subtitleSize: number;
  paperSize: number;
  names: boolean;
  soundMarks: boolean;
  /** Sounds as bits of coloured paper: `paperHow` says it as `PaperSounds` wants it. */
  soundPaper: 'off' | 'near' | 'always';
  soundPaperLarge: boolean;
  hints: boolean;
}

export const QUALITIES = ['auto', 'low', 'medium', 'high'] as const;
export const SOUND_PAPERS = ['off', 'near', 'always'] as const;
/** Settings that are one of a few words. */
const WORDS = { quality: QUALITIES, soundPaper: SOUND_PAPERS } as const;

export const DEFAULTS: Readonly<GameSettings> = {
  quality: 'auto', sharpness: 1, brightness: 1,
  master: 1, engine: 1, hands: 1, street: 1, voices: 1, music: 1, interface: 1,
  calm: false, smooth: false,
  subtitles: true, subtitleSize: 1, paperSize: 1, names: true, soundMarks: false, soundPaper: 'near', soundPaperLarge: false, hints: true,
};

const LOUD = [0, 1.5] as const;
export const RANGES = {
  sharpness: [0.5, 2], brightness: [0.7, 1.4],
  master: [0, 1], engine: LOUD, hands: LOUD, street: LOUD, voices: LOUD, music: LOUD, interface: LOUD,
  subtitleSize: [0, 3], paperSize: [0, 3],
} as const satisfies Partial<Record<keyof GameSettings, readonly [number, number]>>;

/** The sizes of papers in the game. The largest still leaves the middle of a small window free. */
export const PAPER_SIZES = [0.86, 1, 1.13, 1.26] as const;

/** Settings from anything that was saved: what is missing or makes no sense gets its default. */
export function readGameSettings(saved: unknown, usual: Readonly<GameSettings> = DEFAULTS): GameSettings {
  const given = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  const settings: Record<string, unknown> = { ...usual };
  for (const [name, fallback] of Object.entries(usual)) {
    const value = given[name];
    if (typeof value !== typeof fallback) continue;
    if (name in WORDS) {
      if ((WORDS[name as keyof typeof WORDS] as readonly unknown[]).includes(value)) settings[name] = value;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) continue;
      const [low, high] = RANGES[name as keyof typeof RANGES];
      const held = Math.min(high, Math.max(low, value));
      settings[name] = name.endsWith('Size') ? Math.round(held) : held;
    } else settings[name] = value;
  }
  return settings as unknown as GameSettings;
}

/** What `PaperSounds.how` is to be, today and whenever a setting has changed. */
export const paperHow = ({ soundPaper, soundPaperLarge }: Readonly<GameSettings>): { when: GameSettings['soundPaper']; larger: boolean } =>
  ({ when: soundPaper, larger: soundPaperLarge });
