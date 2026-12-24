/** Every verb there is, in the order in which they get to say no: the last one here is asked first. */
import { Knock } from './knock.ts';
import type { Verbs } from './verbs.ts';

export function equip(verbs: Verbs): void {
  verbs.add(new Knock(verbs.work));
}
