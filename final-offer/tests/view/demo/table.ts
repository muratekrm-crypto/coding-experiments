import { Container } from 'pixi.js'
import '../../../src/fonts.css'
import '../../../src/style.css'
import type { Lamp } from '../../../src/art/palette.ts'
import { createEngine, type Engine, type Motion, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createBeads } from '../../../src/view/haggle/beads.ts'
import { createBubble } from '../../../src/view/haggle/bubble.ts'
import { createHomeLabel } from '../../../src/view/haggle/home.ts'
import { createNamePlate } from '../../../src/view/haggle/plate.ts'
import type { Rect } from '../../../src/view/haggle/places.ts'
import { createReceipt, receiptPicture, type ReceiptLine } from '../../../src/view/haggle/receipt.ts'
import { createShelf } from '../../../src/view/haggle/shelf.ts'
import { createSpeech } from '../../../src/view/haggle/speech.ts'
import { createPriceTag } from '../../../src/view/haggle/tag.ts'
import { guests, playHaggle, sale, usual, type Parts } from './haggle.ts'
import { createStill, photograph, type Still } from './still.ts'

declare global {
  interface Window { table?: Demo }
}

const tagBox: Rect = { x: 482, y: 0, width: 316, height: 146 }
const plateBox: Rect = { x: 858, y: 0, width: 260, height: 150 }

interface Demo {
  engine: Engine
  readonly parts: Parts
  readonly log: string[]
  usual: typeof usual
  guests: typeof guests
  readonly still: Still
  /** The whole haggle, from the first price to a customer who got away. */
  play(): Motion
  sale: ReceiptLine[]
  picture: typeof receiptPicture
}

/** ?day=tue, ?back=picture of the theatre, ?manual for pictures step by step; Space plays the haggle again */
const query = new URLSearchParams(location.search)
const log: string[] = []
let parts: Parts
let people: Still
let play: () => Motion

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
        avoid: () => [tagBox, plateBox, people.keeper.box, ...(home.box ? [home.box] : [])],
        yield: () => parts?.speech.boxes ?? [],
      })
      bubble.follow(people.guest)
      bubble.set({ thoughts: [{ sign: '[back] 1' }], beads: 2 })
      front.addChild(bubble.view)

      const speech = createSpeech(context, {
        avoid: () => [tagBox, plateBox, people.keeper.box, people.guest.box, ...(home.box ? [home.box] : [])],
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
      let running: Motion | undefined
      play = () => {
        running?.cancel()
        return (running = context.motion.script((m) => playHaggle(m, parts, people)))
      }
      if (!query.has('manual')) void play()
    },
    command(command) {
      if (command === 'shake' || command === 'continue') void play()
      return command !== 'back'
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
window.table = { play: () => play(), sale, picture: receiptPicture, engine, get parts() { return parts }, log, usual, guests, get still() { return people } }
