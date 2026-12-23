import { FillGradient, Graphics } from 'pixi.js'
import { audio } from '../../../src/audio/index.ts'
import { Card, prepareCards, type CardFace, type CardMarks } from '../../../src/view/card.ts'
import { createHand } from '../../../src/view/haggle/hand.ts'
import { closeUp } from '../../../src/view/haggle/inspect.ts'
import { lookThrough } from '../../../src/view/haggle/pile.ts'
import { lengths } from '../../../src/view/haggle/journeys.ts'
import { colours, type SceneContext, type SceneMaker } from '../../../src/view/engine/index.ts'
import { allTricks, faceOf } from './hand-faces.ts'

/** The lit cloth, the runner and the edge of the stage: enough of the theatre to judge the hand in front of it. */
export function theatre({ onGone }: SceneContext): Graphics {
  const light = new FillGradient({
    type: 'radial', center: { x: 0.5, y: 0.4 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.4 }, outerRadius: 0.72, textureSpace: 'local',
    colorStops: [{ offset: 0, color: '#fffef2' }, { offset: 0.35, color: '#ffe9a3' }, { offset: 0.75, color: '#f08f7a' }, { offset: 1, color: '#8d4a86' }],
  })
  onGone(() => light.destroy())
  const g = new Graphics().rect(-20, -20, 1320, 500).fill(light).rect(-20, 474, 1320, 290).fill(colours.house)
  for (let i = 0; i < 6; i++) g.rect(262 + i * 144, 404, 142, 46).fill(i === 5 ? '#d87a0c' : ['#941338', '#28296f'][i % 2]!).stroke({ width: 3, color: colours.ink })
  return g.rect(-20, 450, 1320, 26).fill(colours.houseLight).rect(-20, 474, 1320, 4).fill(colours.ink)
}

/** Every card there is, in rows, to read them. */
export const wallScene: SceneMaker = (context) => ({
  async enter(params) {
    const { root, stage } = context
    const from = Number(params.from ?? 0)
    root.addChild(new Graphics().rect(-20, -20, 1320, 760).fill(colours.house))
    const faces = allTricks.slice(from, from + 21).map((id, i) => ({ ...faceOf(id, i), ...(id === 'special' && { ribbon: 'gold' }), ...(id === 'silly' && { ribbon: 'red', badge: '+3' }) }))
    await prepareCards(stage, faces)
    faces.forEach((face, i) => {
      const card = root.addChild(new Card(context, face))
      card.position.set(140 + (i % 7) * 166, 130 + Math.floor(i / 7) * 230)
    })
  },
})

