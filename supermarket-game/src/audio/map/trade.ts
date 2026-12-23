/** Orders, money, bills. Most of it is paper: what one hears are the pages of the interface. */
import { rooms } from '../../data/index';
import type { SoundMap } from '../rules';

export const trade: SoundMap = {
  events: {
    'order.arrived'(_, { sim }) {
      // With a loading bay the van drives round to the lane.
      const bay = sim.state.shop.rooms.bay ? rooms.get('bay') : null;
      return { sound: 'knock', at: bay ? { x: 4, y: 1.3, z: bay.z[0] } : { x: 6.5, y: 1.3, z: 0.4 }, caption: 'A knock: the delivery is here', weight: 2, db: 3 };
    },
  },

  silent: {
    'line.offered': 'it is told on the order form',
    'line.opened': 'a moment for the motif, which the music plays',
    'order.written': 'the order form clicks',
    'order.cleared': 'the order form clicks',
    'order.sent': 'the order form is torn off',
    'money.changed': 'money has a sound where it is counted, not where it is booked',
    'goods.sold': 'the till is heard thing by thing',
    'goods.lost': 'throwing away is heard: goods.discarded',
    'bill.paid': 'a line on the day sheet',
    'book.closed': 'a line in the ledger',
  },
};
