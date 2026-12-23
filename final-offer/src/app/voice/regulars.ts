import { byOf, findEvent, findLast } from './scene.ts'
import type { Cue, Scene } from './scene.ts'

/** Where a gift shows that tells no event of its own, because it only bends what somebody else does. −1 if nowhere. */
type Quiet = (scene: Scene) => number

const risky: Quiet = ({ events }) => findLast(events, 'hold', (h) => h.risky)
const atStart: Quiet = ({ events }) => findEvent(events, 'enter')

const priceTrick: Quiet = ({ events }) =>
  (findEvent(events, 'play', (p) => p.types.includes('PRICE')) < 0 ? -1 : findLast(events, 'price', (p) => p.kind === 'add' && p.to > p.from))

const quiet: Record<string, Quiet> = {
  half: priceTrick,
  gambler: risky,
  gloves: ({ events }) => findLast(events, 'hold', (h) => !h.risky),
  strong: ({ events, s }) => findEvent(events, 'reach', (r) => r.tile >= s.reach && s.reach > 0),
  shy: atStart,
  story: atStart,
  matriarch: atStart,
  cat: atStart,
  seer: ({ events }) => findLast(events, 'string'),
  couple: ({ events }) =>
    (findEvent(events, 'play', (p) => p.types.includes('CHARM')) < 0 ? -1 : findLast(events, 'walk', (w) => w.why === 'trick' && w.to < w.from)),
  parents: (scene) => {
    const { history, string } = scene.s
    const first = history.filter((p) => p.string === string && p.types.includes('PRICE')).length === 1
    return first && findEvent(scene.events, 'walk', (w) => w.why === 'trick') < 0 ? priceTrick(scene) : -1
  },
}

/** Regulars whose gift works in this action. They comment the first time, and then rarely. */
export function regularCues(scene: Scene): Cue[] {
  const { events, run, heard } = scene
  return run.stools.flatMap((id): Cue[] => {
    const loud = findLast(events, 'rule', (e) => e.by === `gift:${id}`)
    const any = loud >= 0 ? loud : events.findLastIndex((event) => byOf(event) === `gift:${id}` && event.e !== 'happen')
    const at = any >= 0 ? any : findLast(events, 'happen', (e) => e.by === `gift:${id}`)
    const shows = at >= 0
    const where = shows ? at : (quiet[id]?.(scene) ?? -1)
    if (where < 0) return []
    const speaker = `cust:${id}`
    const first = !heard.said[`${speaker} stool`]
    return [{
      at: where, speaker, occasion: 'stool',
      weight: first ? (shows ? 58 : 36) : 22,
      chance: first ? (shows ? 0.75 : 0.35) : 0.1,
    }]
  })
}
