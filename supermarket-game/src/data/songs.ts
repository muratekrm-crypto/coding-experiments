/**
 * What Ternsea FM plays, and when. The recordings and their beats and chords lie in public/audio/music under the same id;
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

/** The song of this id, on any station. */
export function songOf(id: string): Song | undefined {
  return stations.flatMap((station) => station.songs).find((song) => song.id === id);
}
