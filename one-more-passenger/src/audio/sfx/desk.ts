import { smallness } from '../depth.ts';
import type { AudioEngine } from '../engine.ts';
import type { TakeName } from './bank.ts';
import { clamp } from './dsp.ts';
import { SPEAKER_IDS, type SpeakerId } from './voice.ts';

/** Every sound takes these. */
export interface Where {
  /** Place on the screen in design units, 0..1920. Default: the middle. */
  x?: number;
  /** Seconds from now. */
  delay?: number;
  /** dB on top. */
  gain?: number;
  /** In here with you, so `muffle` leaves it alone. */
  inside?: boolean;
  /**
   * Act III: the bus it belongs to, as `level` in the events of the core. 0 (default) = the big one, 1 = the one in it, 2 = the one in that.
   * The deeper, the smaller it sounds; how near or far follows from `Sfx.dive`.
   */
  level?: number;
}
export const spotOf = (w: Where): { inside?: boolean; level?: number } => ({ inside: w.inside, level: w.level });

/** Money, bells and brass keep their notes on every level, or they would leave the key of the band. */
const TUNED: ReadonlySet<TakeName> = new Set<TakeName>(['coin', 'chime', 'brassShort', 'brassLong', 'pipe', 'popPerfect', 'tine', 'twang', 'dong', 'ting']);

/** What all recipes for sounds are cooked with. */
export class Desk {
  constructor(protected readonly audio: AudioEngine) {}

  protected shot(take: Parameters<AudioEngine['play']>[0]['take'], gain: number, w: Where, more: Partial<Parameters<AudioEngine['play']>[0]> = {}): ReturnType<AudioEngine['play']> {
    const small = w.level && !TUNED.has(take) ? { rate: (more.rate ?? 1) * smallness(w.level) } : undefined;
    return this.audio.play({ take, x: w.x, delay: w.delay, inside: w.inside, level: w.level, ...more, ...small, gain: gain + (w.gain ?? 0) });
  }

  /**
   * For what the whole hull of a bus does: groan, sigh, hiccup. From outside it is a sound like others; whoever is in there has it all round
   * them and not behind a wall.
   */
  protected hullShot(take: TakeName, gain: number, w: Where, more: Partial<Parameters<AudioEngine['play']>[0]> = {}): ReturnType<AudioEngine['play']> {
    const { level = 0 } = w;
    if (this.audio.depth < level + 0.5) return this.shot(take, gain, w, more);
    return this.shot(take, gain, { ...w, level: undefined, inside: true, x: 960 + ((w.x ?? 960) - 960) * 0.5 }, { dull: 1500, ...more, rate: (more.rate ?? 1) * smallness(level) });
  }

  /**
   * For what is all treble and would not get through the wall of the bus at all: a trace of it comes in by the window. `i` and `rate` have to
   * be given and `vary` stays 0, or it would be another sound.
   */
  protected window(take: Parameters<AudioEngine['play']>[0]['take'], gain: number, w: Where, more: { i: number; rate: number }): void {
    const m = this.audio.muffling;
    if (m > 0.05 && !w.inside && !w.level) this.shot(take, gain - 15 - 8 * (1 - m), { ...w, inside: true }, { ...more, vary: 0, rank: 1, dull: 1900 });
  }

  /** A take of the wished tightness; `wander` allows a neighbour, so that it does not repeat. */
  protected near(t: number, n: number, wander = true): number {
    const { rng } = this.audio;
    return clamp(Math.round(t * (n - 1) + (wander ? rng.range(-0.9, 0.9) : 0)), 0, n - 1);
  }

  protected say(
    what: 'oof' | 'ay' | 'hmm' | 'eh' | 'giggle' | 'scold' | 'sigh' | 'grunt' | 'no' | 'hiccup', gain: number, who: SpeakerId | undefined, w: Where,
    rank = 3, max = 4, bus?: 'ui',
  ): void {
    const n = SPEAKER_IDS.length, takes = this.audio.bank.count(what) / n;
    const i = who === undefined ? undefined : SPEAKER_IDS.indexOf(who) + n * this.audio.rng.int(takes);
    this.shot(what, gain, w, { i, rank, max, ...(bus && { bus }) });
  }
}
