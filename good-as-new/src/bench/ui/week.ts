/** Hayri Bey's notebook with a real week in it: a car with something wrong, driven his way through the weather of the calendar. */
import { demirkuyu } from '../../content/people/index.ts';
import { page } from '../../content/words/index.ts';
import { createGame, notes } from '../../sim/index.ts';
import type { CauseId } from '../../sim/index.ts';

/** Weeks in which no two mornings had to be alike. */
export const WEEKS = {
  a: { cause: 'lead_cracked', day: 32 },
  b: { cause: 'belt_slack', day: 41 },
  c: { cause: 'hose_split', day: 11 },
} as const satisfies Record<string, { cause: CauseId; day: number }>;

export function week({ cause, day }: { cause: CauseId; day: number }): string[] {
  const game = createGame(demirkuyu, 1);
  while (game.state.clock.day < day) game.dispatch({ type: 'clock.sleep' });
  game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'hayri', odo: 60_000 } });
  game.dispatch({ type: 'car.break', car: 'car', cause });
  game.dispatch({ type: 'job.open', car: 'car', since: 7 });
  return page(notes(game.state, game.state.jobs.at(-1)!.id), 'hayri');
}

/** Nothing twice, and every line as long as they get. */
export const LONGEST_WEEK: readonly string[] = [
  'Thu 20.10. 12°, grey. CIYK… CIYK CIYK-CIYK. Began at the last street lamp, 14 min out. Gone 22 min later. Put in 2.1 l of water.',
  'Fri 21.10. -12°, grey. …zangır-zangır-zangır-zangır-zangır. At one particular speed.',
  'Sat 22.10. 11°, rain. …pat-pat … pat-pat … pat. Began at the upper village, 38 min out. Gone 41 min later. Put in 0.3 l of water.',
  'Sat 22.10. The telephone rang. Wrong number. A nice voice.',
  'Sun 23.10. 10°, snow. …hırr-hırr hırr-hırr… hırr. Began at the inspection yard, 12 min out. Put in 3.4 l of water.',
  'Mon 24.10. -3°, rain. CIYK… CIYK CIYK-CIYK. From my door. Gone at the last street lamp, 14 min out. Put in 1.1 l of water.',
  'Tue 25.10. 10°, fog. Tıssssss. Began at the bus station, 15 min out. Gone 40 min later. Put in 3.5 l of water.',
  'Wed 26.10. 9°, rain. TIK-TIK-TIK-TIK-TIK. From my door. Gone at the foot of the hill, 13 min out. Put in 0.2 l of water.',
];
