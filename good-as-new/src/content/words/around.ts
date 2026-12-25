/**
 * What there is to see in the shop, for whoever is about to pat a car, shut a door or look up at the rain.
 * It is asked of the game each time: a scene that remembers a car goes on patting it when it has gone.
 */
import type { GameState, Visit } from '../../sim/index.ts';
import type { PersonId } from '../../sim/people/types.ts';
import type { Around, Weather } from './types.ts';

/** What an ordinary day under such a sky is like, for whoever has no calendar to look it up in. */
export const DEGREES: Readonly<Record<Weather, number>> = { sun: 22, grey: 13, rain: 11, snow: 0 };

export function aroundOf({ jobs, days, desk, people }: GameState, who: PersonId, day: number, degrees: number): Around {
  const planned = days.number > 0;
  const open = days.stage === 'open' || !planned;
  // With the shutter down only what they have left with you is still in here.
  const stands = ({ car, stage }: Visit): boolean => stage !== 'done' && (open || days.cars[car]?.here === true);
  const cars = jobs.filter(stands);
  const todays = jobs.filter(({ opened, said, gone }) => (said ?? gone ?? opened).day === day);
  return {
    car: cars.length > 0,
    theirs: cars.some((one) => one.who === who),
    degrees,
    waits: open && days.callers.some(({ stage }) => stage === 'door' || stage === 'stool'),
    towed: planned ? days.callers.some(({ how, stage }) => how === 'towed' && stage !== 'gone') : desk.due.some((one) => one.how === 'towed' && one.day <= day),
    tea: todays.some(({ tea }) => tea),
    gone: todays.filter((one) => one.stage === 'done').map((one) => one.who),
    dear: todays.filter(({ claim, paid }) => claim !== null && paid > claim.fair).map((one) => one.who),
    said: [...new Set(todays.flatMap(({ said, unfound }) => (said === null || unfound === true ? [] : [said.say])))],
    untrue: [...new Set(todays.flatMap(({ lied = [] }) => lied))],
    feast: people[who]?.feast === day,
    amends: todays.some(({ back }) => jobs.find(({ id }) => id === back)?.outcome === 'settled'),
  };
}
