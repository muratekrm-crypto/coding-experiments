import { Container } from 'pixi.js'
import '../../../src/fonts.css'
import '../../../src/style.css'
import type { Lamp } from '../../../src/art/palette.ts'
import { createEngine, type Engine, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createBeads, type Beads, type Haggle } from '../../../src/view/haggle/beads.ts'
import { createBubble, type Bubble } from '../../../src/view/haggle/bubble.ts'
import { createHomeLabel, type HomeLabel } from '../../../src/view/haggle/home.ts'
import { createNamePlate, type NamePlate, type Who } from '../../../src/view/haggle/plate.ts'
import type { Rect } from '../../../src/view/haggle/places.ts'
import { createReceipt, receiptPicture, type Receipt, type ReceiptLine } from '../../../src/view/haggle/receipt.ts'
import { createShelf, type Shelf } from '../../../src/view/haggle/shelf.ts'
import { createSpeech, type Speech } from '../../../src/view/haggle/speech.ts'
import { createPriceTag, type PriceTag } from '../../../src/view/haggle/tag.ts'
import { createStill, photograph, type Still } from './still.ts'

declare global {
  interface Window { table?: Demo }
}

interface Parts { tag: PriceTag; beads: Beads; plate: NamePlate; bubble: Bubble; speech: Speech; receipt: Receipt; shelf: Shelf; home: HomeLabel }
const tagBox: Rect = { x: 482, y: 0, width: 316, height: 146 }
const plateBox: Rect = { x: 858, y: 0, width: 260, height: 150 }

interface Demo {
  engine: Engine
  readonly parts: Parts
  readonly log: string[]
  usual: typeof usual
  guests: typeof guests
  readonly still: Still
  sale: ReceiptLine[]
  picture: typeof receiptPicture
}

/** ?day=tue, ?back=picture of the theatre, ?manual for pictures step by step */
const query = new URLSearchParams(location.search)
const log: string[] = []
const guests: Record<string, Who> = {
  looker: {
    name: 'Miss Just-Looking', habit: 'Every move: [back] 1', habitNote: 'After every string she goes 1 back.',
    soft: 'Bring her home', softNote: 'Bring her home 2 times.',
  },
  phone: {
    name: 'The Man on the Phone', habit: 'His wife decides:\n[back] 3, then [closer] 2', habitNote: 'His wife’s orders take turns. “Come home!”: 3 back. “Fine, buy it!”: 2 closer.',
    soft: 'To the doorstep', softNote: 'Get him to the doorstep once.',
  },
  critic: {
    name: 'The Critic', habit: 'Same type twice: [back] 2\nIf not: [closer] 1', habitNote: 'If your last two tricks were the same type, he goes 2 back. If not, 1 closer.',
    soft: 'Three types, one string', softNote: 'Play PRICE, CHARM and SCHEME on one string.',
  },
}

/** Four strings of three, as usual. */
const usual = (fallen: number, extra: Partial<Haggle['strings'][number]>[] = []): Haggle => {
  const moves = [[{ sign: '[back] 1' }], [{ sign: '[back] 2', odds: '1 in 2' }, { sign: '[closer] 2', odds: '1 in 2' }], [{ sign: '[back] 1' }], [{ sign: '[home]' }]]
  const strings = moves.map((move, i) => ({ beads: 3, fallen: Math.max(0, Math.min(3, fallen - i * 3)), moves: move, ...extra[i] }))
  return { strings, current: Math.floor(fallen / 3) }
}
/** How a price grows, line by line. */
const sale: ReceiptLine[] = [
  { sign: '[price]', what: 'Silly Price', change: '+60', sum: 150 },
  { sign: '[price]', what: 'Special Price', change: '+60', sum: 210 },
  { sign: '[home]', what: 'Home', change: '×1.7', sum: 357 },
  { sign: '[charm]', what: 'My Cousin Has One', change: '−30', falls: true, sum: 327 },
  { sign: '[stool]', what: 'The Man on the Phone', change: '×1.5', sum: 490 },
  { sign: '[scheme]', what: 'Last One, My Friend', change: '+120', sum: 610 },
  { sign: '[home]', what: 'Home', change: '×2.5', sum: 1525 },
  { sign: '[shake]', what: 'Handshake', change: '×2', sum: 3050 },
]
let parts: Parts
let people: Still

const tableScene: SceneMaker = (context) => {
  const { root } = context
  return {
    async enter() {
      const back = query.get('back')
      people = createStill((query.get('day') ?? 'mon') as Lamp, back ? await photograph(back) : undefined)
      root.addChild(people.view)
      const front = root.addChild(new Container())

      const tag = createPriceTag(context, { reached: ({ favours, biscuits }) => log.push(`reached ${favours || -biscuits}`) })
      tag.view.position.set(640, -12)
      tag.set({ price: 90, worth: 90, rent: 900 })
      front.addChild(tag.view)

      const beads = createBeads(context, { click: ({ last, silent }) => log.push(`click${last ? ' last' : ''}${silent ? ' silent' : ''}`) })
      beads.view.position.set(640, 470)
      beads.set(usual(1))
      front.addChild(beads.view)

      const plate = createNamePlate(context)
      plate.view.position.set(988, 0)
      plate.set(guests.looker!, { have: 0, need: 2 })
      front.addChild(plate.view)

      const home = createHomeLabel(context)
      people.carry(1.7)
      home.set(153)
      front.addChild(home.view)

      const bubble = createBubble(context, {
        avoid: () => [tagBox, plateBox, people.keeper.box],
        yield: () => parts?.speech.boxes ?? [],
      })
      bubble.follow(people.guest)
      bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 })
      front.addChild(bubble.view)

      const speech = createSpeech(context, {
        avoid: () => [tagBox, plateBox, people.keeper.box, people.guest.box],
        people: (who) => [who === 'guest' ? people.keeper.body : people.guest.body],
        clouds: () => bubble.boxes,
      })
      front.addChild(speech.view)

      const receipt = createReceipt(context)
      receipt.view.position.set(1196, 500)
      receipt.set(sale.slice(0, 2))
      front.addChild(receipt.view)

      const shelf = createShelf(context, { look: () => log.push('look through the pile') })
      shelf.view.position.set(1062, 500)
      shelf.set({ pile: { price: 6, charm: 4, scheme: 3 }, free: true, favours: 3, newHand: 1, hands: true })
      front.addChild(shelf.view)

      parts = { tag, beads, plate, bubble, speech, receipt, shelf, home }
    },
    update() {
      parts.home.hang(people.number)
      parts.bubble.follow(people.guest)
      parts.speech.follow('guest', people.guest)
      parts.speech.follow('keeper', people.keeper)
    },
  }
}

const engine = await createEngine({ manual: query.has('manual') })
engine.scenes.add('table', tableScene)
await engine.scenes.go('table')
window.table = { sale, picture: receiptPicture, engine, get parts() { return parts }, log, usual, guests, get still() { return people } }
