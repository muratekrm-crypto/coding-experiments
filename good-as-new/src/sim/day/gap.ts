/**
 * Weeks go by, one day at a time. The cars you know drive about in a little town with whatever you left
 * inside them. Of all that breaks two stories wait for you, one for Monday and one for Tuesday. The
 * others end without you, or on a Sunday when nobody was looking.
 */
import type { CarId } from '../car/types.ts';
import { characterOf, comes } from '../people/opinion.ts';
import { dateOf, nextOf, skyOf } from './calendar.ts';
import { night, likesYou, onSunday } from './evening.ts';
import { dueOf, garageOf, goAcross, mendAcross, whoDrives } from './garage.ts';
import { DAYS } from './tune.ts';
import type { Ended, Happened, Here } from './types.ts';

export function pass(game: Here): void {
  const { state, content: { plan } } = game;
  const { days, clock } = state;
  if (days.stage !== 'gap') throw new Error(`Weeks don't go by now: ${days.stage}`);
  night(game);
  const next = nextOf(game)!;
  const left = next.on - clock.day;
  const happened = today(game);
  const ended = goElsewhere(game, left);
  if (left <= 0) days.stage = 'shut';
  game.emit({ type: 'gap.day', date: dateOf(plan, clock.day), weather: skyOf(plan, clock.day), left, happened, ended });
}

/** Everything the roads have brought since yesterday. */
function today(game: Here): Happened[] {
  const { state: { desk, clock }, content } = game;
  return Object.entries(desk.roads).filter(([car]) => game.state.cars[car] !== undefined).flatMap(([car, troubles]) =>
    troubles.filter(({ day, what }) => day === clock.day && what.type !== 'fluid.topped' && what.type !== 'engine.started').map(({ what, then, km }) => {
      const who = whoDrives(game, car);
      const { way, driver } = characterOf(game.state, content, who);
      const pace = content.drivers[driver ?? '']?.trips[0]?.legs[0]?.speed ?? 30;
      const minute = (km / pace) * 60;
      const place = way.reduce<string | null>((at, [reached, name]) => (minute >= reached ? name : at), null);
      return { car, who, what, then, km, place, yours: dueOf(game, car) !== undefined };
    }));
}

const HEAVY = { towed: 0.7, pushed: 0.4, wheels: 0 };

/** How much there is to tell. An old story is less of one, and a car can't stand there for ever. But nobody forgets what they paid for a lie. */
function weight(game: Here, car: CarId): number {
  const { state: { clock, jobs } } = game;
  const due = dueOf(game, car);
  const { ill } = garageOf(game, car);
  const since = due?.day ?? ill!.day;
  const old = jobs.find(({ id }) => id === due?.job);
  const lost = old?.outcome === 'found out' ? old.paid : 0;
  return (due === undefined ? 0.4 : 1 - due.mood + HEAVY[due.how]) + DAYS.grudge * lost - DAYS.cools * Math.max(0, clock.day - since);
}

function goElsewhere(game: Here, left: number): Ended[] {
  const { state, content } = game;
  const { cars, clock } = state;
  const all = Object.keys(cars).filter((car) => {
    const due = dueOf(game, car);
    return due === undefined ? garageOf(game, car).ill !== null : due.day <= clock.day;
  });
  const stuck = new Set(all.filter((car) => garageOf(game, car).stands && left > DAYS.stands));
  const could = all.filter((car) => !stuck.has(car) && (dueOf(game, car) !== undefined || comes(state, content, whoDrives(game, car))));
  const wait = new Set(could.sort((a, b) => weight(game, b) - weight(game, a)).slice(0, DAYS.waits));
  return all.filter((car) => !wait.has(car)).flatMap((car): Ended[] => {
    const who = whoDrives(game, car);
    if (likesYou(game, who) && state.money >= DAYS.sunday) return [{ car, who, by: 'you', cost: onSunday(game, car) }];
    const due = dueOf(game, car);
    const { ill, over } = garageOf(game, car);
    // The car has been mended over there, and it was only about you any more. Others had a better story.
    if (!stuck.has(car) && ill === null && due !== undefined && due.how === 'wheels' && over !== null && over >= due.day - 1) {
      game.send({ type: 'job.away', car });
      return [];
    }
    goAcross(game, car, 'full');
    // It is only the car that can't wait, or it is the story, and then they let it go.
    if (!stuck.has(car)) game.send({ type: 'job.away', car });
    // What he tells them about you there is a story as well, and may be one of the two.
    mendAcross(game, car);
    return [{ car, who, by: content.plan.rival, cost: 0 }];
  });
}
