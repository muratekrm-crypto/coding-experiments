/** What a face does: it blinks, wonders, minds and speaks. Everything in small numbers for puppet.ts; no three.js here. */
import { chance, type Manner } from './manner';

/** How loud somebody speaks at this moment, 0 to 1. The sound says it (`ctx.view.people.voice`). */
export type Voice = () => number;

const BLINK = 0.17;
/** Mouths for a voice: the more, the wider. */
const OPEN = ['open_1', 'open_2', 'open_3'] as const;

export class Face {
  /** 0 as it rests, 1 closed, below 0 wide. */
  lid = 0;
  /** Radians up, for the left and the right one, and drawn together. */
  browLeft = 0;
  browRight = 0;
  frown = 0;
  jaw = 0;
  mouth = 'rest';

  private next = 0;
  private closed = -1;
  private blinks = 0;
  private wide = 0;
  private spoken = 0;
  private syllable = 0;
  private round = 0;

  reset({ seed, blink }: Manner): void {
    this.lid = this.browLeft = this.browRight = this.frown = this.jaw = this.wide = this.spoken = this.syllable = 0;
    this.closed = -1;
    this.blinks = 0;
    this.next = chance(seed, 100) * blink;
    this.mouth = 'rest';
  }

  /** The eyes are closed for a moment, soon. */
  blink(after = 0): void {
    this.next = Math.min(this.next, after);
  }

  /**
   * `mood` from −1 to 1, `wonder` 1 in the moment something was noticed, `level` the voice or null for somebody who is
   * silent, `usual` the mouth this person has when nothing is the matter.
   */
  update(dt: number, manner: Manner, mood: number, wonder: number, level: number | null, usual: string, effort: number): void {
    this.next -= dt;
    if (this.closed < 0 && this.next <= 0) {
      this.closed = 0;
      this.blinks++;
      // Now and then two follow each other.
      this.next = chance(manner.seed, 200 + this.blinks) < 0.14 ? BLINK + 0.12 : manner.blink * (0.45 + 1.1 * chance(manner.seed, 1200 + this.blinks));
    }
    let shut = 0;
    if (this.closed >= 0) {
      this.closed += dt;
      const part = this.closed / BLINK;
      // Quick down, slower up.
      shut = part < 0.35 ? part / 0.35 : Math.max(0, 1 - (part - 0.35) / 0.65);
      if (part >= 1) this.closed = -1;
    }
    const near = (now: number, to: number, seconds: number) => now + (to - now) * (1 - Math.exp(-dt / seconds));
    this.wide = near(this.wide, wonder, 0.05);
    const heavy = Math.max(0, -mood) * 0.16 + effort * 0.12 + Math.max(0, mood - 0.5) * 0.12;
    this.lid = Math.max(-0.34 * this.wide + heavy * (1 - this.wide), shut);
    const up = this.wide * 0.3 + Math.max(0, mood) * 0.07 - Math.max(0, -mood) * 0.03;
    this.browLeft = near(this.browLeft, up + this.wide * 0.05, 0.06);
    this.browRight = near(this.browRight, up, 0.06);
    this.frown = near(this.frown, Math.max(0, -mood - 0.15) * 0.3 + effort * 0.12 - this.wide * 0.05, 0.12);
    this.speak(dt, manner, mood, level, usual);
  }

  private speak(dt: number, { seed }: Manner, mood: number, level: number | null, usual: string): void {
    this.spoken = level === null ? 0 : level;
    this.syllable -= dt;
    if (level === null || this.spoken < 0.08) {
      this.syllable = 0;
      this.jaw = 0;
      if (this.wide > 0.5) this.mouth = level === null ? 'oh' : 'rest';
      else this.mouth = mood > 0.75 ? 'grin' : mood > 0.35 ? 'smile' : mood < -0.7 ? 'sour' : mood < -0.35 ? 'sad' : usual;
      return;
    }
    this.jaw = this.spoken * 0.16;
    if (this.syllable > 0) return;
    // A mouth keeps its shape for the length of a sound, or it would flicker.
    this.round++;
    this.syllable = 0.07 + chance(seed, 5000 + this.round) * 0.06;
    const shape = Math.min(2, Math.floor(this.spoken * 3 + chance(seed, 7000 + this.round) * 0.9 - 0.3));
    this.mouth = shape < 0 ? 'rest' : chance(seed, 9000 + this.round) < 0.2 ? 'oh' : (OPEN[shape] as string);
  }
}

/** A voice nobody hears yet: syllables and pauses at this time, 0 to 1. */
export function murmur(seconds: number, seed: number): number {
  const phrase = Math.floor(seconds / 1.9);
  const inPhrase = seconds / 1.9 - phrase;
  const says = 0.62 + 0.3 * chance(seed, 300 + phrase);
  if (inPhrase > says) return 0;
  const syllables = Math.abs(Math.sin(seconds * (13 + 3 * chance(seed, 400 + phrase))));
  return Math.min(1, syllables * (0.45 + 0.55 * chance(seed, 500 + Math.floor(seconds * 4.4))) * Math.min(1, inPhrase * 9, (says - inPhrase) * 9));
}
