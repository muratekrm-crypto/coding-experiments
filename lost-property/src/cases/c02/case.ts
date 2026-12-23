/** Case 2. Two men, one coat, and what is in its pockets. */
import type { Case } from '../../story/types.ts';

export const c02: Case = {
  id: 'c02', day: 1, article: 'c02.coat', owner: 'pruett',
  things: [
    { id: 'c02.coat', parts: { front: { shows: ['lining', 'mend', 'hanger', 'label'] }, cuff: {}, pocket: { holds: ['c02.mints'] }, inside: { holds: ['c02.letter'] } } },
    'c02.letter', 'c02.mints',
    { id: 'c02.label', later: true }, // only drawn on the coat; never lies on the desk by itself
  ],

  facts: {
    'coat.cuff': 'c02.coat#cuff',
    'coat.odd': ['c02.coat#odd1', 'c02.coat#odd2', 'c02.coat#buttons'],
    'coat.mend': ['c02.coat#mend', 'c02.coat#lining'],
    'coat.label': 'c02.coat#label',
    'coat.hem': 'c02.coat#hem',
    'coat.any': 'c02.coat#*',
    'mints.any': 'c02.mints#*',
    'letter.hand': 'c02.letter#*',
    'letter.dear': 'c02.letter#dear',
    'letter.end': ['c02.letter#end', 'c02.letter#empty', 'c02.letter#blot', 'c02.letter#p1'],
    'tom.name': ['slip:c02.tom#name', 'line:c02.tom.ask.marks.1'],
    'tom.claims': ['slip:c02.tom#name', 'slip:c02.tom#article', 'slip:c02.tom#marks', 'line:c02.tom.ask.name', 'line:c02.tom.ask.marks.1', 'line:c02.tom.show.c02.letter', 'line:c02.tom.show.letter.end'],
    'tom.hand': 'slip:c02.tom#*',
    'tom.hands': ['tom#right-hand', 'tom#left-hand'],
    'tom.paste': ['tom#cuffs', 'line:c02.tom.ask.name.0'],
    'tom.dad': 'line:c02.tom.show.c02.letter',
    'tom.ran': 'line:c02.tom.show.letter.end',
    'tom.seat': 'line:c02.tom.ask.where',
    'tom.fit': 'try:c02.coat@tom',
    'pruett.hand': 'slip:c02.pruett#*',
    'pruett.palm': 'pruett#right-hand',
    'pruett.eyes': 'pruett#eyes',
    'pruett.drives': ['line:c02.pruett.ask.name.0', 'pruett#cap'],
    'pruett.handle': { src: 'line:c02.pruett.show.coat.cuff', spoiledBy: ['coat.cuff'] },
    'pruett.on-letter': { src: 'line:c02.pruett.show.c02.letter', spoiledBy: ['letter.hand'] },
    'pruett.fit': 'try:c02.coat@pruett',
    'nora.urn': 'line:c03.nora.show.c02.coat',
    'courier.room': 'courier.1030#room',
    'courier.coats': ['courier.1030#outfitters', 'courier.1030#outfitters2', 'courier.1030#outfitters3'],
  },

  claimants: [
    {
      who: 'tom',
      refused: [
        ['letter.end', 'tom.claims'],
        ['coat.cuff', ['tom.hands', 'tom.paste']],
      ],
      moods: { hello: 'sorry', 'ask.article': 'sorry', good: 'found', wrong: 'c02.coat', 'try.c02.coat': 'c02.coat' },
      scenes: { // and he stays, to see who it belongs to
        good: [
          { if: q => q.used('c02', 'tom').includes('letter.end'), then: [{ say: 'c02.tom.good.letter.end' }], else: [{ if: q => q.used('c02', 'tom').includes('tom.hands') || q.used('c02', 'tom').includes('tom.paste'), then: [{ say: 'c02.tom.good.coat.cuff' }] }] },
          { say: 'c02.tom.good' },
        ],
      },
    },
    {
      who: 'pruett',
      released: [
        ['letter.hand', 'pruett.hand'],
        ['coat.cuff', ['pruett.palm', 'pruett.drives', 'pruett.handle']],
        ['letter.end', 'pruett.on-letter'],
        ['coat.any', 'nora.urn'],
      ],
      moods: { 'show.c02.letter': 'letter', 'show.tom.dad': 'boots', 'show.tom.ran': 'boots', 'try.c02.coat': 'c02.coat', wrong: 'boots', settled: 'boots' },
      scenes: {
        after: [
          { take: 'c02.letter', by: 'pruett' }, { mood: 'c02.coat', who: 'pruett' }, { act: 'feels-pocket', who: 'pruett' }, { say: 'c02.pruett.home', mood: 'c02.coat+window' },
          {
            if: q => q.here('tom') !== 'away',
            then: [{ say: 'c02.tom.two' }, { act: 'gives-bag', who: 'pruett' }, { say: 'c02.pruett.bag', mood: 'c02.coat+smile' }, { take: 'c02.mints', by: 'tom' }, { leave: 'pruett' }, { leave: 'tom' }],
            else: [{ take: 'c02.mints', by: 'pruett' }, { leave: 'pruett' }],
          },
        ],
      },
    },
  ],

  traps: [
    { fact: ['tom.fit', 'pruett.fit'], say: 'c02.trap.fit' },
    { who: 'tom', verdict: 'released', fact: 'letter.dear', say: 'c02.trap.dear' },
    { who: 'tom', verdict: 'refused', pair: ['letter.hand', 'tom.hand'], say: 'c02.trap.hand' },
    { who: 'tom', verdict: 'released', fact: ['coat.odd', 'mints.any'], say: 'c02.trap.marks' },
    { who: 'pruett', verdict: 'released', fact: 'mints.any', say: 'c02.trap.mints' },
  ],

  rules: [
    { on: 'start', do: [{ clock: '9:50' }] },
    // He was never called to the hatch, and has seen it go.
    { on: 'settled', if: q => q.here('pruett') !== 'away' && !q.said('c02.pruett.hello'), do: [{ say: 'c02.pruett.settled', mood: 'boots' }] },
    // What is in the pockets goes where the coat goes.
    { on: 'stands:tom.released', do: [{ take: 'c02.letter', by: 'tom' }, { take: 'c02.mints', by: 'tom' }] },
    { on: ['stands:pruett.released', 'refiled:pruett.released'], do: [{ take: 'c02.letter', by: 'pruett' }, { take: 'c02.mints', by: 'pruett' }] },
    { on: 'refiled:tom.refused', if: q => q.with('c02.letter') === 'tom', do: [{ put: 'c02.letter', from: 'tom' }] },
  ],
  gifts: [{ thing: 'shelf.coat', to: 'tom', when: q => q.outcome('c02', 'tom') !== 'open' && q.with('c02.coat') !== 'tom', do: [{ mood: 'pockets', who: 'tom' }, { say: 'people.tom.give.shelf.coat' }, { mood: 'shelf.coat', who: 'tom' }] }],

  hints: [{ id: 'letter' }, { id: 'coat', when: q => q.said('c02.pruett.hello') }],

  news: [
    { id: 'cold', by: 'visit', who: 'pruett', when: q => q.with('c02.coat') === 'tom', do: [{ arrive: 'pruett' }, { say: 'c02.news.cold', who: 'pruett', mood: 'boots' }], end: [{ say: 'c02.news.all', who: 'pruett' }] },
    { id: 'button', by: 'visit', who: 'tom', after: 2, when: q => q.with('c02.coat') === 'tom', do: [{ mood: 'c02.coat', who: 'tom' }, { arrive: 'tom' }, { mood: 'sorry', who: 'tom' }, { put: 'c02.coat', from: 'tom' }, { put: 'c02.letter', from: 'tom' }, { set: 'c02.back' }, { say: 'c02.news.button', who: 'tom' }], end: [{ mood: 'rest', who: 'tom' }, { say: 'c02.news.going', who: 'tom' }] },
    { // a day later if it has only just come back, so that the player can put it right first
      id: 'note', by: 'letter', after: 2, when: q => q.outcome('c02') === 'wrong' && q.has('c02.coat') && (!q.flag('c02.back') || q.day > 3),
      do: [{ say: 'c02.news.note', who: 'askew', by: 'letter' }, { take: 'c02.coat', by: 'pruett' }, { take: 'c02.letter', by: 'pruett' }],
    },
  ],
};
