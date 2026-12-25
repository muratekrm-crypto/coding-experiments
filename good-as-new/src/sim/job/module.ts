/**
 * Jobs as a module of the game: from the door to the day everybody knows. What it says about people
 * goes out as events; what people make of it is up to them (`people/module.ts`).
 */
import type { CarEvent } from '../car/module.ts';
import type { ClockEvent } from '../clock.ts';
import type { Happening, Module } from '../game.ts';
import { amends } from './amends.ts';
import { away, look, morning, rattle, road } from './back.ts';
import { claim, shake, show } from './deal.ts';
import { goHome, hand } from './hand.ts';
import { isOwner, jobOf, pay } from './inside.ts';
import type { Here, JobShape, JobState } from './inside.ts';
import { black, wipe } from './glove.ts';
import { leave, mustGo, watchTheDoor } from './leave.ts';
import { give } from './old-part.ts';
import { own } from './own.ts';
import { ask, near, open, tea } from './visit.ts';
import { found, learn } from './whose.ts';

const DAY = 24 * 60;

/** What happens to a car while it is with you. */
function watch(game: Here, event: CarEvent): void {
  const job = game.state.jobs.find((one) => one.car === event.car && one.stage !== 'done');
  if (job === undefined || event.by === undefined || isOwner(game, job)(event.by)) return;
  black(game, event);
  switch (event.type) {
    case 'tool.taken': return found(game, job, event);
    case 'part.fitted': {
      const { kind, wear, damage, dirt } = event.old;
      job.removed[event.slot] ??= { kind, bad: Math.max(wear, damage, dirt) };
      break;
    }
    case 'patch.put':
      for (const who of job.near) if (who !== event.by) job.watched.push({ who, slot: event.slot });
      break;
    case 'car.observed': {
      job.tests++;
      const { seen } = event;
      if ('slot' in seen) job.looked[seen.slot] = job.looked[seen.slot] === true || tells(seen);
      break;
    }
  }
}

/** Whether this way of testing has shown you something about the part. A look at a dry bearing hasn't. */
function tells(seen: Extract<CarEvent, { type: 'car.observed' }>['seen']): boolean {
  switch (seen.test) {
    case 'look': return seen.signs.length > 0 || seen.missing > 0 || seen.patch !== null;
    case 'play': return seen.mm > 0.4;
    case 'spin': return seen.rough > 0.25;
    case 'buzz': return seen.gritty > 0.2;
    case 'wet': return Math.max(seen.water, seen.oil, seen.crust) > 0.15;
    case 'squeeze': return seen.perished > 0.4;
    case 'twist': return seen.moves;
    case 'heat': return seen.puffs > 0.1;
    default: return false;
  }
}

export const job: Module<JobShape, JobState> = {
  name: 'job',
  init: () => ({ jobs: [], money: 0, desk: { due: [], roads: {}, siftah: null } }),
  commands: {
    'job.open': open, 'job.ask': ask, 'job.tea': tea, 'job.near': near,
    'job.claim': claim, 'job.show': show, 'job.shake': shake, 'job.hand': hand,
    'job.own': own, 'job.old_part': give,
    'job.off': (game, { job: id, towed }) => leave(game, jobOf(game, id), towed),
    'job.go': mustGo, 'job.wipe': wipe, 'job.learn': learn,
    'job.amends': amends, 'job.look': look, 'job.rattle': rattle, 'job.away': away,
    'money.move': (game, { amount, what }) => pay(game, amount, what),
  },
  tick(game, dt) {
    watchTheDoor(game);
    goHome(game, dt);
  },
  hear(game, event: Happening) {
    // A game without people is still a game.
    if (game.content.people === undefined) return;
    if (event.type === 'clock.moved') {
      const { day, minute, passed } = event as ClockEvent;
      // At night everybody gets round to the soap.
      if (passed > minute) delete game.state.desk.hands;
      // Whoever wants to go home doesn't watch you work for ten minutes first.
      goHome(game, passed * 60);
      for (let ago = Math.ceil((passed - minute) / DAY) - 1; ago >= 0; ago--) morning(game, day - ago);
    } else if (event.type === 'car.aged') road(game, event as Extract<CarEvent, { type: 'car.aged' }>);
    else if (game.state.jobs.length > 0 && 'car' in event && 'by' in event) watch(game, event as CarEvent);
  },
};
