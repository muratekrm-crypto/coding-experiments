import { expect, it } from 'vitest'
import { newWeek, register } from '../../src/core/index.ts'
import * as content from '../../src/content/index.ts'
import { check, play } from '../core/fixtures/bot.ts'

const { alley, customers, goods, keepers, letters, ribbons, seasons, tricks } = content
register({ alley, customers, goods, keepers, letters, ribbons, seasons, tricks })
// Low rents for every second week, so that it goes on to Thursday whoever plays.
register({ seasons: { gentle: { id: 'gentle', name: '', text: '', rule: { rent: (rent) => rent / 100 } } } })

/** Grows with the content; a shop without tricks, people and goods cannot open. */
const isOpen = Boolean(tricks.special && tricks.come && Object.keys(goods).length && Object.values(customers).some((def) => !def.big))

it.runIf(isOpen)('200 weeks with everything that is written, played by somebody who does anything that is allowed', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const run = newWeek({ seed, keeper: 'rifat', themes: content.themes.slice(0, 4), seasons: seed % 2 ? ['gentle'] : [] })
    play(run, seed, check)
    check(run)
  }
}, 60_000)
