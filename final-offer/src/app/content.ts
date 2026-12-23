import { standIn, starters } from '#stand-in'
import { register, type RunSetup } from '../core/index.ts'
import { createRandom } from '../view/engine/random.ts'

/**
 * The one place that decides what is in the game. Until `src/content` is complete these are the customers and tricks
 * of the rules tests (`#stand-in` in package.json), and a week is a list of six customers.
 */
export function fillShop(): void {
  register(standIn)
}

const customersInWeek = 6

/** The same seed is the same week. */
export function setupFor(seed: number): RunSetup {
  const random = createRandom(seed)
  const draw = <T>(from: T[]): T => from.splice(Math.floor(random() * from.length), 1)[0]!
  const people = Object.keys(standIn.customers ?? {})
  const goods = Object.keys(standIn.goods ?? {})
  const queue = Array.from({ length: customersInWeek }, (_, i) => ({ cust: draw(people), goods: goods[i % goods.length]! }))
  return { seed, deck: [...starters], queue, favours: 1 }
}
