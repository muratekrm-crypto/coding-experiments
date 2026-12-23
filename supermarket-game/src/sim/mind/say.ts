/** What moves somebody is remembered once and said out loud at most once: a shop full of people is not a chatter. */
import { remarks as rules } from '../../data/minds';
import type { RemarkKey } from '../../data/text/remarks.keys';
import type { GroupId, ProductId } from '../../data/types';
import type { Miss } from '../state/looks';
import type { Shopper } from '../state/shoppers';
import type { SimContext } from '../types';

export interface About {
  product?: ProductId | null;
  group?: GroupId | null;
  slot?: string | null;
  /** More precisely: why something was not found. */
  reason?: Miss | null;
}

const PLEASED: ReadonlySet<RemarkKey> = new Set(['cheap', 'surprise', 'found', 'thanks']);
const ticks = (seconds: number) => Math.round(seconds * 10);

/** Something happened that will count for the score. It is said if it is this person's turn to speak. */
export function mark(c: SimContext, shopper: Shopper, key: RemarkKey, about: About = {}): void {
  const { record } = shopper;
  if (record.causes.includes(key)) return;
  record.causes.push(key);
  say(c, shopper, key, about);
}

/** Says something, unless there has been enough talk: by this person, in the shop, or about the same thing. */
export function say(c: SimContext, shopper: Shopper, key: RemarkKey, { product = null, group = null, slot = null, reason = null }: About = {}): boolean {
  const { state } = c;
  const { tick, looks } = state;
  const { record } = shopper;
  const body = state.bodies[shopper.id];
  // The last word is kept for something that hurts.
  if (!body || record.remarks >= rules.most - (PLEASED.has(key) ? 1 : 0)) return false;
  if (record.remarks > 0 && tick - record.said < ticks(rules.pause)) return false;
  if (tick - looks.said < ticks(rules.pauseInShop)) return false;
  const topic = `${key} ${product ?? group ?? ''}`;
  for (const [known, since] of Object.entries(looks.lately)) if (tick - since > ticks(rules.pauseSame)) delete looks.lately[known];
  if (topic in looks.lately) return false;
  looks.lately[topic] = tick;
  looks.said = tick;
  record.said = tick;
  record.remarks++;
  c.emit('shopper.remarked', { id: shopper.id, key, product, group, slot, reason, point: { x: body.x, y: body.eye, z: body.z } });
  return true;
}
