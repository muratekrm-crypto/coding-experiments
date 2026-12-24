/** What somebody is ready to pay. */
import { willing } from '../../data/minds';
import type { GroupId } from '../../data/types';
import * as exact from '../../shared/exact';
import type { Shopper } from '../state/shoppers';
import { luckOf } from './luck';

/**
 * The highest price somebody accepts, compared with the fair one: 1.2 is a fifth more. Seen over many people it makes a
 * smooth curve, but each of them has made up their mind and does not change it from one shelf to the next. `why` they
 * want it: it is on the list, it goes with something they have or want, or it just looks nice. Everybody gives what is
 * fair for what they came for.
 */
export function limitOf(shopper: Shopper, group: GroupId, why: 'list' | 'company' | 'whim'): number {
  const { middle, width } = why === 'list' ? willing.list : willing.whim;
  const u = Math.min(0.998, Math.max(0.002, luckOf(shopper, `price ${group}`)));
  const limit = middle + (why === 'company' ? willing.company : 0) - willing.thrift * shopper.thrift + width * exact.log((1 - u) / u);
  return why === 'list' ? Math.max(1, limit) : limit;
}
