/** What the radio plays next, and where a song is left: with three songs, and with all that are planned. */
import { describe, expect, it } from 'vitest';
import { createProgramme, fits, phraseEnd, placeIn, radioSpot, REST, SIGNAL, type Track } from '../../src/audio/radio';
import { songOf, stations, type DayPart, type Moment, type Song } from '../../src/data/songs';
import { seasonOf, weekdayOf } from '../../src/shared/calendar';
import { createRng } from '../../src/shared/rng';
import { createSim } from '../../src/sim/kernel';
import { getPreset } from '../../src/test/presets';
import bossa from '../../public/audio/music/low-tide-bossa.json';
import cashUp from '../../public/audio/music/cash-up.json';
import title from '../../public/audio/music/small-change.json';

const song = (id: string, parts: DayPart[], more: Partial<Song> = {}): Song => ({ id, title: id, by: 'somebody', mood: 'light', parts, ...more });
const at = (part: DayPart, more: Partial<Moment> = {}): Moment => ({ part, season: 'spring', weekday: 'tue', hour: 12, weather: null, ...more });

/** As in docs/content.md, J. */
const ALL: Song[] = [
  song('small-change', ['title']),
  song('low-tide-bossa', ['open']),
  song('terrazzo', ['open']),
  song('clerks-shuffle', ['open']),
  song('orange-lamps', ['open', 'closing', 'evening'], { hours: [15, 22] }),
  song('bus-at-930', ['open'], { hours: [9, 18] }),
  song('herring-in-love', ['open'], { weather: ['rain', 'storm'] }),
  song('sixty-buns', ['open'], { weekdays: ['sat', 'fri'] }),
  song('before-opening', ['morning']),
  song('cash-up', ['closing', 'evening']),
  song('regatta', ['open'], { seasons: ['spring', 'summer'], weekdays: ['sun'] }),
  song('long-table', ['open'], { seasons: ['autumn'], weekdays: ['sun'] }),
  song('snow-on-the-slipway', ['open'], { seasons: ['winter'], weather: ['snow'] }),
  song('the-last-lamp', ['evening'], { weekdays: ['sun'] }),
];

const LENGTH = 143;

/** So many hours of radio. `momentAt` says what it is like after so many seconds. */
function listen(songs: readonly Song[], hours: number, momentAt: (seconds: number) => Moment, seed = 1) {
  const programme = createProgramme(songs, createRng(seed, 'test'));
  const played: { id: string; from: number; wait: number; signal: boolean; moment: Moment }[] = [];
  for (let now = 0; now < hours * 3600; ) {
    const moment = momentAt(now);
    const plan = programme.next(moment, now);
    if (!plan) {
      now += 5;
      continue;
    }
    now += plan.wait;
    played.push({ id: plan.song.id, from: now, wait: plan.wait, signal: plan.signal, moment });
    now += LENGTH;
    programme.aired(plan.song.id, now);
  }
  return played;
}

/** Days as they are in the game: 20 s of morning, 440 s open, 60 s closing, 180 s of evening. */
function dayAt(seconds: number): Moment {
  const day = Math.floor(seconds / 700) + 1;
  const into = seconds % 700;
  const part = into < 20 ? 'morning' : into < 460 ? 'open' : into < 520 ? 'closing' : 'evening';
  return { part, season: seasonOf(day), weekday: weekdayOf(day), hour: into < 20 ? 8 : Math.min(20, 8 + (into - 20) / 40), weather: day % 5 === 0 ? 'rain' : 'sun' };
}

