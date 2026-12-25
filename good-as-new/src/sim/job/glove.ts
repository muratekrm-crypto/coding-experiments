/** What is on your hands is soon on whatever they touch. Some people put on something white in the morning. */
import type { CarEvent } from '../car/module.ts';
import { jobOf, who } from './inside.ts';
import type { Here } from './inside.ts';

/** Whatever has oil, soot or rust on it. */
const DIRTY = /^(part|bolt|patch|fluid)\./;

export function black({ state: { desk } }: Here, { type }: CarEvent): void {
  if (DIRTY.test(type)) desk.hands = 'black';
}

export function wipe({ state: { desk } }: Here): void {
  desk.hands = 'wiped';
}

/** Two hands, and one of them has a glove on. It only happens to a glove once. */
export function touches(game: Here, id: number): void {
  const job = jobOf(game, id);
  if (job.glove || who(game, job.who).gloves !== true) return;
  job.glove = true;
  const { hands } = game.state.desk;
  game.emit({ type: 'job.glove', job: id, who: job.who, black: hands === 'black', wiped: hands === 'wiped' });
}
