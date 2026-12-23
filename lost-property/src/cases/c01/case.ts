/** Case 1. A son at the hatch, an old man on the bench, and one set of teeth. */
import type { Beat, Case, Query } from '../../story/types.ts';

/** While the old man only sits there, the son does the talking. */
const onBench = (q: Query): boolean => q.here('silas') === 'bench' && q.verdict('c01', 'sidney') !== 'refused';
const sonAnswers: Beat[] = [
  { mood: 'scarf', who: 'silas' },
  {
    if: q => q.said('c01.sidney.for.b'), then: [{ say: 'c01.sidney.for.c' }],
    else: [{ if: q => q.said('c01.sidney.for.a'), then: [{ say: 'c01.sidney.for.b' }], else: [{ say: 'c01.sidney.for.a' }] }],
  },
];
/** The same few seconds, whoever brings them to him. */
const turnsRound: Beat[] = [
  { mood: 'back', who: 'silas' }, { act: 'clack', who: 'silas' }, { mood: 'teeth', who: 'silas' }, { say: 'c01.silas.first' }, { say: 'c01.silas.sixty' },
  { if: q => q.here('sidney') !== 'away', then: [{ say: 'c01.sidney.home' }] },
  { sound: 'door.open' }, { say: 'c01.silas.street' }, { leave: 'silas' }, { leave: 'sidney' },
];

export const c01: Case = {
  id: 'c01', day: 1, article: 'c01.teeth', owner: 'silas',
  // The two letters lie in the envelope of the first morning; they are named here so that they need not lie about before it is opened.
  things: [{ id: 'c01.teeth', parts: { jaw: {} } }, 'letter.appointment', 'letter.askew'],

  facts: {
    'teeth.any': 'c01.teeth#*',
    'teeth.gold': 'c01.teeth#gold',
    'teeth.hole': 'c01.teeth#gap',
    'teeth.chip': 'c01.teeth#chip',
    'teeth.year': 'c01.teeth#maker',
    'sidney.teeth': ['sidney#mouth', 'try:c01.teeth@sidney', 'line:c01.sidney.show.sidney.teeth'],
    'sidney.claims': ['slip:c01.sidney#name', 'slip:c01.sidney#article', 'slip:c01.sidney#marks', 'line:c01.sidney.hello', 'line:c01.sidney.ask.article', 'line:c01.sidney.ask.where', 'line:c01.sidney.ask.when', 'line:c01.sidney.ask.marks'],
    'sidney.ten': 'line:c01.sidney.show.teeth.year',
    'sidney.said': 'line:c01.sidney.good',
    'sidney.toffee': 'line:c01.sidney.ask.where',
    'silas.toffee': 'line:c01.silas.ask.where',
    'silas.pipe': 'silas#pocket',
    'silas.mouth': 'silas#mouth',
    'pipe.always': 'line:c01.sidney.show.silas.pipe',
    'slip.mine': 'slip:c01.silas#*',
    'courier.shop': ['courier.1030#sims', 'courier.1030#sims2', 'courier.1030#sims3'],
    'courier.widow': 'courier.1030#widow',
  },

  claimants: [
    {
      who: 'sidney',
      refused: [
        ['sidney.teeth', ['teeth.any', 'sidney.claims']],
        ['teeth.year', 'sidney.ten'],
      ],
      moods: { good: 'shut', weak: 'sheepish', wrong: 'salesman', 'show.silas': 'glance', 'show.sidney.teeth': 'salesman', 'show.silas.toffee': 'sheepish', 'ask.article': 'salesman' },
      scenes: {
        good: [{ say: 'c01.sidney.good' }, { mood: 'rest', who: 'silas' }, { call: 'silas' }], // and he stays
        weak: [{ say: 'c01.sidney.weak' }, { mood: 'rest', who: 'silas' }, { call: 'silas' }],
        wrong: [{ take: 'c01.teeth', by: 'sidney' }, { say: 'c01.sidney.wrong' }, { set: 'c01.carried' }, ...turnsRound],
        late: [{ if: q => !!q.flag('c01.carried'), then: [{ say: 'c01.sidney.again', by: 'letter' }, { mood: 'rest', who: 'silas' }], else: [{ say: 'c01.sidney.late', by: 'letter' }] }],
      },
    },
    { id: 'bench', who: 'silas', claims: false },
    {
      who: 'silas', when: q => q.verdict('c01', 'sidney') === 'refused',
      released: [['teeth.hole', 'silas.pipe'], ['teeth.hole', 'pipe.always']],
      moods: { hello: 'down', weak: 'down', 'try.c01.teeth': 'c01.teeth' },
      scenes: { after: turnsRound },
    },
  ],

  traps: [
    { who: 'sidney', verdict: 'released', fact: 'teeth.gold', say: 'c01.trap.gold' },
    { fact: 'silas.mouth', say: 'c01.trap.mouth' },
    { who: 'silas', verdict: 'released', fact: 'sidney.said', say: 'c01.trap.said' },
  ],

  rules: [
    { on: 'start', do: [{ clock: '8:00' }] },
    { on: ['call:silas', 'ask:silas.*', 'show:silas:*', 'offer:*:silas', 'keep:silas:*'], if: onBench, instead: true, do: sonAnswers }, // he does not come up for anybody
    { on: 'try:silas:c01.teeth', if: onBench, instead: true, do: [{ mood: 'c01.teeth', who: 'silas' }, { say: 'c01.sidney.bench' }] },
  ],

  hints: [{ id: 'who', when: q => q.verdict('c01', 'sidney') !== 'refused' }, { id: 'owner', when: q => q.verdict('c01', 'sidney') === 'refused' }],

  news: [
    { id: 'noted', by: 'letter', when: q => q.with('c01.teeth') === 'sidney', do: [{ say: 'c01.news.noted', who: 'registry', by: 'tube' }] },
    { id: 'note', by: 'letter', when: q => q.outcome('c01') === 'wrong' && q.has('c01.teeth'), do: [{ say: 'c01.news.note', who: 'askew', by: 'letter' }, { take: 'c01.teeth', by: 'silas' }] },
  ],

  tidy: [{ do: 'open', thing: 'letter.envelope', part: 'flap', to: true }],
};