/** A pile, a hand, a price: enough of a haggle to play with for a while. The tags on the cloth do to the middle card what the game does. */
export const tableScene = (log: string[]): SceneMaker => (context) => {
  const { root, stage, motion, ui, random, open } = context
  const deck = ['special', 'silly', 'tea', 'special', 'loss', 'sit', 'come', 'tea', 'silly', 'whisper', 'holding', 'count', 'cousin', 'closing', 'genuine', 'last']
  const ids = new Map<number, string>()
  let uid = 0
  let worth = 1
  let cards = 5
  let pile = 23
  const faceNow = (which: number): CardFace => faceOf(ids.get(which) ?? '', which, worth)
  const next = (id = deck[uid % deck.length] ?? 'tea'): CardFace => {
    ids.set(++uid, id)
    return faceNow(uid)
  }
  const refill = (): void => {
    const missing = cards - hand.uids.length
    if (missing > 0) motion.sequence(() => motion.wait(lengths.play), () => hand.dealAll(Array.from({ length: Math.min(missing, cards - hand.uids.length) }, () => next())))
  }
  const say = (what: string, which?: number): void => void log.push(which === undefined ? what : `${what} ${which}`)

  const hand = createHand(context, {
    places: {
      pile: { x: 1106, y: 596 }, lantern: { x: 560, y: 250 }, mouth: { x: 168, y: 236 }, door: { x: 1206, y: 300 },
      glass: { x: 1160, y: 540, width: 90, height: 120 },
    },
    play(which) {
      say('play', which)
      audio.cue('play', { edge: ({ PRICE: 'price', CHARM: 'charm', SCHEME: 'scheme' } as const)[faceNow(which).type] })
      hand.play(which)
      refill()
    },
    swallow(which) {
      say('swallow', which)
      audio.cue('swallow', {})
      hand.swallow(which)
      refill()
    },
    focus: (which) => say('focus', which),
    over: (zone, which) => say(`over ${zone}`, which),
    inspect: (face, from) => void closeUp(open, face, from),
  })

  const middle = (): number => hand.uids[Math.floor(hand.uids.length / 2)] ?? 0
  const gone = (journey: (which: number) => void) => () => {
    journey(middle())
    refill()
  }
  const tricks: Record<string, () => void> = {
    away: gone(hand.throwAway),
    pocket: gone(hand.pocket),
    draught: gone(hand.draught),
    tear: gone(hand.tear),
    back: gone((which) => {
      hand.play(which)
      motion.sequence(() => motion.wait(lengths.play + 200), () => hand.back(faceNow(which)))
    }),
    copy: () => void hand.copy(middle(), { ...next(ids.get(middle())), badge: '[copy]' }),
    swap: () => void hand.swap(hand.uids[0] ?? 0, hand.uids.at(-1) ?? 0),
    tie: () => void hand.tie({ ...faceNow(middle()), ribbon: ['red', 'blue', 'gold', 'green'][Math.floor(random() * 4)] ?? 'red' }),
    grow() {
      worth *= 1.7
      hand.change(hand.uids.map(faceNow))
    },
    marks() {
      hand.uids.forEach((which, i) => hand.mark(which, [{ home: '2,940' }, { out: true }, { home: undefined, out: false }, { rescue: true }, { asleep: true }][i % 5] ?? {}))
    },
    clear: () => hand.uids.forEach((which) => hand.mark(which, { home: undefined, out: false, rescue: false, asleep: false, struck: false })),
    five: () => hand.show(Array.from({ length: cards = 5 }, () => next())),
    ten: () => hand.show(Array.from({ length: cards = 10 }, () => next())),
    deal() {
      hand.show([])
      hand.dealAll(Array.from({ length: cards }, () => next()))
    },
  }

  return {
    async enter(params) {
      cards = Number(params.cards ?? 5)
      pile = Number(params.pile ?? 23)
      root.addChild(theatre(context))
      Object.entries(tricks).forEach(([name, press], i) => ui.tag({ name, label: name, dye: 'walnut', x: 80 + (i % 8) * 160, y: i < 8 ? 0 : 66, press }))
      root.addChild(new Graphics().rect(1160, 540, 90, 120).fill({ color: colours.turquoise, alpha: 0.3 }), hand.view)
      await prepareCards(stage, deck.map((id, i) => faceOf(id, i)))
      hand.show(Array.from({ length: cards }, () => next()))
    },
    command(command) {
      if (command !== 'pile') return hand.command(command)
      void lookThrough(open, Array.from({ length: pile }, (_, i) => faceOf(allTricks[(i * 8) % allTricks.length] ?? 'tea', 1000 + i, worth)))
      return true
    },
  }
}

/** Every state a card can be in, side by side. */
export const statesScene: SceneMaker = (context) => ({
  async enter() {
    const { root, stage } = context
    const states: [string, Partial<CardMarks>][] = [
      ['whisper', {}], ['tea', { home: '2,940' }], ['silly', { out: true }], ['come', { home: '12,345,678' }], ['special', { rescue: true }], ['sit', { asleep: true }], ['loss', { struck: true }],
    ]
    root.addChild(theatre(context))
    await prepareCards(stage, states.map(([id], i) => faceOf(id, i)))
    states.forEach(([id, marks], i) => {
      const face = { ...faceOf(id, i), ...(i < 4 && { ribbon: ['red', 'blue', 'gold', 'black'][i]!, badge: '[copy]' }) }
      const card = root.addChild(new Card(context, face))
      card.position.set(130 + i * 170, 592)
      card.mark(marks)
    })
  },
})
