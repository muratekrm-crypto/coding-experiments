/** Dot's piano on paper: weeks of mornings, where she stops, what goods sing with her, and how the house carries it. */
import { describe, expect, it } from 'vitest';
import { createMelody, run } from '../../src/audio/notes';
import type { Track } from '../../src/audio/radio';
import { createHouse } from '../../src/audio/space';
import { rangeOf } from '../../src/audio/takes';
import { createRecital, lastNote, MOST, NOT_AGAIN, phraseBegin, PIANO } from '../../src/audio/upstairs';
import { mornings, sheets, songOf, stations } from '../../src/data/songs';
import { weekdayOf } from '../../src/shared/calendar';
import { createRng, range } from '../../src/shared/rng';
import beforeOpening from '../../public/audio/music/before-opening.json';
import beforeOpeningAgain from '../../public/audio/music/before-opening-again.json';
import crate from '../../public/audio/music/the-crate-on-saturday.json';
import dotsWay from '../../public/audio/music/small-change-dots-way.json';

const tracks: Record<string, Track> = { 'before-opening': beforeOpening, 'before-opening-again': beforeOpeningAgain, 'the-crate-on-saturday': crate, 'small-change-dots-way': dotsWay };

/** Two performances of one piece are the same piece. */
const pieceOf = (id: string) => songOf(id)!.like ?? id;

interface Played {
  id: string;
  piece: string;
  day: number;
  from: number;
  to: number;
  /** Of quiet before it. */
  wait: number;
}

/** So many mornings of so many seconds, with a day of `between` seconds in the shop after each. */
function live(days: number, lengthOf: (day: number) => number, between = 900, seed = 1): Played[] {
  const recital = createRecital(createRng(seed, 'dot'));
  const all: Played[] = [];
  let now = 0;
  for (let day = 1; day <= days; day++) {
    const end = now + lengthOf(day);
    for (let isFirst = true; now < end; isFirst = false) {
      const { song, wait } = recital.next(day, now, isFirst)!;
      now += wait;
      if (now >= end) break;
      const to = Math.min(end, now + tracks[song.id]!.duration);
      all.push({ id: song.id, piece: pieceOf(song.id), day, from: now, to, wait });
      now = to;
      recital.played(song, now);
    }
    now = end + between;
  }
  return all;
}

describe('what she plays', () => {
  it('begins on the first morning with the title tune, and on Fridays and Saturdays with their own', () => {
    const firsts = live(14, () => 300).filter(({ day }, i, all) => all[i - 1]?.day !== day);
    expect(firsts).toHaveLength(14);
    expect(firsts[0]!.id).toBe('small-change-dots-way');
    for (const { day, id, wait } of firsts) {
      expect(id === 'the-crate-on-saturday', `day ${day}`).toBe(['fri', 'sat'].includes(weekdayOf(day)));
      expect(wait).toBeGreaterThanOrEqual(6);
      expect(wait).toBeLessThanOrEqual(9);
    }
    // The quiet one is for most mornings.
    expect(firsts.filter(({ piece }) => piece === 'before-opening').length).toBeGreaterThan(6);
  });

  it('never plays anything twice within ten minutes, however long the mornings and however short the days', () => {
    for (const between of [20, 200, 900]) {
      const rng = createRng(between, 'mornings');
      const all = live(28, () => range(rng, 40, 1500), between, between);
      for (const [i, { piece, from, day }] of all.entries()) {
        const before = all.slice(0, i).findLast((played) => played.piece === piece);
        if (before) expect(from - before.to, `${piece} on day ${day}`).toBeGreaterThanOrEqual(NOT_AGAIN - 0.001);
      }
    }
  });

  it('has enough for ten minutes, looks for the next sheet in between, and after the third piece has her tea', () => {
    for (const day of [1, 2, 5]) {
      const morning = live(day, () => 1500).filter((played) => played.day === day);
      expect(new Set(morning.slice(0, 3).map(({ piece }) => piece)).size).toBe(3);
      for (const { wait } of morning.slice(1, 3)) {
        expect(wait).toBeGreaterThanOrEqual(20);
        expect(wait).toBeLessThanOrEqual(50);
      }
      expect(morning[3]!.piece).toBe('before-opening');
      // It is the same piece, and not the same recording.
      expect(morning[3]!.id).not.toBe(morning.find(({ piece }) => piece === 'before-opening')!.id);
      expect(morning[3]!.wait).toBeGreaterThanOrEqual(150);
    }
  });

  it('is hers and not the radio\'s', () => {
    expect(sheets.every(({ from, parts }) => from === 'upstairs' && parts.join() === 'morning')).toBe(true);
    expect(stations.flatMap(({ songs }) => songs).some(({ from, parts }) => from === 'upstairs' || parts.includes('morning'))).toBe(false);
    const known = [...new Set(sheets.map(({ id }) => pieceOf(id)))].toSorted();
    for (const order of Object.values(mornings)) expect([...(order ?? [])].toSorted()).toEqual(known);
  });

  it('leaves out a sheet that is torn, and forgets on the title page what was heard', () => {
    const recital = createRecital(createRng(1, 'dot'));
    const next = (now: number) => recital.next(1, now, true)?.song.id;
    recital.broken(songOf('small-change-dots-way')!);
    expect(next(0)).toBe('before-opening-again');
    recital.played(songOf('before-opening-again')!, 60);
    expect(next(61)).toBe('the-crate-on-saturday');
    recital.forget();
    expect(next(70)).toBe('before-opening-again');
    recital.broken(songOf('before-opening-again')!);
    expect(next(75)).toBe('before-opening');
    recital.broken(songOf('before-opening')!);
    recital.broken(songOf('the-crate-on-saturday')!);
    expect(next(80)).toBeUndefined();
  });
});

