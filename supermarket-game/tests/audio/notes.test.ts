/** Melodies made of units, scans and coins: in the scale, on the chord where they rest, singable, never the same note for long. */
import { describe, expect, it } from 'vitest';
import { createRng, int } from '../../src/shared/rng';
import { createMelody, HOME, rank, run, snap, type Harmony } from '../../src/audio/notes';
import { createTakes, rangeOf } from '../../src/audio/takes';
import { sounds } from '../../src/audio/table';
import bossa from '../../public/audio/music/low-tide-bossa.json';
import cashUp from '../../public/audio/music/cash-up.json';

const chords: Harmony[] = [HOME, ...bossa.chords, ...cashUp.chords];
const classOf = (note: number) => note % 12;
const range = rangeOf('scan');

/** Forty notes, half a second apart, over one chord. */
function sing(harmony: Harmony, seed: number, count = 40) {
  const melody = createMelody(createRng(seed));
  return Array.from({ length: count }, (_, i) => melody.next(harmony, range, i * 0.5, i === count - 1));
}

describe('a melody', () => {
  it('stays in the scale and in the range of the sound, over every chord of the songs', () => {
    for (const harmony of chords) {
      const allowed = new Set([...harmony.scale, ...harmony.tones]);
      for (const note of sing(harmony, 1)) {
        expect(allowed).toContain(classOf(note));
        expect(note).toBeGreaterThanOrEqual(range[0]);
        expect(note).toBeLessThanOrEqual(range[1]);
      }
    }
  });

  it('rests on the chord with every second note and at the end', () => {
    for (const harmony of chords) {
      const notes = sing(harmony, 2);
      for (let i = 0; i < notes.length; i += 2) expect(harmony.tones).toContain(classOf(notes[i]!));
      expect(harmony.tones).toContain(classOf(notes.at(-1)!));
    }
  });

  it('climbs in small steps and never repeats a note', () => {
    for (const [seed, harmony] of chords.entries()) {
      const steps = sing(harmony, seed).map((note, i, all) => note - (all[i - 1] ?? note - 1));
      expect(steps).not.toContain(0);
      const leaps = steps.filter((step) => Math.abs(step) > 7);
      // Only the way back down from the top is long, and it is an octave or a little more.
      for (const leap of leaps) expect(leap).toBeLessThan(0);
      expect(Math.min(...steps)).toBeGreaterThanOrEqual(-19);
      expect(steps.filter((step) => step > 0).length).toBeGreaterThan(steps.length * 0.6);
    }
  });

  it('begins again from below after a pause', () => {
    const melody = createMelody(createRng(1));
    const first = melody.next(HOME, range, 0);
    for (let i = 1; i < 6; i++) melody.next(HOME, range, i * 0.4);
    expect(melody.next(HOME, range, 9)).toBe(first);
  });

  it('follows when the chord changes in the middle', () => {
    const melody = createMelody(createRng(3));
    for (const [i, harmony] of chords.entries()) {
      const note = melody.next(harmony, range, i * 0.4);
      expect([...harmony.scale, ...harmony.tones]).toContain(classOf(note));
    }
  });
});

describe('a run of ticks', () => {
  it('has a note for each, ends on the chord, and moves by steps', () => {
    for (const harmony of chords) {
      for (const count of [1, 2, 5, 12, 30, 60]) {
        const notes = run(harmony, rangeOf('pour_tin'), count);
        expect(notes).toHaveLength(count);
        expect(harmony.tones).toContain(classOf(notes.at(-1)!));
        for (let i = 1; i < count; i++) expect(Math.abs(notes[i]! - notes[i - 1]!)).toBeLessThanOrEqual(5);
      }
    }
  });

  it('climbs if it is short', () => {
    const notes = run(HOME, rangeOf('pour_tin'), 6);
    expect(notes).toEqual(notes.toSorted((a, b) => a - b));
  });
});

it('things of different size have a note each', () => {
  for (const harmony of chords) {
    for (const count of [2, 4, 6]) {
      const notes = Array.from({ length: count }, (_, place) => rank(harmony, rangeOf('coin_tray'), place, count));
      expect(notes).toEqual([...new Set(notes)].toSorted((a, b) => a - b));
    }
  }
});

it('a bell gives way by a whole tone at most', () => {
  for (const harmony of chords) {
    for (const bell of [72, 84, 89]) {
      const note = snap(harmony, bell);
      expect(Math.abs(note - bell)).toBeLessThanOrEqual(2);
      expect([...harmony.tones, ...harmony.scale]).toContain(classOf(note));
    }
  }
});

describe('takes', () => {
  it('are never played twice in a row', () => {
    const takes = createTakes(createRng(1));
    for (const id of ['step_wood', 'carton_put', 'ui_press', 'take_tin', 'ui_step'] as const) {
      let last = -1;
      for (let i = 0; i < 60; i++) {
        const { index } = takes.choose(id);
        expect(index).not.toBe(last);
        last = index;
        takes.played(id, index);
      }
    }
  });

  it('are never heard twice in a row, whatever was asked for ahead', () => {
    const takes = createTakes(createRng(3));
    const rng = createRng(4);
    const heard: [number, number][] = [];
    for (let i = 0; i < 400; i++) {
      // As with steps: now, or up to a third of a second later.
      const when = i * 0.1 + int(rng, 0, 3) * 0.11;
      const { index } = takes.choose('belt_tin', undefined, when);
      takes.played('belt_tin', index, when);
      heard.push([when, index]);
    }
    const order = heard.toSorted(([a], [b]) => a - b).map(([, index]) => index);
    expect(order.filter((index, i) => index === order[i - 1])).toEqual([]);
  });

  it('are stretched by three semitones at most to reach a note', () => {
    const takes = createTakes(createRng(2));
    for (const id of ['scan', 'pour_tin', 'pour_glass', 'pour_card', 'pour_bag', 'coin'] as const) {
      const [from, to] = rangeOf(id);
      for (let note = Math.ceil(from); note <= to; note++) {
        const { index, rate } = takes.choose(id, note);
        expect(Math.abs(12 * Math.log2(rate))).toBeLessThanOrEqual(3.6);
        expect(rate * sounds[id].pitch![index]!).toBeCloseTo(440 * 2 ** ((note - 69) / 12), 1);
      }
    }
  });
});
