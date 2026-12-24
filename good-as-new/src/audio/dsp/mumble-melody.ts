/**
 * The tune of a phrase. Turkish climbs a little on the last syllable of every word, step by step,
 * leans on the word before the verb, and lets the verb lie low. A question goes up just before its
 * end, and what isn't finished yet stays up in the air. After the model of Ipek and Jun (2013).
 *
 * Heights are shares of a person's range above the voice's own pitch, times shares of a syllable.
 */
import { Rand, mix } from './core.ts';
import type { Ending, Phrase } from './mumble-words.ts';

export type Tune =
  /** As most people do. */
  | 'plain'
  /** Every word sold: last vowels long and high, as on a market. */
  | 'sells'
  /** Up and over on every last syllable, as somebody talks who has done all the talking for fifty years. */
  | 'rocks'
  /** Hardly any, everything the same length: read off a form. */
  | 'reads'
  /** The important word is drawn out from high to low. */
  | 'drawls'
  /** On the notes of a scale. */
  | 'sings'
  /** Turns around every long note. */
  | 'curls'
  /** Low and close to the floor, words run together. */
  | 'mutters'
  /** Statements go up at the end too. */
  | 'lifts'
  /** Small careful steps, tidily brought to an end. */
  | 'explains';

export interface Note {
  /** Where the pitch heads during the syllable: share of the vowel, share of the range. */
  heights: readonly (readonly [at: number, height: number])[];
  /** How much longer than usual the vowel is. */
  long: number;
  /** 0 to 1: hands and head move here. */
  stress: number;
  /** Against ordinary loudness. */
  loud: number;
}

/** G major, in semitones: what a piano teacher takes for speech. */
const SCALE = [0, 2, 4, 5, 7, 9, 11];

export function onScale(semitones: number): number {
  const octave = Math.floor(semitones / 12);
  const rest = semitones - 12 * octave;
  return 12 * octave + [...SCALE, 12].reduce((best, note) => (Math.abs(note - rest) < Math.abs(best - rest) ? note : best));
}

/** One note per syllable, word by word. `lean` stretches the word that matters, for complaints. */
export function melody(phrase: Phrase, tune: Tune, lean: number, rand: Rand): Note[][] {
  const { words } = phrase;
  const ending: Ending = phrase.ending === 'falls' && tune === 'lifts' ? 'goes on' : phrase.ending;
  const last = words.length - 1;
  const marked = words.findIndex((word) => word.weight !== 'plain');
  // The word that matters stands before the verb, unless somebody leans on another one.
  const heart = marked >= 0 ? marked : ending === 'goes on' || ending === 'asks' ? last : ending === 'which' ? 0 : Math.max(0, last - 1);
  const wander = (): number => 0.07 * rand.white();
  return words.map((word, w) => {
    const count = word.syllables.length;
    const strong = word.weight === 'plain' ? 1 : word.weight === 'strong' ? 1.35 : 1.7;
    // Every word starts a little lower than the one before and climbs a little less.
    const floor = -0.07 * w;
    const top = (0.8 * 0.86 ** w + 0.05) * (w === heart ? strong : 1);
    const after = w > heart;
    return word.syllables.map((_, i): Note => {
      const end = i === count - 1;
      const x = count === 1 ? 1 : i / (count - 1);
      const long = end && w === last ? 1.7 : end ? 1.12 : 1;
      if (after && ending !== 'which') {
        const low = floor - 0.12 - 0.14 * x;
        const close = end && w === last;
        return { heights: close ? [[0, low], [0.5, ending === 'trails' ? low + 0.1 : low - 0.28]] : [[0.2, low + wander()]], long: long * (close && ending === 'trails' ? 1.5 : 1), stress: 0.12, loud: close ? 0.72 : 0.86 };
      }
      if (w === last && end) return closing(ending, count, floor, top, long, strong, lean);
      if (w === last && ending === 'asks' && i === count - 2) return { heights: [[0, 0.7], [0.7, 1.35 * strong]], long: 1.2 * lean, stress: 1, loud: 1.12 };
      if (end) {
        const peak = top * (w === heart ? 1.02 : 1) + wander();
        const over: Note['heights'] = w === heart ? [[0, peak * 0.75], [0.35, peak], [0.95, peak * 0.45]] : [[0, floor + 0.35 * top], [0.7, peak]];
        return { heights: over, long: long * (w === heart ? 1.18 * lean : 1), stress: w === heart ? 1 : 0.55, loud: w === heart ? 1.12 : 1.03 };
      }
      if (ending === 'which' && after) return { heights: [[0.2, floor - 0.1 + wander()]], long, stress: 0.12, loud: 0.92 };
      return { heights: [[0.3, floor + 0.28 * top * x + wander()]], long, stress: i === 0 && w === 0 ? 0.3 : 0.15, loud: 0.95 };
    });
  }).map((notes, w) => notes.map((note, i) => habit(note, tune, w === last, i === notes.length - 1)));
}

