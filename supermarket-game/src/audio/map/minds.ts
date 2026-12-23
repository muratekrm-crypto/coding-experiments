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
    'shopper.noticed': 'B12 gives it a sound: a soft hm.',
    'shopper.remarked': 'B11 gives them voices.',
    'shopper.asked': 'B11 gives them voices.',
    'shopper.paired': 'E10 gives the discovery a jingle.',
  },
};
