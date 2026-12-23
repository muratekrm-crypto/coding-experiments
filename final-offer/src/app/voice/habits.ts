import type { GameEvent } from '../../core/index.ts'
import { byOf, findEvent, findLast } from './scene.ts'
import type { Scene } from './scene.ts'

/** An occasion of a habit, and the event it hangs on. */
export interface HabitCue {
  occasion: string
  at: number
}
type Habit = (scene: Scene) => HabitCue | undefined

const cue = (occasion: string, at: number): HabitCue | undefined => (at < 0 ? undefined : { occasion, at })

/** The first of them that applies. */
const either = (...habits: Habit[]): Habit => (scene) => {
  for (const habit of habits) {
    const found = habit(scene)
    if (found) return found
  }
  return undefined
}

/** The announced move, whatever comes of it. */
const move = (occasion: string, sign?: string): Habit => ({ events }) => cue(occasion, findEvent(events, 'move', (m) => !sign || m.sign === sign))

/** A move they really walk. */
const walks = (dir: 1 | -1, occasion: string): Habit => ({ events }) =>
  cue(occasion, findEvent(events, 'walk', (w) => w.why === 'move' && Math.sign(w.to - w.from) === dir))
const back = (occasion = 'habit.back'): Habit => walks(1, occasion)
const closer = (occasion = 'habit.closer'): Habit => walks(-1, occasion)

/** Their rule walks them, outside of a move. */
const ruleWalk = (dir: 1 | -1, occasion: string): Habit => ({ events, me }) =>
  cue(occasion, findLast(events, 'walk', (w) => w.by === me && w.why !== 'move' && Math.sign(w.to - w.from) === dir))

/** Their rule does something of this kind. */
const does = (e: GameEvent['e'], occasion = 'habit'): Habit => ({ events, me }) => cue(occasion, findLast(events, e, (event) => byOf(event) === me))

/** Their move turns the price up, down, or not at all. */
const turnsPrice = (up: string, down: string, same: string): Habit => ({ events, me }) => {
  const moved = findEvent(events, 'move')
  if (moved < 0) return undefined
  const at = findLast(events, 'price', (p) => p.by === me)
  const price = events[at]
  if (at < moved || price?.e !== 'price') return cue(same, moved)
  return cue(price.to > price.from ? up : down, at)
}

const pocket: Habit = ({ events, me }) => {
  const at = findEvent(events, 'card', (c) => c.by === me && c.to === 'pocket')
  if (at < 0) return undefined
  const step = findEvent(events, 'walk', (w) => w.why === 'move')
  const walk = events[step]
  if (walk?.e !== 'walk') return cue('habit', at)
  return cue(walk.to > walk.from ? 'habit.back' : 'habit.closer', step)
}

/** The guide's next stop: somewhere else, or right here. */
const route: Habit = either(({ events }) => cue('habit', findEvent(events, 'walk', (w) => w.why === 'move')), move('habit.there'))

const couple: Habit = ({ events }) => {
  const at = findEvent(events, 'walk', (w) => w.why === 'move')
  const walk = events[at]
  return walk?.e === 'walk' ? cue(walk.who ? 'habit.him' : 'habit.her', at) : undefined
}

/** A PRICE trick brings coins, and the Landlord has an opinion about whose they are. */
const share: Habit = ({ events, s }) => {
  const played = findEvent(events, 'play', (p) => p.types.includes('PRICE'))
  const at = findLast(events, 'price', (p) => p.kind === 'add')
  const price = events[at]
  if (played < 0 || price?.e !== 'price') return undefined
  return cue(price.from >= s.rent ? 'habit.paid' : 'habit', at)
}

/**
 * What the core tells when a habit shows. Customers who are not here have no habit that needs words
 * (their steps are steps: `back`, `home`).
 */
export const habits: Record<string, Habit> = {
  phone: either(move('habit.closer', 'closer'), back()),
  // Half of the last step is the whole way, and then he is home.
  half: ({ events }) => cue('habit', findEvent(events, 'walk', (w) => w.why === 'move' && w.to > 0)),
  contra: move('habit'),
  napper: either(back('habit'), move('habit.sleep', 'sleep')),
  critic: either(back(), closer()),
  gambler: does('flip'),
  auntie: pocket,
  carat: does('rule'),
  poet: either(back(), does('price', 'habit.rhyme')),
  parrot: does('happen'),
  seer: either(ruleWalk(1, 'habit.false'), does('price', 'habit.true'), move('habit')),
  tax: back(),
  guide: route,
  judge: does('struck'),
  hiccup: ruleWalk(1, 'habit'),
  painter: does('price'),
  general: either(back(), closer()),
  couple,
  parents: either(ruleWalk(1, 'habit'), move('habit.sleep')),
  story: back('habit'),
  waiting: either(does('rule', 'habit.comes'), move('habit')),
  twins: ({ events }) => cue('habit', findLast(events, 'happen', (h) => h.n > 1 && h.n === h.of)),
  magician: turnsPrice('habit.up', 'habit.down', 'habit.same'),
  ghost: either(ruleWalk(-1, 'habit.wall'), does('rule')),
  rival: turnsPrice('habit', 'habit', 'habit.nothing'),
  envoy: does('happen'),
  matriarch: either(back(), ({ events }) => cue('habit.eat', findEvent(events, 'play', (p) => p.id === 'plate')), does('card')),
  round: turnsPrice('habit.up', 'habit.down', 'habit.same'),
  duchess: either(back(), closer(), ({ events, s }) => cue('habit.leash', findLast(events, 'walk', (w) => w.who !== s.who && w.why === 'rule'))),
  admiral: either(back(), closer()),
  philosopher: does('runner'),
  landlord: share,
  cat: either(ruleWalk(-1, 'habit.closer'), ({ events }) => cue('habit', findEvent(events, 'walk', (w) => w.why === 'move'))),
}
