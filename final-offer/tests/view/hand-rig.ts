import { Container } from 'pixi.js'
import type { CardFace } from '../../src/view/card.ts'
import { createInput, type Input } from '../../src/view/engine/input.ts'
import { createRandom } from '../../src/view/engine/random.ts'
import type { Command, SceneContext, Stage } from '../../src/view/engine/index.ts'
import { createHand, type Hand, type HandOptions } from '../../src/view/haggle/hand.ts'
import { failures, rig } from './helpers.ts'

export const face = (uid: number, line = '+25  [back] 1'): CardFace =>
  ({ uid, id: 'special', name: 'Special Price', type: 'PRICE', rarity: 'S', line, sentence: '+25. 1 back.', words: [] })
export const faces = (count: number, first = 1): CardFace[] => Array.from({ length: count }, (_, i) => face(first + i))

export interface Table {
  hand: Hand
  input: Input
  log: string[]
  context: SceneContext
  /** Lets time pass, a sixtieth of a second at a time. */
  pass(ms: number): Promise<void>
  /** The names of what lies there, from left to right, with the middle of each card. */
  cards(): { x: number; y: number }[]
}

export function table(options: Partial<HandOptions> = {}): Table {
  const { clock, motions } = rig()
  const log: string[] = []
  const root = new Container()
  const input = createInput({ root, toStage: (x, y) => ({ x, y }), screen: () => ({ x: 0, y: 0, width: 1280, height: 720 }), report: (error) => failures.push(error) })
  clock.onFrame(({ real }) => input.tick(real))
  const stage = { view: { scale: 1, sharpness: 1, visible: { x: 0, y: 0, width: 1280, height: 720 } }, onResize: () => () => undefined } as unknown as Stage
  const group = input.group({ command: (command: Command) => hand.command(command) })
  const context = { motion: motions, input: group, stage, random: createRandom(1), settings: { calm: false, noFlash: false } } as unknown as SceneContext
  const hand = createHand(context, {
    places: { pile: { x: 1106, y: 596 }, lantern: { x: 560, y: 250 }, mouth: { x: 168, y: 236 }, door: { x: 1206, y: 300 }, glass: { x: 1160, y: 540, width: 90, height: 120 } },
    play: (uid) => log.push(`play ${uid}`),
    swallow: (uid) => log.push(`swallow ${uid}`),
    focus: (uid) => log.push(`focus ${uid}`),
    over: (zone, uid) => log.push(`over ${zone} ${uid}`),
    inspect: ({ uid }) => log.push(`inspect ${uid}`),
    ...options,
  })
  root.addChild(hand.view)
  return {
    hand, input, log, context,
    async pass(ms) { for (let t = 0; t < ms; t += 1000 / 60) await clock.step(1000 / 60) },
    cards: () => hand.uids.map((uid) => {
      const { x, y } = hand.card(uid) ?? { x: NaN, y: NaN }
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
    }),
  }
}
