/** Two short days and a morning around the sample cases, and one line in the register of finds. */
import type { Day, FindLine } from '../types.ts';

export const td1: Day = {
  id: 'td1', n: 1, date: '1926-10-04', weather: 'drizzle',
  open: [{ act: 'lamp-on' }, { say: 'td1.letter', who: 'askew', by: 'letter' }, { put: 'find.beater', from: 'post' }],
  run: [
    { case: 't01' },
    { scene: 'tube', when: q => q.register('find.beater', 'owner') !== undefined, do: [{ say: 'td1.tube', who: 'registry', by: 'tube' }] },
    { case: 't02' },
  ],
  close: [{ clock: '18:00' }, { say: 'td1.night', who: 'askew', by: 'phone' }],
};

export const td2: Day = {
  id: 'td2', n: 2, date: '1926-10-05', weather: 'dry',
  open: [{ act: 'lamp-on' }],
  run: [
    {
      scene: 'needle', do: [{ arrive: 'mother', at: 'window' }, { say: 'td2.mother.hello' }, { set: 'mother.asked' }],
      end: [{ say: 'td2.mother.bye' }],
    },
  ],
  rules: [{ on: 'show:mother:find.beater', instead: true, do: [{ say: 'td2.mother.needle' }] }],
  close: [{ clock: '18:00' }],
};

export const td3: Day = { id: 'td3', n: 3, date: '1926-10-06', weather: 'dry', open: [{ act: 'lamp-on' }], run: [], close: [{ say: 'td3.night', who: 'askew', by: 'phone' }] };

export const beater: FindLine = {
  thing: 'find.beater', day: 1,
  facts: {
    'beater.steel': 'find.beater#rod',
    'beater.bent': { src: 'find.beater#rod', low: true },
    'beater.cork': 'find.beater#cork',
    'beater.wool': 'find.beater#wool',
    'beater.swept': 'find.beater#tag',
    'tripp.fingers': 'tripp#hands',
    'mother.knitting': 'mother#lap',
    'mother.saturday': 'line:t01.mother.ask.when',
  },
  fields: {
    owner: { must: true, values: [{ value: 'tripp', pairs: [['beater.cork', 'tripp.fingers'], ['beater.steel', ['mother.triangle', 'poster.triangle']]] }], traps: [{ value: 'mother', fact: 'beater.wool', say: 'find.beater.trap.wool' }] },
    lostby: { values: [{ value: 'mother', pairs: [['beater.wool', 'mother.knitting']], pending: q => !!q.flag('mother.asked'), wait: 'find.beater.say.wait' }] },
    loston: { values: [{ value: '10-02', pairs: [['beater.swept', 'mother.saturday']] }], traps: [{ value: '10-03', fact: 'beater.swept', say: 'find.beater.trap.swept' }] },
    damagedby: { values: [{ value: 'mother', pairs: [['beater.bent', 'mother.knitting']] }] },
  },
  hints: [{ id: 'owner' }, { id: 'lostby' }, { id: 'loston' }, { id: 'damagedby' }],
};
