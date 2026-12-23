/** The Marrow. Nobody claims it: a register is to be corrected, three things go home without a slip, and one old slip never got its stamp. */
import type { Case } from '../types.ts';

const HOLLOW = ['marrow.ring', 'marrow.spoon', 'shot.lead'];

export const t02: Case = {
  id: 't02', day: 1, article: 't02.marrow', owner: null,
  things: [
    { id: 't02.marrow', parts: { plug: { shows: ['inside'], holds: ['t02.shot'] } } },
    't02.shot', 't02.minutes', 't02.onions', 't02.jar', 't02.basket',
    { id: 't02.trowel', later: true }, 't02.oldslip',
  ],

  facts: {
    'marrow.41': ['t02.marrow#label', 't02.minutes#first'],
    'marrow.38': 't02.marrow#tag',
    'marrow.ring': { src: 't02.marrow#end', low: true },
    'marrow.spoon': 't02.marrow#inside',
    'shot.lead': 't02.shot#lead',
    'tansley.hand': ['slip:t02.tansley#*', 't02.minutes#first'],
    'oldslip.hand': 'slip:t02.lastyear#*',
    'oldslip.mark': 'slip:t02.lastyear#marks',
    'trowel.mark': 't02.trowel#handle',
  },

  claimants: [
    {
      who: 'tansley', request: true, // released: the correction is granted
      frames: ['t02.marrow#label', 't02.minutes#first'],
      refused: [['marrow.41', HOLLOW], ['marrow.38', HOLLOW]],
    },
    { who: 'hask', claims: false },
    { who: 'orde', claims: false },
    { who: 'arkwright', claims: false },
    { id: 'lastyear', who: 'tansley', old: true, article: 't02.trowel', released: [['trowel.mark', 'oldslip.mark'], ['tansley.hand', 'oldslip.hand']] },
  ],
  hand: { 't02.basket': 'hask', 't02.onions': 'orde', 't02.jar': 'arkwright', 't02.marrow': null },

  traps: [{ who: 'tansley', verdict: 'released', pair: ['marrow.41', 'marrow.41'], first: true, say: 't02.trap.scales' }],

  rules: [
    { on: ['overhear:hask:marrow.ring', 'overhear:hask:shot.lead'], once: true, do: [{ say: 't02.hask.warm' }] },
    { on: ['start', 'open:room.drawer:t'], once: true, if: q => q.has('t02.oldslip'), do: [{ put: 't02.trowel' }, { slip: 'lastyear' }] },
  ],
  tidy: [{ do: 'open', thing: 'room.drawer', part: 't', to: true }],
  form9: [{ who: 'hask', thing: 't02.marrow', because: HOLLOW }],

  hints: [{ id: 'weight' }, { id: 'home', when: q => q.here('orde') !== 'away' }],
  news: [
    { id: 'record', by: 'paper', when: q => q.outcome('t02', 'tansley') === 'wrong' },
    { id: 'soup', by: 'letter', who: 'hask', after: 2, when: q => q.signed('t02.marrow') },
  ],
};