describe.each(sheets.map(({ id }) => id))('%s', (id) => {
  const track = tracks[id]!;
  const phrases = track.phrases!;

  it('is as long as a morning wants it', () => {
    expect(track.duration).toBeGreaterThan(100);
    expect(track.duration).toBeLessThan(150);
  });

  it('can be left at any moment within ten seconds, at the end of a phrase', () => {
    for (let time = 0; time < track.duration - 0.5; time += 0.25) {
      const end = lastNote(track, time);
      expect(end - time).toBeLessThanOrEqual(MOST);
      const isAtRest = !phrases.some((phrase) => phrase.t <= time && time < phrase.end);
      expect(isAtRest ? end === time : phrases.some((phrase) => phrase.end === end), `at ${time}`).toBe(true);
    }
  });

  it('goes on at the beginning of the phrase in which it was interrupted', () => {
    expect(phraseBegin(track, 1)).toBe(0);
    for (const time of [20, 50, 80]) {
      const begin = phraseBegin(track, time);
      expect(begin).toBeLessThanOrEqual(time);
      expect(time - begin).toBeLessThan(10.5);
      expect(phrases.map(({ t }) => t)).toContain(begin);
    }
  });

  it('lets goods poured into a shelf sing in the chord she plays', () => {
    const melody = createMelody(createRng(1, id));
    for (const touch of ['tin', 'glass', 'card', 'bag'] as const) {
      const notes = rangeOf(`pour_${touch}`);
      for (let time = 0.5; time < track.duration; time += 1.7) {
        const chord = track.chords.findLast(({ t }) => t <= time) ?? track.chords[0]!;
        const allowed = new Set([...chord.tones, ...chord.scale]);
        for (const note of [...run(chord, notes, 8), melody.next(chord, notes, time)]) expect(allowed, `${touch} at ${time}`).toContain(((note % 12) + 12) % 12);
      }
    }
  });
});

describe('through the house', () => {
  const house = createHouse((room) => room === 'shop' || room === 'back');
  const db = (gain: number) => 20 * Math.log10(gain);
  const at = (x: number, z: number, heading = Math.PI, open: string[] = []) => house.hear({ x, y: 1.62, z, heading }, PIANO, new Set(open));

  it('is nearest at the foot of the stairs, softer at the counter, and hardly there in the yard', () => {
    const [stairs, shop, counter, street, yard] = [at(0.8, -8), at(4, -3), at(7.3, -3.6), at(3.9, 2.2), at(4, -12)].map(({ gain }) => db(gain)) as [number, number, number, number, number];
    expect(stairs - shop).toBeGreaterThan(3);
    expect(shop).toBeGreaterThan(counter);
    expect(Math.abs(shop - street)).toBeLessThan(3);
    expect(yard).toBeLessThan(street - 6);
  });

  it('comes out of a window on the street, with its hammers, and through boards everywhere else', () => {
    const street = at(3.9, 2.2);
    expect(street.airy).toBeGreaterThan(0.95);
    expect(street.cutoff).toBeGreaterThan(4000);
    for (const heard of [at(0.8, -8), at(4, -3), at(7.3, -3.6), at(4, -12)]) {
      expect(heard.airy).toBeLessThan(0.05);
      expect(heard.cutoff).toBeLessThan(2000);
    }
    // Through a door that stands open some of it comes in.
    expect(at(6.5, -0.8, Math.PI, ['shop_door']).airy).toBeGreaterThan(at(6.5, -0.8).airy! + 0.2);
    // What does not come from upstairs has no window.
    expect(house.hear({ x: 4, y: 1.62, z: -3, heading: Math.PI }, { x: 7, y: 1, z: -4 }).airy).toBeUndefined();
  });

  it('comes from the side where the stairs go up', () => {
    // With the street behind us they are on the left.
    expect(at(6, -7.5).pan).toBeLessThan(-0.3);
    expect(at(6, -7.5, 0).pan).toBeGreaterThan(0.3);
  });

  it('does not jump on the way from the street to the stairs', () => {
    const way = [[5.6, 4.2], [6.5, 0.8], [6.5, -1], [7, -5], [7, -7.5], [0.8, -8]] as const;
    const door = ['shop_door'];
    let last = at(...way[0], Math.PI, door);
    for (let i = 1; i < way.length; i++) {
      const [[x0, z0], [x1, z1]] = [way[i - 1]!, way[i]!];
      const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.05);
      for (let k = 1; k <= steps; k++) {
        const heard = at(x0 + ((x1 - x0) * k) / steps, z0 + ((z1 - z0) * k) / steps, Math.PI, door);
        expect(Math.abs(db(heard.gain) - db(last.gain)), `near ${x1}, ${z1}`).toBeLessThan(2);
        // On the threshold the window above gives way to the ceiling.
        expect(Math.abs(heard.pan - last.pan)).toBeLessThan(i === 2 ? 0.3 : 0.12);
        expect(Math.abs(heard.airy! - last.airy!)).toBeLessThan(i === 2 ? 0.15 : 0.1);
        last = heard;
      }
    }
  });

  it('leaves her slippers where they were: they sound under the ceiling', () => {
    const steps = { x: 3, y: 3.3, z: -3 };
    const ear = { x: 4, y: 1.62, z: -3, heading: Math.PI };
    expect(house.hear(ear, steps).cutoff).toBeGreaterThan(10000);
  });
});
