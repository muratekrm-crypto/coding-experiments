/**
 * Music that doesn't come out of the radio: the phrase under the title, the theme, and later the
 * band that sets up in the street on Saturday.
 */
import { THEME_SLOW } from '../../content/music/theme-slow.ts';
import { THEME } from '../../content/music/theme.ts';
import { TITLE } from '../../content/music/title.ts';
import type { AudioGraph, Spot, VoiceHandle } from '../graph.ts';
import { perform } from './player.ts';
import type { Performance } from './player.ts';
import { readScore } from './score.ts';
import type { PartId, Take } from './take.ts';

export const TUNES = { title: TITLE, theme: THEME, slow: THEME_SLOW } as const;

/** Where they sit, in metres to the right of the middle and forward: the saz in front, the noise at the back. */
const SEATS: Readonly<Record<PartId, readonly [right: number, ahead: number]>> = {
  saz: [-0.45, 1.1], reed: [0.75, 1.2], bass: [0.15, 1.5], organ: [1.2, 1.5], drum: [-0.9, 1.4], metal: [1.4, 1.6],
};

/** Places for the band around a point, seen by somebody who looks along `ahead`. */
export function seats([x, y, z]: Spot, [ax, , az]: Spot): Record<PartId, Spot> {
  const size = Math.hypot(ax, az) || 1;
  const [fx, fz] = [ax / size, az / size];
  return Object.fromEntries(Object.entries(SEATS).map(([part, [right, ahead]]) =>
    [part, [x + fx * ahead - fz * right, y, z + fz * ahead + fx * right] as Spot])) as Record<PartId, Spot>;
}

export interface PlayWhere {
  /** Another seed is another performance of the same piece. */
  seed: number;
  /** From `seats`. Whoever has no place sounds inside the listener's head. */
  spots?: Readonly<Record<PartId, Spot>>;
  parts?: readonly PartId[];
  /** Second to come in at. */
  from?: number;
}

export class Music {
  readonly #sound: AudioGraph;
  #voice: VoiceHandle<'band'> | null = null;
  #takes = 0;

  constructor(sound: AudioGraph) {
    this.#sound = sound;
  }

  /** Plays a score once. The performance says how long it takes and what is due when. */
  play(score: string, { seed, spots, parts, from = 0 }: PlayWhere): Performance {
    const show = perform(readScore(score), { seed, ...(parts && { parts }) });
    this.take(show.take, spots, from);
    return show;
  }

  /** Plays movements that nobody wrote a score for. */
  take(take: Omit<Take, 'id'>, spots?: Readonly<Record<PartId, Spot>>, from = 0): void {
    this.#voice ??= this.#sound.voice('band');
    for (const [part, spot] of Object.entries(spots ?? {})) this.#voice.move(part, spot);
    this.#voice.set({ take: { id: ++this.#takes, ...take }, from, loud: 1, fade: 0.02 });
  }

  /** 0 to 1 over some seconds, to make room for somebody who speaks. */
  loud(level: number, seconds: number): void {
    this.#voice?.set({ loud: level, fade: seconds });
  }

  stop(): void {
    this.#voice?.set({ take: null });
  }
}