describe('the programme', () => {
  it('has something for every part of the day that needs music, and nothing that is not there', () => {
    for (const { songs } of stations) for (const { id } of songs) expect(songOf(id)?.id).toBe(id);
    const { songs } = stations[0]!;
    expect(songs.filter((each) => fits(each, at('title')))).toHaveLength(1);
    for (const part of ['open', 'closing', 'evening'] as const) expect(songs.some((each) => fits(each, at(part)))).toBe(true);
    for (const part of ['morning', 'night'] as const) expect(createProgramme(songs, createRng(1)).next(at(part), 0)).toBeNull();
  });

  it('knows the songs by the titles and players that are written into their files', () => {
    for (const file of [bossa, cashUp, title]) expect(songOf(file.id)).toMatchObject({ title: file.title, by: file.by });
  });

  it('with three songs: the bossa by day, Cash Up from closing time on, and quiet rather than the same again', () => {
    const { songs } = stations[0]!;
    const played = listen(songs, 4, dayAt);
    for (const { id, moment } of played) expect(id).toBe(moment.part === 'open' ? 'low-tide-bossa' : 'cash-up');
    for (const [i, { id, wait }] of played.entries()) {
      const isAgain = played[i - 1]?.id === id;
      const isThird = isAgain && played[i - 2]?.id === id;
      expect(wait).toBeGreaterThan(isThird ? 240 : isAgain ? 100 : 3.9);
      if (!isAgain) expect(wait).toBeLessThanOrEqual(12);
    }
  });

  it('with all fourteen: whoever has rested comes before whoever has not, for forty hours', () => {
    const played = listen(ALL, 40, dayAt);
    const ends = new Map<string, number>();
    for (const { id, from, wait, moment } of played) {
      const now = from - wait;
      expect(fits(ALL.find((each) => each.id === id)!, moment)).toBe(true);
      const restedOthers = ALL.filter((each) => fits(each, moment) && now - (ends.get(each.id) ?? -Infinity) >= REST);
      if (now - (ends.get(id) ?? -Infinity) < REST) {
        expect(restedOthers).toEqual([]);
      }
      ends.set(id, from + LENGTH);
    }
    expect(played.length).toBeGreaterThan(600);
    expect(new Set(played.map(({ id }) => id)).size).toBeGreaterThanOrEqual(10);
    // Only a handful fit an ordinary noon, so they do come back sooner; but never the same one twice if there is another.
    for (const [i, { id, moment }] of played.entries()) if (ALL.filter((each) => fits(each, moment)).length > 1) expect(played[i - 1]?.id).not.toBe(id);
  });

  it('with enough songs none comes back within forty minutes', () => {
    const many = Array.from({ length: 24 }, (_, i) => song(`song-${i}`, ['open']));
    const played = listen(many, 24, () => at('open'));
    for (const [i, { id, from }] of played.entries()) {
      const before = played.slice(0, i).findLast((other) => other.id === id);
      if (before) expect(from - before.from - LENGTH).toBeGreaterThanOrEqual(REST);
    }
    // And no two weeks are the same.
    const orderOf = (seed: number) => listen(many, 3, () => at('open'), seed).map(({ id }) => id).join();
    expect(orderOf(1)).not.toBe(orderOf(2));
    expect(orderOf(1)).toBe(orderOf(1));
  });

  it('plays what was made for the moment first: rain, snow, a holiday', () => {
    const programme = createProgramme(ALL, createRng(1));
    expect(programme.next(at('open', { weather: 'rain' }), 0)?.song.id).toBe('herring-in-love');
    expect(programme.next(at('open', { season: 'winter', weather: 'snow' }), 0)?.song.id).toBe('snow-on-the-slipway');
    expect(programme.next(at('open', { weekday: 'sun', season: 'summer', hour: 10 }), 0)?.song.id).toBe('regatta');
    expect(programme.next(at('morning', { hour: 7.9 }), 0)?.song.id).toBe('before-opening');
  });

  it('says who it is now and then, never twice in a row, and never without room for it', () => {
    const played = listen(ALL, 20, dayAt);
    const signals = played.filter(({ signal }) => signal);
    expect(signals.length / played.length).toBeGreaterThan(0.12);
    expect(signals.length / played.length).toBeLessThan(0.45);
    for (const [i, { signal, wait }] of played.entries()) {
      if (!signal) continue;
      expect(wait).toBeGreaterThan(SIGNAL);
      expect(played[i - 1]?.signal ?? false).toBe(false);
    }
  });

  it('leaves out a song that is broken, and tries it again later', () => {
    const programme = createProgramme([song('t', ['title']), song('a', ['open']), song('b', ['evening']), song('s', ['evening'], { seasons: ['winter'] })], createRng(1));
    expect(programme.next(at('open'), 0)?.song.id).toBe('a');
    // Before the shop is silent all day, one from the evening stands in. The title song never does.
    programme.broken('a', 0);
    expect(programme.next(at('open'), 1)?.song.id).toBe('b');
    programme.broken('b', 1);
    expect(programme.next(at('open'), 2)).toBeNull();
    expect(programme.next(at('open'), 700)?.song.id).toBe('a');
  });
});

