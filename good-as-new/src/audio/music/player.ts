/**
 * Plays a score. Every seed is another evening: the same tune with other pushes, other grace notes
 * and other mistakes too small to be called that.
 */
import { Rand, clamp } from '../dsp/core.ts';
import { count, timeOf } from './clock.ts';
import type { Bar } from './clock.ts';
import { playSaz } from './hand-saz.ts';
import { isStroke, playBass, playDrum, playMetal, playOrgan, playReed } from './hands-others.ts';
import { byTime } from './hands.ts';
import type { Cue, Hall } from './hands.ts';
import type { Note, Score } from './score.ts';
import { BAND_OUTPUTS } from './take.ts';
import type { Deed, PartId, Take } from './take.ts';
import { centsOf, degrees, hertz } from './tuning.ts';
import type { MakamId } from './tuning.ts';

export interface PlayOptions {
  seed: number;
  /** Only these. */
  parts?: readonly PartId[];
}

/** What was written and when it was due, for whoever wants to check or to draw it. */
export interface Due extends Cue {
  part: PartId;
  section: string;
  bar: number;
}

export interface Performance {
  take: Omit<Take, 'id'>;
  bars: readonly Bar[];
  due: readonly Due[];
}

const HANDS = { saz: playSaz, reed: playReed, bass: playBass, organ: playOrgan, drum: playDrum, metal: playMetal } as const;
/** Seconds the last strings may ring. */
const RINGING = 3.5;

/** Weight of a place in the bar: the first beat most, the long one nearly as much, off the beat less. */
function accent(meter: readonly number[], at: number): { weight: number; beat: boolean } {
  let start = 0;
  for (let k = 0; k < meter.length; k++) {
    const inside = at - start;
    if (inside < meter[k]! - 1e-6) {
      const beat = inside < 1e-6;
      const main = k === 0 ? 1 : k === meter.length - 1 ? 0.96 : 0.87;
      return { weight: beat ? main : 0.74, beat };
    }
    start += meter[k]!;
  }
  return { weight: 0.7, beat: false };
}

export function perform(score: Score, { seed, parts = BAND_OUTPUTS }: PlayOptions): Performance {
  const bars = count(score, new Rand(seed * 7919 + 1));
  const deeds: Deed[] = [];
  const due: Due[] = [];
  parts.forEach((part) => {
    const chance = new Rand(seed * 104729 + BAND_OUTPUTS.indexOf(part) * 1299709 + 17);
    const written: { note: Note; bar: number; makam: MakamId }[] = [];
    bars.forEach(({ section, index }, bar) => {
      for (const note of section.parts.get(part)?.[index] ?? []) written.push({ note, bar, makam: section.makam });
    });
    const pitched = part !== 'drum' && part !== 'metal';
    const sounds = ({ note }: { note: Note }) => note.pitches.length > 0 || note.stroke !== '';
    const end = ({ note, bar }: { note: Note; bar: number }) => timeOf(bars[bar]!, note.at + note.length);
    const cues: Due[] = [];
    let ends = -1;
    written.forEach((entry, i) => {
      const { note, bar, makam } = entry;
      if (!sounds(entry)) return;
      if (!pitched && !isStroke(part, note.stroke)) throw new Error(`Bar ${bar + 1}: ${part} doesn't know "${note.stroke}"`);
      const at = timeOf(bars[bar]!, note.at);
      const until = end(entry);
      const next = written[i + 1];
      const { weight, beat } = accent(score.meter, note.at);
      cues.push({
        part, section: bars[bar]!.section.name, bar, at, until, place: note.at, length: note.length,
        cents: note.pitches.map((pitch) => centsOf(pitch, makam)), stroke: note.stroke, marks: note.marks,
        force: clamp(note.loud * weight * (note.marks.includes('!') ? 1.22 : 1), 0.05, 1),
        opens: at - ends > 0.01, closes: !next || !sounds(next) || timeOf(bars[next.bar]!, next.note.at) - until > 0.01, beat,
      });
      ends = until;
    });
    due.push(...cues);

    // The scale is that of the first section; graces in the others stay on their own notes' degrees.
    const scales = new Map<string, number[]>();
    const la = score.la * 2 ** ((score.tune[part] ?? 0) / 1200);
    let makam: MakamId = score.form[0]!.makam;
    const hall: Hall = {
      chance,
      fancy: score.fancy,
      hz: (cents) => hertz(cents, la),
      neighbour: (cents, steps) => {
        let scale = scales.get(makam);
        if (!scale) scales.set(makam, scale = degrees(makam).sort((a, b) => a - b));
        const near = scale.reduce((best, tone, k) => (Math.abs(tone - cents) < Math.abs(scale![best]! - cents) ? k : best), 0);
        return scale[clamp(near + steps, 0, scale.length - 1)]!;
      },
      add: (at, move) => { deeds.push({ ...move, at: Math.max(0, at) }); },
    };
    // Section by section, so that everybody knows which makam he is in.
    let from = 0;
    while (from < cues.length) {
      makam = bars[cues[from]!.bar]!.section.makam;
      let to = from;
      while (to < cues.length && bars[cues[to]!.bar]!.section.makam === makam) to++;
      HANDS[part](cues.slice(from, to), hall);
      from = to;
    }
  });
  deeds.sort(byTime);
  due.sort(byTime as unknown as (a: Due, b: Due) => number);
  const over = bars.at(-1)!.eighths.at(-1)!;
  return { take: { deeds, seconds: over + RINGING, mix: score.mix }, bars, due };
}
