import type { GameEvent } from '../../core/index.ts'
import { habits } from './habits.ts'
import { keyOf } from './memory.ts'
import { findEvent, findLast } from './scene.ts'
import type { Cue, Scene } from './scene.ts'

/** How the customer remembers the last time, in any run (content.md 2.4). */
export type Met = 'dear' | 'cheap' | 'left' | 'family'

/** From so many rents on a price is absurd. */
const ABSURD = 8
/** Who brings no rent is measured against this many times what the goods are worth. */
const NO_RENT = 4
/** A homecoming with this number is worth a word every time; one from the next tile is not. */
const BIG_HOME = 1.7

export type Level = 'low' | 'high' | 'absurd'

export function levelOf(price: number, rent: number, worth: number): Level {
  const wanted = rent || worth * NO_RENT
  return price < wanted ? 'low' : price < wanted * ABSURD ? 'high' : 'absurd'
}

/** Weights and chances: what an occasion is worth the first time in a haggle, and afterwards. */
interface Worth { weight: number; chance: number; later: { weight: number; chance: number } }

const worth = (weight: number, chance: number, weightLater: number, chanceLater: number): Worth =>
  ({ weight, chance, later: { weight: weightLater, chance: chanceLater } })

const worths: Record<string, Worth> = {
  absurd: worth(80, 1, 30, 0.45),
  high: worth(70, 1, 26, 0.4),
  empty: worth(66, 1, 62, 0.8),
  home: worth(62, 0.95, 60, 0.6),
  door: worth(56, 0.95, 50, 0.6),
  low: worth(34, 0.8, 20, 0.35),
  back: worth(32, 0.85, 24, 0.4),
  shake: worth(28, 0.75, 20, 0.35),
  'habit.sleep': worth(36, 0.8, 24, 0.4),
}
const habitWorth = worth(64, 0.95, 40, 0.55)

function cueFor(scene: Scene, occasion: string, at: number): Cue[] {
  if (at < 0) return []
  const known = worths[occasion] ?? habitWorth
  const { weight, chance } = scene.heard.said[keyOf(scene.me, occasion)] ? known.later : known
  return [{ at, speaker: scene.me, occasion, weight, chance }]
}

/** What the customer at the table could say about this action. */
export function customerCues(scene: Scene): Cue[] {
  const { events, me } = scene
  const lost = findEvent(events, 'lost')
  if (lost >= 0) return [{ at: lost, speaker: me, occasion: 'gone', weight: 100, chance: 1 }]
  const sold = findEvent(events, 'sold')
  if (sold >= 0) return [{ at: sold, speaker: me, occasion: 'sold', weight: 100, chance: 1 }, ...softCue(scene)]
  // Out of the door, or the grip is broken: nobody has anything to say until you shout.
  if (scene.s.phase === 'last') return softCue(scene)
  const habit = habitCue(scene)
  return [...softCue(scene), ...homeCue(scene), ...doorCue(scene), ...habit, ...priceCue(scene), ...backCues(scene, habit.length > 0), ...shakeCue(scene)]
}

/** These can still lose it: they say it when they take the stool. */
const saveIt = ['cust:shy', 'cust:parents']

function softCue({ events, me, heard }: Scene): Cue[] {
  if (saveIt.includes(me) || heard.said[keyOf(me, 'soft')]) return []
  const at = findLast(events, 'soft', (e) => e.now >= e.goal)
  return at < 0 ? [] : [{ at, speaker: me, occasion: 'soft', weight: 90, chance: 1 }]
}

function homeCue(scene: Scene): Cue[] {
  const { events, me } = scene
  const emptied = findEvent(events, 'card', (c) => c.from === 'pocket' && c.by === me)
  if (emptied >= 0) return cueFor(scene, 'empty', emptied)
  const at = findLast(events, 'home')
  const home = events[at]
  if (home?.e !== 'home') return []
  const big = home.x >= BIG_HOME || !scene.heard.said[keyOf(me, 'home')]
  return cueFor(scene, 'home', at).map((cue) => (big && home.x > 1 ? cue : { ...cue, weight: 38, chance: home.x > 1 ? 0.5 : 0.25 }))
}

/** They stop on the doorstep, and stay there until your next trick. */
function doorCue(scene: Scene): Cue[] {
  const { events, s } = scene
  const at = findLast(events, 'walk')
  const walk = events[at]
  return s.phase === 'talk' && walk?.e === 'walk' && walk.to > walk.from && walk.to >= s.sill ? cueFor(scene, 'door', at) : []
}

function habitCue(scene: Scene): Cue[] {
  const found = habits[scene.s.cust]?.(scene)
  return found ? cueFor(scene, found.occasion, found.at) : []
}

/** The price has gone up, for whatever reason; at the end of a chain only its last rise counts. */
function priceCue(scene: Scene): Cue[] {
  const { events, s } = scene
  const at = events.findLastIndex((event) => risesTo(event) > 0)
  if (at >= 0) return cueFor(scene, levelOf(risesTo(events[at]!), s.rent, s.worth), at)
  // One coin stays one coin, however hard you try.
  const tried = findEvent(events, 'play', (p) => p.types.includes('PRICE'))
  return s.cap <= 1 && tried >= 0 ? cueFor(scene, 'low', findLast(events, 'happen')) : []
}

/** The new price if this event raises it, else 0. */
function risesTo(event: GameEvent): number {
  if (event.e !== 'price' && event.e !== 'home' && event.e !== 'hold') return 0
  return event.to > event.from ? event.to : 0
}

/** The last step back of the trick, and of the move after it, unless that move has words of its own. */
function backCues(scene: Scene, ownWords: boolean): Cue[] {
  const { events, s } = scene
  // Whoever holds your hand is not leaving.
  if (s.phase === 'shake') return []
  const moved = findEvent(events, 'move')
  const before = moved < 0 ? events.length : moved
  const trick = events.findLastIndex((event, i) => i < before && event.e === 'walk')
  const move = ownWords ? -1 : findLast(events, 'walk', (w) => w.why === 'move')
  return [trick, move].flatMap((at) => {
    const walk = events[at]
    return walk?.e === 'walk' && walk.to > walk.from ? cueFor(scene, 'back', at) : []
  })
}

/** Between two shakes, when you have to decide. */
function shakeCue(scene: Scene): Cue[] {
  const { events, s } = scene
  return s.phase === 'shake' ? cueFor(scene, 'shake', findLast(events, 'hold')) : []
}

/** What they say when they walk in, and what else is said at that moment. */
export function enterCue({ events, me }: Scene, met: Met | undefined, has: (occasion: string) => boolean): Cue[] {
  const at = findEvent(events, 'enter')
  if (at < 0) return []
  const again = met && `again.${met}`
  return [{ at, speaker: me, occasion: again && has(again) ? again : 'enter', weight: 100, chance: 1 }]
}
