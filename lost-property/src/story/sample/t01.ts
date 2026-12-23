/** The Tail Coat. A liar with a decent reason, an owner who does not push, and a mother on the bench. */
import type { Case } from '../types.ts';

export const t01: Case = {
  id: 't01', day: 1, article: 't01.coat', owner: 'nunn', sent: 3,
  things: [
    { id: 't01.coat', parts: { pocket: { holds: ['t01.bill'] }, cuffs: { flag: 'turned' } } },
    't01.bill',
  ],

  facts: {
    'coat.left-worn': { src: 't01.coat#left', low: true },
    'coat.right-plain': { src: 't01.coat#right', low: true },
    'bill.hand': 't01.bill#orders',
    'bill.tables': 't01.bill#orders',
    'tripp.right-arm': 'line:t01.tripp.ask.marks',
    'tripp.conductor': ['slip:t01.tripp#name', 'line:t01.tripp.ask.name'],
    'tripp.hand': 'slip:t01.tripp#*',
    'tripp.no-hands': 'try:t01.coat@tripp',
    'tripp.turned-up': 'try:t01.coat@tripp+turned',
    'poster.triangle': 'room#poster',
    'mother.triangle': 'line:t01.mother.show.tripp.conductor',
    'mother.pigeons': 'line:t01.mother.show.widow.late',
    'widow.late': 'slip:t01.widow#article',
    'widow.hand': 'slip:t01.widow#*',
    'nunn.left-arm': { src: 'line:t01.nunn.ask.marks', spoiledBy: ['coat.left-worn'] },
    'nunn.tables': 'line:t01.nunn.ask.name.1',
    'nunn.hand': 'slip:t01.nunn#*',
    'nunn.arm-up': 'try:t01.coat@nunn',
  },

  claimants: [
    {
      who: 'tripp',
      refused: [
        ['tripp.right-arm', ['coat.left-worn', 'coat.right-plain']],
        ['tripp.conductor', ['mother.triangle', 'poster.triangle', 'tripp.no-hands']],
      ],
      moods: { 'ask.name': 'proud', 'good': 'caught' }, acts: { 'ask.when': 'beat-time' },
      scenes: { good: [{ if: q => q.used('t01', 'tripp').includes('mother.triangle'), then: [{ say: 't01.tripp.told' }], else: [{ say: 't01.tripp.good' }] }] }, // and he stays where he is
    },
    { who: 'mother', claims: false },
    {
      who: 'nunn',
      released: [
        ['nunn.left-arm', 'coat.left-worn'],
        ['nunn.arm-up', 'coat.left-worn'],
        ['bill.hand', 'nunn.hand'],
        { pair: ['bill.tables', 'nunn.tables'], as: 'tables' },
      ],
      waits: q => q.here('tripp') !== 'away',
      late: 'visit',
    },
    {
      id: 'widow', who: 'tripp', letter: 'T', // the same man, another name
      when: q => q.verdict('t01', 'tripp') === 'refused',
      refused: [['widow.late', 'mother.pigeons'], ['tripp.hand', 'widow.hand']],
      scenes: { good: [{ say: 't01.widow.good' }, { mood: 'calm' }] },
    },
  ],

  traps: [
    { who: 'tripp', verdict: 'released', fact: 'tripp.turned-up', say: 't01.trap.turned' },
    { who: 'nunn', verdict: 'refused', fact: 'nunn.left-arm', say: 't01.trap.arm' },
  ],

  rules: [
    { // Nunn will not watch it on somebody else. He comes back when he is needed, or when he is rung up.
      on: 'try:tripp:t01.coat', once: true, if: q => q.here('nunn') === 'bench' && q.outcome('t01') === 'open',
      do: [{ say: 't01.nunn.walks' }, { leave: 'nunn', how: 'quietly' }],
    },
  ],
  phones: [{ number: '31', who: 'nunn', when: q => q.here('nunn') === 'away' && q.outcome('t01') === 'open', do: [{ say: 't01.grand', who: 'nunn', by: 'phone' }, { arrive: 'nunn', at: 'bench' }] }],
  gifts: [{ thing: 'shelf.jacket', to: 'tripp', when: q => q.outcome('t01', 'widow') !== 'open' }],

  hints: [
    { id: 'arm' },
    { id: 'owner', when: q => q.verdict('t01', 'tripp') === 'refused' },
  ],
  news: [
    { id: 'seen', by: 'paper', when: q => q.given('shelf.jacket') === 'tripp' },
    { id: 'sleeves', by: 'paper', when: q => q.with('t01.coat') === 'tripp' },
    { id: 'cardigan', by: 'visit', who: 'nunn', when: q => q.outcome('t01') === 'wrong', do: [{ arrive: 'nunn' }, { say: 't01.news.cardigan', who: 'nunn' }], end: [{ say: 't01.news.goes', who: 'nunn' }] },
  ],
};
