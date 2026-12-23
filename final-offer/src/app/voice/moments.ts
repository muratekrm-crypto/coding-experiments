import type { Scene } from './scene.ts'

const soldFor = ({ events }: Scene) => events.find((event) => event.e === 'sold')

/** The longest walk of this action, closer (−1) or back (1). */
function longest({ events }: Scene, dir: 1 | -1): number {
  return Math.max(0, ...events.map((event) => (event.e === 'walk' ? (event.to - event.from) * dir : 0)))
}

type Fits = (scene: Scene) => boolean
const closer = (n: number): Fits => (scene) => longest(scene, -1) >= n
const back = (n: number): Fits => (scene) => longest(scene, 1) >= n
/** Nobody groans about a bargain. */
const paidWell: Fits = (scene) => (soldFor(scene)?.price ?? 0) >= scene.s.rent

/** Tricks that only make sense out loud if they move somebody: nobody shouts "Come back!" across a counter. */
const tricks: Record<string, Fits> = {
  come: closer(2),
  run: closer(2),
  halfway: closer(1),
  walk: (scene) => closer(1)(scene) || back(1)(scene),
}

/** Single lines that say something about the walk or the price that is not always true. By their beginnings; a test keeps them in step with the content. */
export const particular: Record<string, Fits> = {
  'You hold out a glass and step back.': closer(1),
  'You whisper it. They have to come closer': closer(1),
  '“I was moved. About four metres.”': closer(3),
  '“WHAT TIME IS IT?” he asks, already four metres away.': back(3),
  '“He travelled for seven years.” It takes him four steps.': back(4),
  '“I got it for half!” he lies': (scene) => soldFor(scene)?.way !== 'half',
  '“I bet nobody ever paid more for this.”': paidWell,
  '“I overpaid,” she says': paidWell,
  '“It cost me everything.”': paidWell,
  '“So expensive,” sighs the lady.': paidWell,
  'He puts it in his hat. Now he cannot lift the hat.': paidWell,
  '“If I leave, she’ll come.': ({ heard }) => !heard.said['cust:waiting habit.comes'],
}

export const fitsTrick = (id: string, scene: Scene): boolean => tricks[id]?.(scene) ?? true

export function fitsLine(line: string, scene: Scene): boolean {
  const start = Object.keys(particular).find((beginning) => line.startsWith(beginning))
  return !start || particular[start]!(scene)
}
