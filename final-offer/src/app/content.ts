import { customers, goods, keepers, ribbons, tricks } from '../content/index.ts'
import { customerDef, register, type RunSetup } from '../core/index.ts'
import { createRandom } from '../view/engine/random.ts'

/** The one place that decides what is in the game, and how a run begins. */
export function fillShop(): void {
  register({ tricks, customers, goods, ribbons, keepers })
}

const starters = ['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come']
const customersInWeek = 6
const customersInDay = 3

/** The same seed is the same week. Until the days have their doors, a week is a list of customers, the third a Big Name. */
export function setupFor(seed: number): RunSetup {
  const random = createRandom(seed)
  const draw = <T>(from: T[]): T => from.splice(Math.floor(random() * from.length), 1)[0]!
  const all = Object.keys(customers)
  const big = all.filter((id) => customerDef(id).big)
  const people = all.filter((id) => !customerDef(id).big)
  const things = Object.keys(goods)
  const queue = Array.from({ length: customersInWeek }, (_, i) => ({
    cust: draw((i + 1) % customersInDay || !big.length ? people : big), goods: draw(things),
  }))
  return { seed, deck: [...starters], queue, favours: 1 }
}
