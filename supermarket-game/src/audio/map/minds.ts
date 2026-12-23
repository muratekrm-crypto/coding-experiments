/** What people see, say and decide. */
import type { SoundMap } from '../rules';

export const minds: SoundMap = {
  silent: {
    'shopper.entered': 'The bell on the door rings for them: map/doors.ts.',
    'shopper.left': 'The door and their steps say it.',
    'shopper.turnedAway': 'Out on the pavement, behind glass.',
    'basket.taken': 'Heard from the hands: map/people.ts.',
    'basket.returned': 'Heard from the hands: map/people.ts.',
    'shopper.helped': 'The answer is heard as a remark of whoever has asked.',
    'shopper.noticed': 'Now and then a soft hm: ui/remarks/occasions.ts.',
    'shopper.remarked': 'They say it: ui/remarks/occasions.ts.',
    'shopper.asked': 'They say it: a remark comes with it.',
    'shopper.paired': 'E10 gives the discovery a jingle.',
  },
};
