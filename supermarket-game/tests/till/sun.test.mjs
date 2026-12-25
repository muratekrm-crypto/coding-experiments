/** The card with the suns can be true: no more of them than days, and a new one says what it is for. */
import { describe, expect, it } from 'vitest';
import { FIELDS, sunFor, sunsBefore } from '../../src/game/till/sun.ts';

const PEOPLE = Array.from({ length: 200 }, (_, i) => i + 1);
const visit = (more = {}) => ({ patience: 60, payer: { patience: 60 }, signs: 0, record: { mistakes: [] }, ...more });
const paid = (more = {}) => ({ customer: 7, neat: null, streak: 2, service: 0.9, ...more });
const shopper = (ends, waiting = 1) => ({ needs: ends.map((end) => ({ end })), record: { waiting } });

describe('the card with the suns', () => {
  it('is empty on the first day, and gets one sun a day at the most', () => {
    for (const day of [1, 2, 3, 4, 5, 12]) {
      const before = PEOPLE.map((customer) => sunsBefore(customer, day));
      expect(Math.min(...before)).toBe(0);
      expect(Math.max(...before)).toBe(Math.min(day, FIELDS) - 1);
    }
  });

  it('says what somebody liked, and only what is true', () => {
    const why = (event, one, who) => new Set(PEOPLE.map((customer) => sunFor({ ...paid(event), customer }, one, who).why));
    expect(why({}, visit())).toEqual(new Set(['No waiting']));
    expect(why({ neat: true, streak: 6 }, visit(), shopper(['got', 'got']))).toEqual(new Set(['Neat change', 'Found it all', 'Quick hands', 'No waiting']));
    expect(why({ neat: false }, visit({ signs: 1, patience: 40 }), shopper(['got', 'gone']))).toEqual(new Set(['Well served']));
    // They have stood in line before they came to the counter.
    expect(why({}, visit(), shopper(['got'], 0.4))).toEqual(new Set(['Well served']));
  });

  it('says what was missing if there is none', () => {
    const none = (one) => sunFor(paid({ service: 0.4 }), visit(one));
    expect(none({ patience: 10 })).toEqual({ isEarned: false, why: 'Long wait' });
    expect(none({ patience: 45, record: { mistakes: ['price_high', 'short', 'short'] } })).toEqual({ isEarned: false, why: 'Wrong change' });
    // Nobody has told them about that one.
    expect(none({ patience: 58, record: { mistakes: ['over_kept'] } }).why).toBe('Long wait');
  });
});
