/**
 * When something beat. Ears, needle and paper all go by the notes of `src/audio/machine.ts`, which
 * say where in its round a noise is at the end of a frame. This turns that back into the moments
 * that lay within the frame, so that what is drawn doesn't know how many frames a second there are.
 */
import type { Note } from '../../audio/dsp/noise.ts';

export interface Struck {
  /** Seconds before the end of the frame. */
  ago: number;
  /** At the source. */
  loud: number;
  /** Which of the note's beats it was. */
  which: number;
}

export type Beating = Pick<Note, 'id' | 'at' | 'hz' | 'beats' | 'strike'>;

const NONE: readonly Struck[] = [];

export class Beats {
  #known = new Map<number, { at: number; strike: number }>();
  #before = new Map<number, { at: number; strike: number }>();

  /** Once a frame, before `of`. A note that skips a frame starts anew. */
  frame(): void {
    [this.#before, this.#known] = [this.#known, this.#before];
    this.#known.clear();
  }

  /** The beats of a note within the last `dt` seconds, oldest first. */
  of({ id, at, hz, beats, strike }: Beating, dt: number): readonly Struck[] {
    const was = this.#before.get(id);
    this.#known.set(id, { at, strike });
    // Something that happens once counts up, and the first time it is there it has just happened.
    if (strike > (was?.strike ?? 0)) return [{ ago: 0, loud: beats[0]?.loud ?? 0, which: 0 }];
    if (was === undefined || !(hz > 0) || Number.isNaN(at) || Number.isNaN(was.at)) return NONE;
    // Its speed says about how far it has come, its place says exactly how far.
    const seen = at - was.at;
    const went = seen + Math.round(hz * dt - seen);
    if (went <= 0) return NONE;
    const out: Struck[] = [];
    beats.forEach(({ late, loud }, which) => {
      for (let p = late + Math.floor(was.at - late) + 1; p <= was.at + went; p++) out.push({ ago: ((was.at + went - p) / went) * dt, loud, which });
    });
    return out.sort((a, b) => b.ago - a.ago);
  }
}
