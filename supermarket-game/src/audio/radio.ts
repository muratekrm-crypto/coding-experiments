/**
 * What the radio plays next, when, and where a song may be left. Only arithmetic: no clock, no file, no loudspeaker, so
 * that a week of programme can be tested in a moment. src/audio/music.ts puts it on the air.
 */
import { furniture } from '../data/index';
import type { Moment, Song } from '../data/songs';
import { toWorld } from '../shared/grid';
import { chance, pick, range, type Rng } from '../shared/rng';
import type { WorldState } from '../sim/types';
import { lastBefore, type SongTrack } from './song';
import type { Spot } from './space';

/** All that lies next to a song in public/audio/music. */
export interface Track extends SongTrack {
  /** Beats in a bar. */
  metre: number;
  /** Seconds, with the last note faded. */
  duration: number;
  sections: readonly { name: string; t: number; end: number; bars: number }[];
}

/* ------------------------------------------------------------------ the programme */

/** Seconds after which a song may come again without anybody minding. */
export const REST = 40 * 60;
/** Seconds between two songs: time to hear the shop. */
export const BREATH = [4, 12] as const;
/** The same song again, because no other fits: seconds of quiet before the second and before every further time. */
const AGAIN = [110, 260] as const;
/** The signal of the station begins so many seconds before the song: it needs two and a half, and then a moment. */
export const SIGNAL = 5;
/** A song that could not be loaded is left alone for so long. */
const BROKEN = 10 * 60;

export interface Plan {
  song: Song;
  /** Seconds until it begins. */
  wait: number;
  /** The station says who it is before the song. */
  signal: boolean;
}

export interface Programme {
  /** null if nothing fits: then the radio is silent. `now` in seconds of any clock that runs evenly. */
  next(moment: Moment, now: number): Plan | null;
  /** This song has been heard until now. */
  aired(id: string, now: number): void;
  /** Its file does not work. */
  broken(id: string, now: number): void;
}

export function fits(song: Song, { part, season, weekday, hour, weather }: Moment): boolean {
  return (
    song.parts.includes(part) &&
    (song.seasons?.includes(season) ?? true) &&
    (song.weekdays?.includes(weekday) ?? true) &&
    (song.weather === undefined || (weather !== null && song.weather.includes(weather))) &&
    (song.hours === undefined || (hour >= song.hours[0] && hour < song.hours[1]))
  );
}

/** How closely a song is made for a moment. Weather passes quickly, so its songs go first; hours come round every day. */
const narrowness = ({ seasons, weekdays, weather, hours }: Song) => (weather ? 4 : 0) + (weekdays ? 2 : 0) + (seasons ? 1 : 0) + (hours ? 0.5 : 0);

export function createProgramme(songs: readonly Song[], rng: Rng): Programme {
  const heard = new Map<string, number>();
  const broken = new Map<string, number>();
  let last = '';
  let times = 0;
  let signalled = true;

  function choose(moment: Moment, now: number): Song | null {
    const works = songs.filter(({ id }) => now - (broken.get(id) ?? -Infinity) > BROKEN);
    let fitting = works.filter((song) => fits(song, moment));
    // If all that fit are broken, one from another part of the day is better than nothing.
    if (fitting.length === 0 && songs.some((song) => fits(song, moment))) {
      fitting = works.filter((song) => song.parts.some((part) => part !== 'title' && fits(song, { ...moment, part })));
    }
    const agoOf = ({ id }: Song) => now - (heard.get(id) ?? -Infinity);
    const rested = fitting.filter((song) => agoOf(song) >= REST);
    if (rested.length > 0) {
      const most = Math.max(...rested.map(narrowness));
      const best = rested.filter((song) => narrowness(song) === most);
      // With many to choose from, no two weeks are alike; with a few, their order is clear.
      return best.length > 3 ? pick(rng, longestAgo(best, agoOf).slice(0, Math.ceil(best.length / 2))) : (longestAgo(best, agoOf)[0] ?? null);
    }
    return longestAgo(fitting, agoOf)[0] ?? null;
  }

  return {
    next(moment, now) {
      const song = choose(moment, now);
      if (!song) return null;
      const again = song.id === last ? (AGAIN[Math.min(times, AGAIN.length) - 1] ?? 0) : 0;
      const wait = again + range(rng, ...BREATH);
      // Never twice in a row, and only where there is room for it.
      signalled = !signalled && wait > SIGNAL + 1 && chance(rng, 0.6);
      return { song, wait, signal: signalled };
    },
    aired(id, now) {
      times = id === last ? times + 1 : 1;
      last = id;
      heard.set(id, now);
    },
    broken(id, now) {
      broken.set(id, now);
    },
  };
}

/** Longest ago first; those that were never heard before all others, in the order of the list. */
function longestAgo(songs: readonly Song[], agoOf: (song: Song) => number): Song[] {
  return songs.toSorted((a, b) => (agoOf(a) === agoOf(b) ? 0 : agoOf(b) - agoOf(a)));
}

/* ------------------------------------------------------------------ within a song */

/**
 * Where a song may be left between two times, in seconds: at the end of a section if there is one, else after eight
 * bars, four, or at any bar. Without a bar in between, at the earliest moment.
 */
export function phraseEnd(track: Track, earliest: number, latest: number): number {
  let best = { rank: 0, time: earliest };
  for (const section of track.sections) {
    const first = lastBefore(track.beats, section.t + 0.03);
    for (let bar = 0; bar <= section.bars; bar++) {
      const time = bar === section.bars ? section.end : track.beats[first + bar * track.metre];
      if (time === undefined || time < earliest || time > latest) continue;
      const rank = bar === section.bars || bar === 0 ? 4 : bar % 8 === 0 ? 3 : bar % 4 === 0 ? 2 : 1;
      if (rank > best.rank) best = { rank, time };
    }
  }
  return best.time;
}

/** Section and bar, both as a musician counts them: from 1. */
export function placeIn(track: Track, time: number): { section: string; bar: number } | null {
  const section = track.sections.findLast(({ t }) => t <= time);
  if (!section || time >= section.end) return null;
  const beats = lastBefore(track.beats, time) - lastBefore(track.beats, section.t + 0.03);
  return { section: section.name, bar: Math.floor(Math.max(0, beats) / track.metre) + 1 };
}

/* ------------------------------------------------------------------ in the room */

const RADIO = /radio/;
/** Without counter and without radio: where one expects it, beside the door. */
const USUAL: Spot = { x: 6.6, y: 1.1, z: -1.4 };

/** The radio, if there is one among the furniture; else the end of the counter where the clerk can reach the knob. */
export function radioSpot({ shop }: Pick<WorldState, 'shop'>): Spot {
  const pieces = Object.values(shop.furniture);
  const own = pieces.find(({ kind }) => RADIO.test(kind));
  if (own) return { x: own.x, y: Math.min(1.6, furniture.get(own.kind).h), z: own.z };
  const counter = pieces.find(({ kind }) => furniture.get(kind).till);
  if (!counter) return USUAL;
  const { w, d } = furniture.get(counter.kind);
  return { ...toWorld({ x: w / 2 - 0.25, z: 0.2 - d / 2 }, counter), y: 1.05 };
}
