/** What the rest of the game knows about sound. First version by the lead; task 0.4 owns it from here. */
export type Mat = 'paper' | 'card' | 'cloth' | 'leather' | 'wood' | 'metal' | 'tin' | 'silver' | 'glass' | 'china' | 'rubber' | 'keys' | 'wicker' | 'feather';
export interface PlayOpts { /** stage px, for a little left and right */ x?: number; /** 0..1 how hard or how fast */ force?: number; gain?: number; rate?: number }
export interface Audio {
  /** Must be called from the first click. */
  unlock(): void;
  play(id: string, o?: PlayOpts): void;
  /** Picking up, putting down, sliding: one call, the engine picks a take that fits. */
  touch(mat: Mat, how: 'take' | 'put' | 'slide' | 'tap', on?: Mat, o?: PlayOpts): void;
  /** Starts or changes a continuous sound; force 0 lets it die away. */
  hold(id: string, force: number, o?: PlayOpts): void;
  /** Weather, room and time of day. */
  room(state: { weather: string; hour: number; view: string }): void;
  music(cue: string | null): void;
  volume(bus: 'all' | 'hands' | 'room' | 'music', v: number): void;
  /** Shown as a caption if captions are on and the sound means something. */
  onCaption(fn: (key: string) => void): void;
}
