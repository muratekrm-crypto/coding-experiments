/** Case 3. Two ladies describe one ring, and Saturday’s paper hangs on the spike. */
import type { Beat, Case } from '../../story/types.ts';

/** She takes off one glove, if she is still here. */
const violetStays: Beat = {
  if: q => q.here('violet') !== 'away',
  then: [{ mood: 'glove', who: 'violet' }, { say: 'c03.violet.glove' }, { say: 'c03.violet.post' }, { say: 'c03.nora.hat' }, { leave: 'nora' }, { leave: 'violet' }],
  else: [{ leave: 'nora' }],
};

export const c03: Case = {
  id: 'c03', day: 1, article: 'c03.ring', owner: 'nora',
  things: [{ id: 'c03.ring', parts: { spin: {} } }],

  facts: {
    'ring.n': 'c03.ring#n',
    'ring.j': 'c03.ring#j',
    'ring.low': [{ src: 'c03.ring#four', low: true }, { src: 'c03.ring#day', low: true }], // before the next one: what they say to it comes first
    'ring.fourteen': ['c03.ring#day', 'c03.ring#four'],
    'ring.rest': 'c03.ring#rest',
    'ring.ribbon': ['c03.ring#ribbon', 'c03.ring#nick'],
    'ring.flat': 'c03.ring#flat',
    'notice.i': ['courier.1030#ring', 'courier.1030#initials'],
    'notice.date': ['courier.1030#ring', 'courier.1030#date'],
    'notice.any': ['courier.1030#ring', 'courier.1030#initials', 'courier.1030#date'],
    'courier.boat': 'courier.1030#due',
    'courier.soup': 'courier.1030#cuthbert',
    'violet.i': ['slip:c03.violet#marks', 'line:c03.violet.ask.marks', 'line:c03.violet.show.ring.j'],
    'violet.glove': 'violet#left-hand',
    'violet.hat': 'violet#hat',
    'nora.fifteen': ['slip:c03.nora#marks', { src: 'line:c03.nora.ask.marks.1', spoiledBy: ['ring.low'] }],
    'nora.j': ['slip:c03.nora#marks', { src: 'line:c03.nora.ask.marks.0', spoiledBy: ['ring.j'] }],
    'nora.ribbon': ['nora#ribbon', { src: 'line:c03.nora.ask.where.0', spoiledBy: ['ring.ribbon'] }, ...['case', 'spectacles'].map(x => ({ src: `line:c03.nora.show.${x}.thread`, spoiledBy: ['ring.ribbon'] }))],
    'nora.dent': 'nora#left-hand',
    'nora.knuckle': 'try:c03.ring@nora',
  },

  claimants: [
    {
      who: 'violet',
      refused: [['violet.i', ['ring.j', 'notice.i']]],
      moods: { 'show.ring.j': 'corrects', 'show.ring.fourteen': 'corrects', 'show.courier.1030': 'cornered', 'show.courier.boat': 'cornered', 'try.c03.ring': 'cornered', good: 'cornered', wrong: 'c03.ring' },
      scenes: { // and she stays
        good: [
          { if: q => q.used('c03', 'violet').includes('notice.i'), then: [{ say: 'c03.violet.good.notice.i' }], else: [{ if: q => q.used('c03', 'violet').includes('ring.j'), then: [{ say: 'c03.violet.good.ring.j' }], else: [{ say: 'c03.violet.good' }] }] },
          { say: 'c03.violet.stays' },
        ],
      },
    },
    {
      who: 'nora',
      released: [
        ['ring.low', 'nora.fifteen'],
        ['ring.ribbon', 'nora.ribbon'],
        [['ring.j', 'notice.i'], 'nora.j'],
      ],
      moods: { hello: 'laugh', 'ask.when': 'remember', 'show.ring.j': 'remember', 'try.c03.ring': 'ring' },
      scenes: { after: [{ mood: 'ribbon', who: 'nora' }, { say: 'c03.nora.cut' }, violetStays] },
    },
  ],

  traps: [
    { who: 'nora', verdict: 'refused', pair: ['nora.fifteen', 'ring.fourteen'], say: 'c03.trap.four' },
    { who: 'nora', verdict: 'refused', fact: 'nora.knuckle', say: 'c03.trap.knuckle' },
    { who: 'nora', verdict: 'released', fact: 'ring.flat', say: 'c03.trap.flat' },
    { who: 'violet', verdict: 'released', fact: ['ring.fourteen', 'ring.rest', 'notice.date'], say: 'c03.trap.date' },
    { who: 'violet', verdict: 'released', fact: 'ring.n', say: 'c03.trap.n' },
  ],

  rules: [
    { on: 'start', do: [{ clock: '11:15' }] },
    { on: 'settled', if: q => q.here('nora') !== 'away' && !q.said('c03.nora.hello'), do: [{ say: 'c03.nora.settled' }] },
  ],
  gifts: [{ thing: 'shelf.ring', to: 'violet', when: q => q.said('c03.violet.glove'), do: [{ mood: 'shelf.ring', who: 'violet' }, { say: 'people.violet.give.shelf.ring' }] }],

  hints: [{ id: 'who' }, { id: 'ring', when: q => q.said('c03.nora.hello') }],

  news: [
    { id: 'basin', by: 'visit', who: 'violet', after: 4, when: q => q.with('c03.ring') === 'violet', do: [{ arrive: 'violet' }, { put: 'c03.ring', from: 'violet' }, { say: 'c03.news.basin', who: 'violet' }], end: [{ say: 'c03.news.desk', who: 'violet' }] },
    { id: 'note', by: 'letter', after: 5, when: q => q.outcome('c03') === 'wrong' && q.has('c03.ring'), do: [{ say: 'c03.news.note', who: 'askew', by: 'letter' }, { take: 'c03.ring', by: 'nora' }] },
  ],
};
