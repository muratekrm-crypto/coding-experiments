/** Where the song is now. Whoever plays it says once a frame what its audio element shows; everybody else reads here. */
import type { Harmony } from './notes';

/** What lies next to each song in public/audio/music, as far as it matters here. */
export interface SongTrack {
  id: string;
  /** Seconds of each beat. */
  beats: readonly number[];
  chords: readonly (Harmony & { t: number; end: number })[];
}

export interface SongPlace {
  id: string;
  /** Seconds since its beginning. */
  time: number;
  /** Number of the beat that sounds, with the way to the next one behind the point; below 0 before the first. */
  beat: number;
  /** null in a rest and after the last chord. */
  chord: Harmony | null;
}

export interface SongClock {
  /** A song starts. `time` reads its position in seconds, or null while it is loading. null: no song any more. */
  follow(track: SongTrack | null, time?: () => number | null): void;
  /** Once per frame, with seconds of real time. */
  frame(now: number): void;
  readonly now: SongPlace | null;
}

/** An audio element tells its position in steps. Differences up to this are smoothed out, larger ones are jumps. */
const JUMP = 0.12;

/** Index of the last entry whose time has come, or −1. */
export function lastBefore(times: ArrayLike<number>, time: number): number {
  let [low, high] = [0, times.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((times[middle] as number) <= time) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

export function createSongClock(): SongClock {
  let track: SongTrack | null = null;
  let read: () => number | null = () => null;
  let starts: number[] = [];
  let place: SongPlace | null = null;
  let [time, seen, before] = [0, -1, 0];

  return {
    follow(next, reader = () => null) {
      track = next;
      read = reader;
      starts = next?.chords.map(({ t }) => t) ?? [];
      place = null;
      seen = -1;
    },
    frame(now) {
      const shown = track ? read() : null;
      const passed = Math.max(0, now - before);
      before = now;
      if (!track || shown === null) {
        place = null;
        return;
      }
      if (place === null || Math.abs(shown - time) > JUMP) time = shown;
      // Runs on by itself between two steps of the element, and is drawn towards what it says.
      else if (shown !== seen) time += passed + (shown - time - passed) * 0.2;
      else time = Math.min(time + passed, shown + JUMP);
      seen = shown;

      const beat = lastBefore(track.beats, time);
      const [from, to] = [track.beats[beat], track.beats[beat + 1]];
      const part = from === undefined ? 0 : to === undefined ? Math.min(0.999, time - from) : (time - from) / (to - from);
      const chord = track.chords[lastBefore(starts, time)];
      place = { id: track.id, time, beat: beat < 0 ? -1 : beat + part, chord: chord && time < chord.end ? chord : null };
    },
    get now() {
      return place;
    },
  };
}
