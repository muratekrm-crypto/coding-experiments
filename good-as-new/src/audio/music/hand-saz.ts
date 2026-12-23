/**
 * The hands on the bağlama. The left stops the lower course for nearly everything and lets the
 * others hum; the right draws the plectrum down on the beat and up off it. Between the strokes the
 * left goes on playing: it hammers the neighbour on and pulls it off (*çarpma*), and slides over
 * frets, which one hears one by one.
 */
import { clamp } from '../dsp/core.ts';
import { crossed } from './tuning.ts';
import { Sway } from './hands.ts';
import type { Cue, Hall } from './hands.ts';

/** Cents of the open courses above *la*: lower, middle, upper. */
const OPEN = [0, -702, -204] as const;
/** Seconds between two courses of a stroke across all of them. */
const ACROSS = 0.0075;

export function playSaz(cues: readonly Cue[], hall: Hall): void {
  const { chance, hz, add } = hall;
  const sway = new Sway('saz', chance);
  let last = { cents: 0, course: 0, until: -1 };
  let place = 0;

  cues.forEach((cue, i) => {
    const cents = cue.cents[0]!;
    // Below the open lower course the finger moves over: *sol* is open on the upper one.
    const course = cents >= -5 ? 0 : cents >= OPEN[2] - 5 ? 2 : 1;
    const at = cue.at + sway.next(cue.marks);
    const seconds = cue.until - cue.at;
    const up = !cue.beat && cue.place % 1 === 0 && !cue.marks.includes('!');
    const soft = cue.marks.includes('?') ? 0.55 : 1;
    const force = clamp(cue.force * soft * (up ? 0.84 : 1) * (1 + 0.05 * chance.bell()), 0.05, 1);
    // Softly he plays further from the bridge, where it is rounder.
    place = 0.7 * place + 0.3 * 0.03 * chance.white();
    const where = 0.115 + 0.075 * (1 - force) + place;
    const near = Math.abs(cents - last.cents) <= 510 && course === last.course;
    const linked = near && cue.at - last.until < 0.06;
    const pluck = (when: number, on: number, tone: number, hard: number, upwards: boolean) =>
      add(when, { do: 'pluck', who: 'saz', course: on, hz: hz(tone), force: hard, place: where, up: upwards });

    if (cue.marks.includes('=') && linked) {
      add(at, { do: 'fret', who: 'saz', course, hz: hz(cents), seconds: 0.0025, force: 0.75 * force });
    } else if (cue.marks.includes('~')) {
      const from = linked && last.cents !== cents ? last.cents : hall.neighbour(cents, -2);
      pluck(at, course, from, force, false);
      const steps = crossed(from, cents);
      const glide = Math.min(0.13, 0.45 * seconds);
      steps.forEach((tone, k) => {
        // Slowly off the first fret, quickly over the rest.
        const share = Math.sqrt((k + 1) / steps.length);
        add(at + 0.012 + glide * share, { do: 'fret', who: 'saz', course, hz: hz(tone), seconds: 0.007, force: 0 });
      });
    } else pluck(at, course, cents, force, up);

    if (cue.marks.includes('+')) {
      // The stroke crosses the open courses first and lands on the melody.
      const others = [1, 2, 0].filter((on) => on !== course);
      others.forEach((on, k) => {
        const when = up ? at + ACROSS * (k + 1) : at - ACROSS * (others.length - k) * (1 + 0.2 * chance.white());
        pluck(when, on, OPEN[on]!, force * (0.5 + 0.1 * chance.white()), up);
      });
    }

    if (cue.marks.includes(':')) {
      // Tremolo: quick strokes to and fro, swelling towards the end.
      const strokes = Math.max(2, Math.round(seconds / 0.077));
      for (let k = 1; k < strokes; k++) {
        const share = k / strokes;
        pluck(at + seconds * share + 0.003 * chance.bell(), course, cents, force * (0.5 + 0.3 * share + 0.06 * chance.white()), k % 2 === 1);
      }
    }

    const trill = cue.marks.includes('*');
    const grace = cue.marks.includes('^')
      || (!trill && cue.length >= 2 && !/[~=:.!]/.test(cue.marks) && chance.unit() < hall.fancy * 0.4);
    if (grace || trill) {
      const above = hall.neighbour(cents, 1);
      const times = trill ? Math.max(2, Math.floor((seconds * 0.6) / 0.115)) : 1;
      for (let k = 0; k < times; k++) {
        const on = at + 0.058 + k * 0.115 * (1 + 0.08 * chance.white());
        add(on, { do: 'fret', who: 'saz', course, hz: hz(above), seconds: 0.002, force: 0.6 * force });
        add(on + 0.05 + 0.006 * chance.white(), { do: 'fret', who: 'saz', course, hz: hz(cents), seconds: 0.002, force: 0.5 * force });
      }
    }

    // In a long note the thumb brushes the open strings once more, to keep the pot boiling.
    if (cue.length >= 3 && !cue.closes && !cue.marks.includes(':') && chance.unit() < hall.fancy) {
      const when = at + seconds * (1 - 1 / cue.length);
      pluck(when, 2, OPEN[2], 0.3 * force, true);
      pluck(when + ACROSS, 1, OPEN[1], 0.26 * force, true);
    }

    if (cue.marks.includes('.')) add(at + 0.5 * seconds, { do: 'damp', who: 'saz', course, firmly: 0.6 });
    if (course !== last.course && i > 0) add(at + 0.03, { do: 'damp', who: 'saz', course: last.course, firmly: 0.12 });
    if (cue.closes) {
      // A rest is played too: the edge of the hand comes down.
      const next = cues[i + 1];
      // In a short rest it falls, in a long one it only comes to lie there.
      const firmly = next ? clamp(0.2 / Math.max(0.1, next.at - cue.until), 0.09, 0.42) : 0.03;
      const end = cue.until + 0.006 * chance.bell();
      for (let on = 0; on < 3; on++) add(end + 0.004 * on, { do: 'damp', who: 'saz', course: on, firmly });
    }
    last = { cents, course, until: cue.until };
  });
}
