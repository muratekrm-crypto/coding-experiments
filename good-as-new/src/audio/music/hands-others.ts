/** The other players: bass, clarinet, organ, drum, and whoever holds a spanner. */
import { clamp } from '../dsp/core.ts';
import type { StrokeId } from '../dsp/drums-bodies.ts';
import { Sway } from './hands.ts';
import type { Cue, Hall } from './hands.ts';

/** Hz of the open strings of the bass. */
const OPEN = [41.2, 55, 73.4, 98] as const;

export function playBass(cues: readonly Cue[], { chance, hz, add }: Hall): void {
  const sway = new Sway('bass', chance);
  let last = -1;
  for (const cue of cues) {
    const tone = hz(cue.cents[0]!);
    let course = 0;
    while (course < 3 && OPEN[course + 1]! <= tone * 1.003) course++;
    const at = cue.at + sway.next(cue.marks);
    if (last >= 0 && last !== course) add(at + 0.02, { do: 'damp', who: 'bass', course: last, firmly: 0.5 });
    const force = clamp(cue.force * (1 + 0.05 * chance.bell()), 0.05, 1);
    if (cue.marks.includes('~')) {
      // From a little below, on one finger.
      add(at, { do: 'pluck', who: 'bass', course, hz: tone * 0.93, force, place: 0.2, up: false });
      add(at + 0.03, { do: 'fret', who: 'bass', course, hz: tone, seconds: 0.09, force: 0 });
    } else add(at, { do: 'pluck', who: 'bass', course, hz: tone, force, place: 0.21 + 0.03 * chance.white(), up: false });
    const held = cue.marks.includes('.') ? 0.45 : 0.9;
    add(at + (cue.until - cue.at) * held, { do: 'damp', who: 'bass', course, firmly: cue.closes ? 0.4 : 0.2 });
    last = course;
  }
}

/** Cues that hang together on one breath. */
function breaths(cues: readonly Cue[]): Cue[][] {
  const all: Cue[][] = [];
  for (const cue of cues) {
    if (cue.opens || all.length === 0) all.push([]);
    all.at(-1)!.push(cue);
  }
  return all;
}

export function playReed(cues: readonly Cue[], hall: Hall): void {
  const { chance, hz, add } = hall;
  const sway = new Sway('reed', chance);
  for (const line of breaths(cues)) {
    const heights = line.map((cue) => cue.cents[0]!);
    const low = Math.min(...heights);
    const span = Math.max(1, Math.max(...heights) - low);
    let before: number | null = null;
    let lungs = 0;
    line.forEach((cue, i) => {
      const cents = heights[i]!;
      const seconds = cue.until - cue.at;
      const at = cue.at + sway.next(cue.marks);
      const next = heights[i + 1];
      // He sings the line: up is towards you, down is away from you, and the last note is let go.
      const height = (cents - low) / span;
      const force = clamp(cue.force * (0.84 + 0.26 * height) * (1 + 0.06 * chance.bell()), 0.05, 1);
      const swell = next === undefined ? (seconds > 1 ? 0.35 : -0.75) : clamp((next - cents) / 400 + 0.25 * chance.bell(), -0.8, 1);
      // Long notes shake, short ones have no time to.
      const shake = seconds > 0.4 ? clamp(14 + 17 * seconds, 0, 40) * (1 + 0.2 * chance.white()) : 0;
      const again = before !== null && Math.abs(before - cents) < 1;
      if (again || (i > 0 && cue.marks.includes('!'))) {
        add(at - 0.028, { do: 'breathe' });
        before = null;
      }
      const leap = Math.abs(cents - (before ?? cents));
      const glides = cue.marks.includes('~') || (leap > 250 && chance.unit() < 0.5);
      const slide = glides ? Math.min(leap > 700 ? 0.42 : 0.26, seconds * 0.5) : 0.02 + 0.00009 * leap + 0.015 * chance.unit();
      const scoop = cue.marks.includes('~') ? 170 : before === null ? 40 + 45 * chance.unit() : 0;
      const blow = (when: number, tone: number, time: number, from: number, wide: number, grow: number) =>
        add(when, { do: 'blow', hz: hz(tone), force, slide: time, scoop: from, shake: wide, swell: grow });
      const free = before !== null && cue.length >= 2 && !/[~.!]/.test(cue.marks) && chance.unit() < hall.fancy * 0.45;
      if (cue.marks.includes('^') || (free && !glides)) {
        blow(at, hall.neighbour(cents, 1), 0.006, 0, 0, 0);
        blow(at + 0.055 + 0.008 * chance.white(), cents, 0.008, 0, shake, swell);
      } else if (cue.marks.includes('*')) {
        const turns = Math.max(1, Math.floor((seconds * 0.55) / 0.13));
        for (let k = 0; k < turns; k++) {
          blow(at + 0.13 * k, cents, 0.008, k === 0 ? scoop : 0, 0, 0);
          blow(at + 0.13 * k + 0.07, hall.neighbour(cents, 1), 0.008, 0, 0, 0);
        }
        blow(at + 0.13 * turns, cents, 0.01, 0, shake, swell);
      // A long slide leaves early, so that it arrives not much after the beat.
      } else blow(glides && before !== null ? at - 0.45 * slide : at, cents, slide, scoop, shake, swell);
      before = cents;
      lungs += seconds;
      if (next === undefined) add(cue.until - 0.05 * chance.unit(), { do: 'breathe' });
      else if (cue.marks.includes('.')) {
        add(at + seconds * 0.55, { do: 'breathe' });
        before = null;
      } else if (lungs > 5.5 && seconds > 0.35) {
        // Even he has to breathe. He takes it from the end of a long note.
        add(cue.until - 0.13, { do: 'breathe' });
        before = null;
        lungs = 0;
      }
    });
  }
}

