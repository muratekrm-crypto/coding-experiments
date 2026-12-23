/** Case 4. A gentleman who has lost nothing. No slip: he gets back what he has laid on the counter himself. */
import type { Case } from '../../story/types.ts';

export const c04: Case = {
  id: 'c04', day: 1, owner: null,
  // The card and the ticket lie in the case from the river; they come out when its bands are lifted.
  things: [{ id: 'c04.case', later: true, parts: { lid: { shows: ['inside', 'bands', 'cigarettes'] } } }, 'find.case.card', 'find.case.ticket'],

  facts: {
    'twin.letters': 'c04.case#letters',
    'twin.corner': 'c04.case#corner',
    'twin.back': 'c04.case#back',
    'twin.lid': 'c04.case#lid',
    'tarrant.name': 'line:c04.tarrant.ask.name.0',
    'tarrant.marks': 'line:c04.tarrant.ask.marks.0',
    'tarrant.buttons': 'tarrant#buttons',
    'tarrant.travels': [{ src: 'line:c04.tarrant.ask.when.1', spoiledBy: ['ticket.any'] }, { src: 'line:c04.tarrant.show.find.case.ticket', spoiledBy: ['ticket.any'] }],
  },

  claimants: [{
    who: 'tarrant', claims: false,
    moods: { 'show.case.scratch': 'compares', 'show.coat.odd': 'opens', 'show.tarrant.buttons': 'opens', bye: 'alone' },
  }],
  hand: { 'c04.case': 'tarrant' },

  rules: [
    {
      on: 'start',
      do: [
        { clock: '17:50' }, { arrive: 'tarrant' },
        { if: q => !!q.flag('d01.rang'), then: [{ say: 'c04.tarrant.rang' }], else: [{ say: 'c04.tarrant.seen' }] },
        { put: 'c04.case', from: 'tarrant' },
      ],
    },
    { on: 'handover:tarrant', do: [{ say: 'c04.tarrant.bye' }] },
  ],
  hints: [{ id: 'two' }],
};
