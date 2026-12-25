/** The few things a scene asks of the rules, as the commands everybody else uses as well. */
import type { Order } from '../content/story/types.ts';
import type { Command, GameState, PersonId } from '../sim/index.ts';

/** When the light comes in flat. */
const EVENING = 17 * 60 + 30;

export function commandOf({ what, who }: { what: Order; who: PersonId | null }, { days, clock, jobs, people }: Pick<GameState, 'days' | 'clock' | 'jobs' | 'people'>): Command | null {
  switch (what) {
    case 'open':
      return days.stage === 'shut' ? { type: 'day.begin' } : null;
    case 'greet': {
      const at = days.callers.find((one) => (one.stage === 'door' || one.stage === 'stool') && (who === null || one.who === who));
      return at === undefined ? null : { type: 'day.greet', visit: at.id };
    }
    case 'let go': {
      const job = jobs.find(({ stage }) => stage === 'haggle');
      return job === undefined ? null : { type: 'job.shake', job: job.id, move: 'let go' };
    }
    case 'send off': {
      const job = jobs.find((one) => people[one.who]?.feast === clock.day && (one.stage === 'talk' || one.stage === 'work') && one.homeIn === undefined);
      return job === undefined ? null : { type: 'job.go', job: job.id };
    }
    case 'rest':
      return days.stage === 'open' && clock.minute < EVENING ? { type: 'clock.wait', minutes: Math.ceil(EVENING - clock.minute) } : null;
    case 'convoy':
      return days.stage === 'open' && days.convoy?.past === null && !jobs.some(({ stage }) => stage === 'haggle') ? { type: 'day.convoy' } : null;
    case 'close':
      // Nobody shuts the door in the middle of a handshake.
      return days.stage === 'open' && !jobs.some(({ stage }) => stage === 'haggle') ? { type: 'day.end' } : null;
    case 'pass':
      return days.stage === 'gap' ? { type: 'day.pass' } : null;
    case 'over':
      return null;
  }
}