export function playOrgan(cues: readonly Cue[], { chance, hz, add }: Hall): void {
  const sway = new Sway('organ', chance);
  for (const cue of cues) {
    const at = cue.at + sway.next(cue.marks);
    const held = (cue.until - cue.at) * (cue.marks.includes('.') ? 0.45 : cue.closes ? 0.9 : 0.97);
    cue.cents.forEach((cents, k) => {
      add(at + k * 0.006 * (1 + chance.white()), { do: 'press', hz: hz(cents), force: cue.force * (1 + 0.06 * chance.white()), seconds: held });
    });
  }
}

/** Letters in the score. Small ones are played lightly. */
const DRUM: Readonly<Record<string, StrokeId>> = { d: 'dum', t: 'tek', k: 'ka', s: 'slap', f: 'flick' };
const METAL: Readonly<Record<string, StrokeId>> = { i: 'small', o: 'big', y: 'tray', s: 'spoon', g: 'glass', n: 'snap' };

export const isStroke = (part: 'drum' | 'metal', letter: string): boolean =>
  letter.toLowerCase() in (part === 'drum' ? { ...DRUM, r: 1 } : METAL);

export function playDrum(cues: readonly Cue[], { chance, add }: Hall): void {
  const sway = new Sway('drum', chance);
  for (const cue of cues) {
    const at = cue.at + sway.next(cue.marks);
    const letter = cue.stroke.toLowerCase();
    const force = clamp(cue.force * (letter === cue.stroke ? 0.52 : 1) * (1 + 0.06 * chance.bell()), 0.04, 1);
    if (letter === 'r') {
      // A roll of both hands, thrown towards the next beat.
      const strokes = Math.max(3, Math.round((cue.until - cue.at) / 0.062));
      for (let k = 0; k < strokes; k++) {
        const share = k / strokes;
        add(at + (cue.until - cue.at) * share + 0.002 * chance.bell(), {
          do: 'strike', stroke: k % 2 ? 'ka' : 'tek', force: force * (0.45 + 0.5 * share + 0.08 * chance.white()),
        });
      }
      continue;
    }
    add(at, { do: 'strike', stroke: DRUM[letter]!, force });
    // A nail or a second finger that comes along. It is what makes a *tek* a hand and not a button.
    if (letter === 't' && force > 0.45 && chance.unit() < 0.4) {
      add(at + 0.014 + 0.008 * chance.unit(), { do: 'strike', stroke: 'flick', force: force * 0.45 });
    }
  }
}

export function playMetal(cues: readonly Cue[], { chance, add }: Hall): void {
  const sway = new Sway('metal', chance);
  for (const cue of cues) {
    const letter = cue.stroke.toLowerCase();
    const force = clamp(cue.force * (letter === cue.stroke ? 0.55 : 1) * (1 + 0.09 * chance.bell()), 0.04, 1);
    const at = cue.at + sway.next(cue.marks);
    add(at, { do: 'strike', stroke: METAL[letter]!, force });
    // Spoons lie back to back in one hand and rattle.
    if (letter === 's' && chance.unit() < 0.5) add(at + 0.022 + 0.01 * chance.unit(), { do: 'strike', stroke: 'spoon', force: force * 0.4 });
  }
}
