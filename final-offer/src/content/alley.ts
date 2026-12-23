import { tune } from '../core/index.ts'
import type { AlleyDef } from '../core/index.ts'

export const alley: AlleyDef[] = [
  {
    id: 'forgetter', name: 'The Man Who Forgets for You', text: 'He has forgotten his own name for a living. Yours is next, unless you give him something else.',
    choices: [
      {
        line: 'Forget one', text: 'Choose a trick. It leaves your deck.', pick: 1, may: (run) => run.deck.length > tune.DECK_LEAST,
        do(w, [card]) { w.forget(card!.uid) },
      },
      {
        line: 'Forget two', text: 'Choose two tricks. They leave your deck. Any one of this week’s tricks is remembered by mistake and joins it.', pick: 2,
        may: (run) => run.deck.length > tune.DECK_LEAST + 1,
        do(w, picked) {
          for (const card of picked) w.forget(card.uid)
          const trick = w.trick()
          if (trick) w.learn(trick)
        },
      },
    ],
  },
  {
    id: 'pigeon', name: 'The Pigeon With a Letter', text: 'It is not for you. It is for somebody on this street, and the pigeon is tired of looking.', until: tune.LAST_DAY - 1,
    choices: [
      { line: 'Read it', text: 'Tomorrow you choose from three people at the door. The Big Name still comes alone.', rule: { door: (n) => n + 1 } },
      { line: 'Send it on', text: '2 favours.', do(w) { w.favours(2) } },
    ],
  },
]