describe('within a song', () => {
  const tracks: Track[] = [bossa, cashUp, title];

  it('a phrase ends on a bar line, best at the end of a section', () => {
    for (const track of tracks) {
      for (let time = 0; time < track.duration - 20; time += 1.7) {
        const end = phraseEnd(track, time + 1.5, time + 12);
        expect(end).toBeGreaterThanOrEqual(time + 1.5);
        expect(end).toBeLessThanOrEqual(time + 12);
        const isBar = track.sections.some((section) => Math.abs(section.end - end) < 0.01) || track.beats.some((beat) => Math.abs(beat - end) < 0.001);
        expect(isBar, `${track.id} at ${time}`).toBe(true);
        const sectionEnd = track.sections.find((section) => section.end >= time + 1.5 && section.end <= time + 12);
        if (sectionEnd) expect(end).toBeCloseTo(sectionEnd.end, 2);
      }
    }
  });

  it('without a bar line in between it is left at once', () => {
    expect(phraseEnd(bossa, 20, 20.01)).toBe(20);
    expect(phraseEnd(bossa, 1000, 1010)).toBe(1000);
  });

  it('counts sections and bars as a musician does', () => {
    for (const track of tracks) {
      for (const section of track.sections) {
        expect(placeIn(track, section.t + 0.05)).toEqual({ section: section.name, bar: 1 });
        expect(placeIn(track, section.end - 0.1)).toEqual({ section: section.name, bar: section.bars });
      }
      expect(placeIn(track, 0)).toBeNull();
    }
  });
});

describe('the radio in the room', () => {
  it('stands on the counter and moves with it, and has a place without one', () => {
    const sim = createSim({ seed: 1, ...getPreset('slice').game });
    const counter = Object.values(sim.state.shop.furniture).find(({ kind }) => kind === 'dots_counter')!;
    const before = radioSpot(sim.state);
    expect(Math.hypot(before.x - counter.x, before.z - counter.z)).toBeLessThan(1.3);
    expect(before.y).toBeGreaterThan(0.8);
    counter.x += 1;
    counter.rot = 1;
    const after = radioSpot(sim.state);
    expect(Math.hypot(after.x - counter.x, after.z - counter.z)).toBeCloseTo(Math.hypot(before.x - counter.x + 1, before.z - counter.z), 5);
    expect(after).not.toEqual(before);
    expect(radioSpot({ shop: { ...sim.state.shop, furniture: {} } })).toMatchObject({ y: 1.1 });
  });

  it('can be switched and turned, once', () => {
    const sim = createSim({ seed: 1 });
    expect(sim.state.radio).toMatchObject({ on: true, station: stations[0]!.id });
    expect(sim.do({ type: 'radio.switch', on: true })).toEqual({ ok: false, reason: 'nothing_to_do' });
    expect(sim.do({ type: 'radio.switch', on: false, by: 0 })).toEqual({ ok: true });
    expect(sim.do({ type: 'radio.turn', volume: 0.3 })).toEqual({ ok: true });
    expect(sim.do({ type: 'radio.turn', volume: 1.1 })).toEqual({ ok: false, reason: 'bad_value' });
    expect(sim.state.radio).toMatchObject({ on: false, volume: 0.3 });
    expect(sim.drain().filter(({ type }) => type.startsWith('radio'))).toMatchObject([{ type: 'radio.switched', on: false, by: 0 }, { type: 'radio.turned', volume: 0.3 }]);
  });
});
