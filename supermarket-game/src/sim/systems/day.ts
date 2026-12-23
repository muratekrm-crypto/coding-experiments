/**
 * The end of a day. The clock says when it is; every system hears `phase.changed` and `day.began` for itself. Only
 * what has to happen in one order is done here: bills, then the ledger, then the count, then the day sheet.
 */
import { dailyPower, weeklyRent } from '../state/money';
import { weekdayOf } from '../../shared/calendar';
import type { SimContext, SimSystem } from '../types';
import { closeBook, spend } from './money';
import { closeStats } from './stats';

declare module '../types' {
  interface EventMap {
    /** A bill was paid. If there was too little money, `cash` is below 0 now. */
    'bill.paid': { bill: 'rent' | 'power'; cents: number; cash: number };
    /** The day sheet can be printed: daySheet() in state/daysheet.ts. */
    'day.closed': { day: number };
  }
}

function pay(c: SimContext, bill: 'rent' | 'power', cents: number): void {
  if (cents === 0) return;
  spend(c, cents, { category: bill }, { anyway: true });
  c.emit('bill.paid', { bill, cents, cash: c.state.money.cash });
}

export const day: SimSystem = {
  id: 'day',
  part: 'statistics',

  on: {
    'phase.changed'(c, { to }) {
      const { day: today } = c.state.clock;
      // It is closed only once, even if a test turns the clock back.
      if (to !== 'evening' || c.state.money.book.day !== today) return;
      pay(c, 'power', dailyPower(c.state));
      if (weekdayOf(today) === 'sun') pay(c, 'rent', weeklyRent(c.state));
      closeBook(c);
      closeStats(c);
      c.emit('day.closed', { day: today });
    },
  },
};
