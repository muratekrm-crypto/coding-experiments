/** What there is to say about the people of `content/town.ts` who come once. The rest is mixed from everybody else. */
import type { Strangers } from '../../sim/people/types.ts';

export const strangers: Strangers = {
  needs: {
    'the bride': 'wedding', 'the imam': 'wedding', Celal: 'sale', Leman: 'sale', Pakize: 'trip', Aysel: 'trip', Turgut: 'trip', Dursun: 'trip',
    'the cellist': 'trip', 'the referee': 'trip', 'Hatice Teyze': 'daily', Meliha: 'daily', 'Hüsnü': 'trip',
  },
  any: ['daily', 'daily', 'daily', 'trip', 'wedding', 'sale'],
  thanks: [['passes', 'hoots'], ['hoots', 'crosses'], ['crosses', 'passes'], ['leaves', 'passes']],
  leaves: ['a bag of plums', 'a jar of honey', 'a loaf, still warm'],
};
