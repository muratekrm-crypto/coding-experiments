/**
 * What Ternsea FM plays, and when, and what Dot plays upstairs before the shop is open. The recordings and their beats and chords lie in public/audio/music under the same id;
 * how they are written and built: art/music/README.md. A new piece needs one entry here and nothing else.
 */
import type { Season, Weekday } from '../shared/calendar';

/** What the music is for. `title` is the title page, `night` the way from one day to the next. */
export type DayPart = 'title' | 'morning' | 'open' | 'closing' | 'evening' | 'night';

export type Mood = 'warm' | 'light' | 'calm' | 'lively' | 'late';

export interface Song {
  /** Name of its files in public/audio/music. */
  id: string;
  title: string;
  by: string;
  mood: Mood;
  parts: readonly DayPart[];
  /** Who plays it. 'upstairs': Dot in the flat above the shop, whatever the radio does. Otherwise a station. */
  from?: 'upstairs';
  /** Another performance of the song with this id: whoever chooses that one may get this one. */
  like?: string;
  /** Everything below narrows it down; what is left out does not matter. A song that is narrower comes first when it fits. */
  seasons?: readonly Season[];
  weekdays?: readonly Weekday[];
  /** Kinds of weather: src/sim/systems/weather.ts, once there is one. */
  weather?: readonly string[];
  /** From and to, in hours of the day. */
  hours?: readonly [number, number];
}

/** What one may ask for, as far as a song cares. */
export interface Moment {
  part: DayPart;
  season: Season;
  weekday: Weekday;
  /** Hours since midnight. */
  hour: number;
  /** null while nobody knows. */
  weather: string | null;
}

export interface Station {
  id: string;
  name: string;
  /** In their order: while nothing has been played yet, the first one that fits comes first. */
  songs: readonly Song[];
}

const songs: readonly Song[] = [
  { id: 'small-change', title: 'Small Change', by: 'The Lantern Street Band', mood: 'warm', parts: ['title'] },
  { id: 'low-tide-bossa', title: 'Low Tide Bossa', by: 'Halloran Trio', mood: 'light', parts: ['open'] },
  { id: 'cash-up', title: 'Cash Up', by: 'double bass and brushes', mood: 'late', parts: ['closing', 'evening'] },
];

export const stations: readonly Station[] = [{ id: 'ternsea', name: 'Ternsea FM', songs }];

/** What lies on Dot's piano. */
export const sheets: readonly Song[] = [
  { id: 'small-change-dots-way', title: "Small Change, Dot's way", by: 'Dot, upstairs', mood: 'warm', parts: ['morning'], from: 'upstairs' },
  { id: 'before-opening', title: 'Before Opening', by: 'Dot, upstairs', mood: 'calm', parts: ['morning'], from: 'upstairs' },
  { id: 'before-opening-again', title: 'Before Opening, another morning', by: 'Dot, upstairs', mood: 'calm', parts: ['morning'], from: 'upstairs', like: 'before-opening' },
  { id: 'the-crate-on-saturday', title: 'The Crate on Saturday', by: 'Dot, upstairs', mood: 'light', parts: ['morning'], from: 'upstairs' },
];

/** In which order, on a day of its own, on a weekday, or as usual. The first of the usual ones comes again if a morning is very long. */
export const mornings: Readonly<Partial<Record<Weekday | number, readonly string[]>> & { usual: readonly string[] }> = {
  1: ['small-change-dots-way', 'before-opening', 'the-crate-on-saturday'],
  wed: ['small-change-dots-way', 'before-opening', 'the-crate-on-saturday'],
  fri: ['the-crate-on-saturday', 'before-opening', 'small-change-dots-way'],
  sat: ['the-crate-on-saturday', 'before-opening', 'small-change-dots-way'],
  usual: ['before-opening', 'small-change-dots-way', 'the-crate-on-saturday'],
};

/** All there is, whoever plays it. */
export const allSongs: readonly Song[] = [...stations.flatMap((station) => station.songs), ...sheets];

export function songOf(id: string): Song | undefined {
  return allSongs.find((song) => song.id === id);
}