/** The last syllable of a phrase whose last word carries it. */
function closing(ending: Ending, count: number, floor: number, top: number, long: number, strong: number, lean: number): Note {
  const stress = 1;
  switch (ending) {
    case 'goes on': return { heights: [[0, floor + 0.3], [0.75, 0.95 * strong]], long, stress: 0.7, loud: 1 };
    case 'asks': return count === 1
      ? { heights: [[0, 0.1], [0.65, 1.3 * strong], [1, 1.1]], long: long * lean, stress, loud: 1.08 }
      : { heights: [[0, 1.2 * strong], [0.8, 0.72]], long: long * 0.85, stress: 0.6, loud: 0.95 };
    case 'which': return { heights: [[0, count === 1 ? 0.9 : -0.05], [0.85, 0.75]], long, stress: count === 1 ? 1 : 0.4, loud: 0.95 };
    case 'trails': return { heights: [[0, floor + 0.45], [0.4, 0.2], [1, 0.08]], long: long * 1.5, stress: 0.5, loud: 0.72 };
    case 'calls': return { heights: [[0, top * 1.1], [0.3, top * 1.25], [1, -0.25]], long: long * 1.1 * lean, stress, loud: 1.2 };
    case 'falls': return count === 1
      ? { heights: [[0, 0.75 * top], [0.25, 0.8 * top], [0.95, -0.5]], long: long * lean, stress, loud: 1.02 }
      : { heights: [[0, 0.62 * top], [0.75, -0.48]], long: long * mix(1, lean, 0.6), stress: 0.75, loud: 0.86 };
  }
}

/** What somebody's tongue has got used to in fifty years. */
function habit(note: Note, tune: Tune, last: boolean, end: boolean): Note {
  const { heights, long, stress, loud } = note;
  const scaled = (by: number): Note['heights'] => heights.map(([at, height]) => [at, height * by]);
  switch (tune) {
    case 'sells': return end ? { heights: last ? [[0, 0.7], [0.3, 1.15], [0.8, 1.05], [1, 0.3]] : heights, long: long * (last ? 1.5 : 1.15), stress, loud: loud * (stress > 0.5 ? 1.15 : 1) } : note;
    case 'rocks': return end ? { heights: [[0, heights[0]![1] + 0.1], [0.35, heights[0]![1] + 0.75], [0.7, heights.at(-1)![1] - 0.15]], long: long * 1.12, stress, loud } : note;
    case 'reads': return { heights: scaled(0.5), long: 0.55 + 0.45 * long, stress: stress * 0.5, loud: 1 };
    case 'drawls': return stress >= 0.7 ? { heights: [[0, 1.05], [0.25, 1.1], [1, heights.at(-1)![1] - 0.15]], long: long * 1.4, stress, loud } : { ...note, long: long * 0.92 };
    case 'mutters': return { heights: scaled(0.7), long: 0.75 + 0.25 * long, stress: stress * 0.4, loud: 0.85 + 0.15 * loud };
    case 'explains': return { heights: scaled(0.9), long: long * (end ? 1.08 : 1.02), stress: stress * 0.7, loud };
    case 'curls': return end ? { ...note, long: long * (last ? 1.6 : 1.35) } : note;
    case 'plain': case 'sings': case 'lifts': return note;
  }
}

