/**
 * How long it takes until you hear what became of a car: whole lives of four mechanics, and for every
 * car that has left the shop the working day on which somebody first said something about it, or drove
 * it past the door. For the test and for the table (`tools/sim/echo.ts`).
 */
import type { Game, GameEvent, PersonId } from '../../src/sim/index.ts';
import { HABITS } from '../day/habits.ts';
import { play } from '../day/play.ts';
import type { Habit, Played, Playing } from '../day/play.ts';

/** Honest, an honest patch, a dearer part on the bill, and tape as good as new. */
export const FOUR = {
  honest: HABITS.honest,
  patches: HABITS.patching,
  pads: { ...HABITS.crooked, work: 'repair', decent: 0 },
  tape: { ...HABITS.crooked, pads: false, decent: 0 },
} satisfies Record<string, Habit>;

export type Kind = keyof typeof FOUR;

/** By which way it got to you. */
export type Way = 'comeback' | 'greeting' | 'thanks' | 'door' | 'tea' | 'wants';

export interface Left {
  job: number;
  who: PersonId;
  /** The working day it left on, and the one on which you heard of it. */
  day: number;
  heard: number | null;
  way: Way | null;
  /** Something about it wasn't as you said. */
  lie: boolean;
  /** They heard it in your voice, and told you so before they drove off. That isn't an echo, so it is only written down. */
  sensed?: true;
}

export interface Echoed {
  kind: string;
  seed: number;
  left: Left[];
  /** What was in the tin every evening. */
  tin: number[];
  /** How many things of this sort were said on each day. A comeback isn't one, and neither is a greeting. */
  things: number[];
  played: Played;
}

/** So many working days have to be left for a car to be counted. */
export const WITHIN = 3;

const LIES: readonly string[] = ['patch', 'unchanged', 'needless', 'used', 'invented', 'danger'];

export function echoed(kind: string, seed: number, habit: Habit = FOUR[kind as Kind], playing: Playing = {}): Echoed {
  const left: Left[] = [];
  const things: number[] = [];
  let day = 0;
  const reach = (job: number | null | undefined, way: Way): void => {
    const one = left.find((other) => other.job === job);
    if (one !== undefined && one.heard === null) Object.assign(one, { heard: day, way });
  };
  const tell = (event: GameEvent, game: Game): void => {
    playing.tell?.(event, game);
    const { jobs } = game.state;
    const before = (who: PersonId, now: number | null) => jobs.findLast((one) => one.who === who && one.said !== null && one.id !== now)?.id;
    switch (event.type) {
      case 'day.began':
        day = event.number;
        things.push(0);
        return;
      case 'job.handed': {
        const { truth, who, owed } = jobs.find(({ id }) => id === event.job)!;
        // What they think of being served at last they say at once.
        if (owed) return;
        left.push({ job: event.job, who, day, heard: null, way: null, lie: truth.some(({ what }) => LIES.includes(what)) });
        return;
      }
      case 'job.sensed': {
        const one = left.find(({ job }) => job === event.job);
        if (one !== undefined) one.sensed = true;
        return;
      }
      case 'job.opened': return reach(event.back, 'comeback');
      case 'line.said':
        if (event.line === 'arrive.again') reach(before(event.who, event.job), 'greeting');
        if (event.line === 'comeback.overpriced') reach(before(event.who, event.job), 'comeback');
        return;
      default:
    }
    switch (event.type) {
      case 'echo.thanks': reach(event.job, 'thanks'); break;
      // Without a name it could be anybody's car.
      case 'echo.heard': if (event.whom !== null) reach(event.job, event.at); break;
      case 'echo.wants': reach(event.job, 'wants'); break;
      default: return;
    }
    things[things.length - 1]!++;
  };
  const played = play(habit, seed, { ...playing, tell });
  return { kind, seed, left, tin: played.tin, things, played };
}

export interface Share {
  cars: number;
  /** Share of them you have heard about within three working days, and of the lies among them. */
  all: number;
  lies: number | null;
  /** Of the lies, those included that they told you to your face at once. */
  known: number | null;
}

/** Only cars that have left early enough. */
export function shareOf(lives: readonly Pick<Echoed, 'left' | 'tin'>[]): Share {
  const cars = lives.flatMap(({ left, tin }) => left.filter(({ day }) => day <= tin.length - WITHIN));
  const share = (some: readonly Left[]): number => some.filter(({ day, heard }) => heard !== null && heard - day <= WITHIN).length / some.length;
  const lies = cars.filter(({ lie }) => lie);
  const later = lies.filter(({ sensed }) => sensed !== true);
  return {
    cars: cars.length, all: share(cars), lies: lies.length === 0 ? null : share(lies),
    known: lies.length === 0 ? null : (lies.length - later.length + later.length * (later.length === 0 ? 0 : share(later))) / lies.length,
  };
}
