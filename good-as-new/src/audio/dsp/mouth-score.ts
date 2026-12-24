/**
 * What a mouth is told to do. Not sounds but movements, as in a body: at this moment the tongue
 * sets off for the palate, this quickly. Lips, tongue and folds each have their own inertia, so
 * movements overlap and every sound is coloured by its neighbours without anybody planning it.
 */

/** Everything that can be moved. The order is the order in a score. */
export const PARTS = [
  /** Semitones above the voice's own pitch. */
  'pitch',
  /** 0 the folds are still, 1 they swing. */
  'voice',
  /** Folds held apart: 0 speaking, 0.5 whispering, 1 breathing out. */
  'apart',
  /** Pressed (1) or slack (-1). */
  'press',
  'rough',
  'creak',
  /** Pressure from the lungs, 1 is ordinary talking. Below 0 breathes in. */
  'air',
  /** How far the way into the nose is open. */
  'nose',
  /** Openings in centimetres: 0 shut, 3 out of the way. Below 0 is pressed shut, for a crisp start. */
  'lips',
  'tip',
  'back',
  /** Where the tongue goes, as a share of the way from the folds to the lips. */
  'tipAt',
  'backAt',
  /** 1 pushed forward for ö and kisses, -1 a broad grin. */
  'round',
  /** 1 as the vowel wants it, 0 teeth together. */
  'jaw',
  /** Which vowel, by its row in `mouth-shapes.ts`; 8 is the mouth at rest. */
  'vowel',
  /** How far from rest the vowels are driven: 1 as measured, less is mumbling, more is shouting. */
  'reach',
  /** Fluttering, 0 to 1. The air does it, twenty to thirty times a second. */
  'flapLips',
  'flapTip',
  'flapBack',
  /** Beats of the flutter per second. */
  'flapRate',
  /** Air blown at the teeth: how sharp it hisses. */
  'teeth',
  /** Sets off a click of the tongue or lips, this loud, where `popAt` says. */
  'pop',
  'popAt',
  /** Loudness of everything, for fading. */
  'gain',
] as const;
export type Part = (typeof PARTS)[number];

export const PART = Object.fromEntries(PARTS.map((name, i) => [name, i])) as Readonly<Record<Part, number>>;

/** How a mouth lies between two sentences. */
export const RESTING: Readonly<Record<Part, number>> = {
  pitch: 0, voice: 0, apart: 0.25, press: 0, rough: 0, creak: 0, air: 0, nose: 0,
  lips: 3, tip: 3, back: 3, tipAt: 0.9, backAt: 0.66, round: 0, jaw: 1, vowel: 8, reach: 1,
  flapLips: 0, flapTip: 0, flapBack: 0, flapRate: 26, teeth: 1, pop: 0, popAt: 0.85, gain: 1,
};

/** Numbers per movement in a score: when, what, where to, how quickly. */
export const STRIDE = 4;

/** A whole performance: `STRIDE` numbers per movement, in order of time. */
export interface Score {
  /** A new number means: start this one now. */
  id: number;
  seconds: number;
  moves: Float32Array;
}

/** Seconds a part needs to be nine tenths of the way there. */
const USUAL: Readonly<Record<Part, number>> = {
  pitch: 0.07, voice: 0.03, apart: 0.035, press: 0.08, rough: 0.05, creak: 0.05, air: 0.06, nose: 0.05,
  lips: 0.035, tip: 0.03, back: 0.045, tipAt: 0.03, backAt: 0.04, round: 0.08, jaw: 0.06, vowel: 0.075, reach: 0.05,
  flapLips: 0.02, flapTip: 0.02, flapBack: 0.03, flapRate: 0.05, teeth: 0.03, pop: 0, popAt: 0, gain: 0.02,
};

/** Seconds a part takes when a hand leads it: as quick as the hand, only the tongue's body is heavier. */
export const handTime = (part: Part): number => (part === 'vowel' || part === 'reach' ? 0.08 : 0.03);

/** Writes scores. Movements may be written in any order. */
export class Pen {
  readonly #moves: [time: number, part: number, value: number, seconds: number][] = [];
  /** Seconds, moved along by whoever writes. */
  time = 0;

  /** `part` sets off for `value` at `at`, and is nearly there after `seconds`. */
  move(at: number, part: Part, value: number, seconds: number = USUAL[part]): void {
    this.#moves.push([Math.max(0, at), PART[part], value, seconds]);
  }

  /** Several at once. */
  moves(at: number, values: Partial<Record<Part, number>>, seconds?: number): void {
    for (const [part, value] of Object.entries(values) as [Part, number][]) this.move(at, part, value, seconds ?? USUAL[part]);
  }

  /** Takes over what another pen has written, `at` seconds later. */
  take(other: Pen, at: number): void {
    for (const [time, part, value, seconds] of other.#moves) this.#moves.push([time + at, part, value, seconds]);
  }

  score(id: number, seconds = this.time): Score {
    // Movements written later win when they begin at the same moment.
    const sorted = this.#moves.map((move, i) => ({ move, i })).sort((a, b) => a.move[0] - b.move[0] || a.i - b.i);
    const moves = new Float32Array(sorted.length * STRIDE);
    sorted.forEach(({ move }, i) => moves.set(move, i * STRIDE));
    return { id, seconds, moves };
  }
}
