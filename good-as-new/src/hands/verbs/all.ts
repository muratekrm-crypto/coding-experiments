/** Every verb there is, in the order in which they get to say no: the last one here is asked first. */
import { Knock } from './knock.ts';
import { Levering } from './lever.ts';
import { Parts } from './pull.ts';
import { Slipping } from './slipping.ts';
import { Swapping } from './swapping.ts';
import type { Verbs } from './verbs.ts';

export function equip(verbs: Verbs): Parts {
  const parts = new Parts(verbs);
  verbs.add(new Slipping(verbs));
  verbs.add(new Swapping(verbs));
  verbs.add(new Knock(verbs.work, () => parts.laid));
  verbs.add(parts);
  verbs.add(new Levering(verbs, parts.shapes));
  return parts;
}
