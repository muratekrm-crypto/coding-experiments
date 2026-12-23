import { alley, customers, goods, keepers, letters, ribbons, seasons, themes, tricks } from '../content/index.ts'
import { register, type WeekSetup } from '../core/index.ts'

/** The one place that decides what is in the game, and how a run begins. */
export function fillShop(): void {
  register({ alley, customers, goods, keepers, letters, ribbons, seasons, tricks })
}

/** So many signs hang over the street. */
const signs = 4
/** Only Monday, until the other days have their people. */
const days = 1

/** The same seed is the same week, as long as nobody who comes remembers you. */
export const setupFor = (seed: number): WeekSetup => ({ seed, keeper: 'rifat', themes: themes.slice(0, signs), days })
