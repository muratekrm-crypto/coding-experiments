/**
 * Dot at her piano, in the flat above the shop: what she plays on which morning, when she begins, and where she can stop.
 * She is not the radio: no knob, no station, no paper cone. Only arithmetic, as in radio.ts; src/audio/music.ts lets her play.
 */
import { mornings, sheets, type Song } from '../data/songs';
import { weekdayOf } from '../shared/calendar';
import { range, type Rng } from '../shared/rng';
import type { Track } from './radio';
import type { Spot } from './space';

/** Towards the back, where the stairs go up. */
export const PIANO: Spot = { x: 1.6, y: 4.2, z: -6.4 };

/** Seconds from the first look at the morning to her first note. */
const BEGINS = [6, 9] as const;
/** Between two pieces she looks for the next sheet. */
const LOOKS = [20, 50] as const;
/** After the last one she has her tea, and then the one for every morning comes once more. */
const TEA = [150, 240] as const;
/** So long nothing comes twice. */
export const NOT_AGAIN = 10 * 60;
/** Seconds she may take for the end of a phrase when the sign on the door is turned. */
export const MOST = 10;

export interface Recital {
  /** `isFirst`: the morning has just begun. null if she has nothing to play. */
  next(day: number, now: number, isFirst: boolean): { song: Song; wait: number } | null;
  /** She has played it until now, or a part of it. */
  played(song: Song, now: number): void;
  broken(song: Song): void;
  /** Whoever comes from the title page has not heard anything yet. */
  forget(): void;
}

/** Two performances of one piece are the same piece. */
const pieceOf = ({ id, like }: Song) => like ?? id;

export function createRecital(rng: Rng): Recital {
  /** By piece: when it was heard last. */
  const heard = new Map<string, number>();
  const torn = new Set<string>();
  let today = 0;
  let done: string[] = [];

  return {
    next(day, now, isFirst) {
      if (day !== today) [today, done] = [day, []];
      const order = (mornings[day] ?? mornings[weekdayOf(day)] ?? mornings.usual).flatMap((piece) => {
        const performances = sheets.filter((song) => pieceOf(song) === piece && !torn.has(song.id));
        // Another one every day, and another one if it comes twice.
        return performances[(day + done.filter((id) => id === piece).length) % performances.length] ?? [];
      });
      const rest = (song: Song) => Math.max(0, NOT_AGAIN - (now - (heard.get(pieceOf(song)) ?? -Infinity)));
      const [least, most] = isFirst ? BEGINS : LOOKS;
      const wait = range(rng, least, most);
      const fresh = order.find((song) => !done.includes(pieceOf(song)) && rest(song) <= wait);
      if (fresh) return { song: fresh, wait };
      const again = order.find((song) => pieceOf(song) === mornings.usual[0]) ?? order[0];
      return again ? { song: again, wait: Math.max(range(rng, ...TEA), rest(again)) } : null;
    },
    played(song, now) {
      heard.set(pieceOf(song), now);
      done.push(pieceOf(song));
    },
    broken: ({ id }) => void torn.add(id),
    forget() {
      heard.clear();
      done = [];
    },
  };
}

/** When the hands come off the keys if she has to stop: where the piece comes home if that is near, else after this phrase. */
export function lastNote({ phrases = [] }: Pick<Track, 'phrases'>, time: number): number {
  const now = phrases.find(({ t, end }) => t <= time && time < end);
  if (!now) return time;
  const near = phrases.filter(({ end }) => end > time + 0.4 && end <= time + MOST);
  return (near.find(({ home }) => home) ?? near[0] ?? now).end;
}

/** Whoever was interrupted goes back to the beginning of the phrase. */
export function phraseBegin({ phrases = [] }: Pick<Track, 'phrases'>, time: number): number {
  const at = phrases.findLastIndex(({ t }) => t <= time);
  return at > 0 ? (phrases[at]?.t ?? 0) : 0;
}
