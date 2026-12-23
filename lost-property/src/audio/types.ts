/** What the rest of the game knows about sound. Ids, levels and how to use them: docs/engine/audio.md. */
export type Mat = 'paper' | 'card' | 'cloth' | 'leather' | 'wood' | 'metal' | 'tin' | 'silver' | 'glass' | 'china' | 'rubber' | 'keys' | 'wicker' | 'feather';
export type How = 'take' | 'put' | 'slide' | 'tap';
export type Bus = 'all' | 'hands' | 'room' | 'music';
export type View = 'hall' | 'desk' | 'shelves' | 'window' | 'door';
export interface PlayOpts {
  /** Stage px, 0 to 1920, for a little left and right. */
  x?: number;
  /** 0..1, how hard or how fast. 0.7 is the normal hand. */
  force?: number;
  /** Factor on the level, 1 is normal. */
  gain?: number;
  /** Speed, and with it pitch. Below 1 for large things, above 1 for small ones. */
  rate?: number;
  /** ms from now, on the clock of the sound card. */
  delay?: number;
}
export interface HoldOpts extends PlayOpts {
  /** Goes on until force 0. Without it a held sound dies by itself 120 ms after the last call. */
  stay?: boolean;
}
/** One piece of music. It starts at the time `at` into `out` and is told when to be silent; the fades are done outside. */
export interface Cue { start(ctx: BaseAudioContext, out: AudioNode, at: number): { stop(at: number): void } }

export interface Audio {
  /** Call it in every pointerdown and keydown. The first one brings the sound to life, later ones bring it back if the browser has stopped it. */
  unlock(): void;
  /** Fetches and decodes the files, which is allowed before the first click. Never rejects. */
  load(): Promise<void>;
  play(id: string, o?: PlayOpts): void;
  /** Picking up, putting down, sliding, tapping: one call, the engine takes care of the take, of the surface and of variety. `on` is wood unless said otherwise. */
  touch(mat: Mat, how: How, on?: Mat, o?: PlayOpts): void;
  /** Starts or changes a continuous sound. Call it in every step while the hand moves; force 0 lets it die away within 80 ms. */
  hold(id: string, force: number, o?: HoldOpts): void;
  /** The pencil, as long as the text is: strokes, gaps between words, a dot at a full stop. `ms` is the time the line takes to appear. Returns a function that lifts the pencil. */
  write(line: string | number, ms: number, o?: PlayOpts): () => void;
  /** Weather, room and time of day. Views: hall, desk, shelves, window, door. Unknown words count as hall and dry. */
  room(state: { weather: string; hour: number; view: string }): void;
  /** Fades over to a cue by its id; null fades out. */
  music(cue: string | null): void;
  /** Cues of src/audio/music. A cue that was asked for before it was known starts now. */
  addMusic(cues: Record<string, Cue>): void;
  /** 0..1 as on the slider in the settings. */
  volume(bus: Bus, v: number): void;
  /** Holds everything still, for a hidden window. */
  pause(on: boolean): void;
  /** Called with the key of a line when a sound that means something is heard, also when the sound itself is off or missing. */
  onCaption(fn: (key: string) => void): () => void;
}
