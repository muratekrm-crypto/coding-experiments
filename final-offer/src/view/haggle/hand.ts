import { Container, Graphics, GraphicsPath, Rectangle } from 'pixi.js'
import { moved } from '../../art/path.ts'
import { slideWindow } from '../../art/slide.ts'
import { audio } from '../../audio/index.ts'
import { Card, cardHeight, cardWidth, inTheEnd, type CardFace, type CardMarks } from '../card.ts'
import { colours, type Area, type Command, type Drag, type Motion, type SceneContext, type Spring, type Thing } from '../engine/index.ts'
import {
  awayJourney, bow, draughtJourney, lengths, playJourney, pocketJourney, swallowJourney, tearJourney, type Point,
} from './journeys.ts'
import { meant, nudge, raisedAt, raisedSize, spotAt, touchBox } from './places.ts'

/** Where the hand sends its cards and gets them from, on the stage. The scene may move them at any time. */
export interface HandPlaces {
  pile: Point
  /** Where a trick that is played opens on the cloth. */
  lantern: Point
  /** The mouth of the shopkeeper. */
  mouth: Point
  /** Where the draught goes. */
  door: Point
  /** Letting go here swallows a trick. */
  glass: { x: number; y: number; width: number; height: number }
}

/** Where a dragged card would go if the player let go now. */
export type Zone = 'play' | 'swallow'

export interface HandOptions {
  places: HandPlaces
  /** The player played this card: by click, key or drag. It has jumped already; what happens to it is yours to say. */
  play(uid: number): void
  /** Shift and its number, or dropped over the glass. */
  swallow(uid: number): void
  /** The player looks at this trick, or at none: time to show what it would do. */
  focus?(uid: number | undefined): void
  /** A dragged card has come over a place where letting go means something, or left it. */
  over?(zone: Zone | undefined, uid: number): void
  /** Right click, long touch or I. */
  inspect?(face: CardFace, from: Point): void
}

interface Flight {
  from: Point & { rotation: number; size: number }
  t: number
  /** How high the bow is; below 0 it passes under the others. */
  up: number
  /** Turns it still has to make, in radians, about the upright and the level axis. */
  spin: number
  tip: number
}

interface Held {
  uid: number
  card: Card
  place: number
  x: Spring
  y: Spring
  turn: Spring
  size: Spring
  lit: boolean
  down: boolean
  /** It has answered this touch already. */
  answered: boolean
  /** What it will say as soon as the wave of rolling numbers reaches it. */
  coming: CardFace | undefined
  /** Held by the finger: where the finger is, and where it holds the card. */
  drag: { x: number; y: number; gripX: number; gripY: number; zone: Zone | undefined } | undefined
  /** On its way from somewhere: where it started, how far it is. */
  flight: Flight | undefined
}

export interface Hand {
  readonly view: Container
  /** What is held, from left to right. */
  readonly uids: number[]
  /** The card itself, to let things fall on it or out of it. It moves by itself. */
  card(uid: number): Card | undefined
  /** It is so now: these cards, no others. Cards that stay keep their places. */
  show(faces: readonly CardFace[]): void
  /** One card from the pile into the first gap, or to the end. */
  deal(face: CardFace, from?: Point): Motion
  /** One after the other, 75 ms apart, as the cue `draw` sounds. */
  dealAll(faces: readonly CardFace[], from?: Point): Motion
  /** A trick that comes back from the cloth, head over heels. */
  back(face: CardFace, from?: Point): Motion
  /** One card becomes two; the new one lies to its right. */
  copy(uid: number, face: CardFace): Motion
  swap(first: number, second: number): Motion
  /** The same trick with a ribbon. */
  tie(face: CardFace): Motion

  // Out of the hand. The gap stays until the next card comes, or `gather`.

  /** Onto the cloth, where its slide opens and dissolves. After `lengths.play` ms it is there and the act can begin. */
  play(uid: number): Motion
  swallow(uid: number): Motion
  throwAway(uid: number): Motion
  /** Auntie. */
  pocket(uid: number): Motion
  draught(uid: number): Motion
  tear(uid: number): Motion

  /** Closes the gaps for which no card will come. */
  gather(): void
  /** What a trick would do now: home, out, rescue, asleep, struck. */
  mark(uid: number, marks: Partial<CardMarks>): void
  /** Numbers roll to their new values, all together, in a wave from left to right. */
  change(faces: readonly CardFace[]): Motion
  /** While something else has the stage the hand lies low and cannot be played. */
  resting: boolean
  /** The keys that swallow. Ask it from the scene's `command`. */
  command(command: Command): boolean
}

type HandContext = Pick<SceneContext, 'motion' | 'input' | 'stage' | 'random' | 'settings'>

/** The edge of the stage: above it, letting go plays the card. */
const edge = 474

export function createHand(context: HandContext, options: HandOptions): Hand {
  const { places } = options
  const { motion, input } = context
  const view = new Container({ sortableChildren: true })
  const held = new Map<number, Held>()
  const things = new Map<number, Thing>()
  /** Places from left to right; a gap is undefined. */
  let row: (number | undefined)[] = []
  let raised: Held | undefined
  let told: number | undefined
  let resting = false
  const window = view.addChild(lanternWindow())
  window.zIndex = -1
  window.alpha = 0

  motion.each(() => {
    for (const one of held.values()) carry(one)
    // Once a frame, so that going from card to card is one change and not two.
    if (raised?.uid === told) return
    told = raised?.uid
    options.focus?.(told)
  })

  // ---- places

  function aim(one: Held): void {
    const count = row.length
    const { drag } = one
    if (drag) {
      const size = drag.zone === 'swallow' ? 0.62 : drag.zone === 'play' ? 0.98 : 1.12
      one.size.target = size
      one.x.target = drag.x - drag.gripX * size
      one.y.target = drag.y - drag.gripY * size
      one.turn.target = drag.zone === 'swallow' ? -0.24 : 0
      return
    }
    const up = one === raised
    const spot = up ? raisedAt(one.place, count) : spotAt(one.place, count)
    one.x.target = spot.x + nudge(one.place, raised?.place, count)
    one.y.target = spot.y + (resting ? 44 : 0)
    one.turn.target = spot.rotation
    one.size.target = up ? raisedSize : 1
  }

  const aimAll = (): void => { for (const one of held.values()) aim(one) }

  function carry(one: Held): void {
    const { card, flight } = one
    const x = one.x.value
    const y = one.y.value
    if (flight) {
      const { from, t } = flight
      const at = bow(from, { x, y }, flight.up, t)
      card.position.set(at.x, at.y)
      card.rotation = from.rotation + (one.turn.value - from.rotation) * t
      card.scale.set(from.size + (one.size.value - from.size) * t)
      card.bend.spin = flight.spin * (1 - t)
      card.bend.tip = flight.tip * (1 - t)
    } else {
      card.position.set(x, y)
      card.rotation = one.turn.value
      card.scale.set(one.size.value)
      card.bend.spin = card.bend.tip = 0
    }
    const height = Math.max(0, Math.min(1, (card.scale.x - 1) * 4))
    card.lift = one.drag ? 1 : flight ? Math.max(height, 1 - flight.t) : height
    card.glow = one.drag ? (one.drag.zone === 'play' ? 1 : 0.35) : one.lit ? height : height * 0.6
    // On its way back from a drag, not only making room.
    const away = Math.hypot(x - one.x.target, y - one.y.target) > 60
    card.zIndex = one.place + (one.drag ? 150 : one === raised ? 100 : flight ? (flight.up < 0 ? -50 : 60) : away || height > 0.45 ? 40 : 0)
  }

  // ---- cards come and go

  function take(face: CardFace, place: number): Held {
    const card = view.addChild(new Card(context, face))
    const spot = spotAt(place, row.length)
    const area: Area = {
      // Not before it has nearly landed: a double click must not play the card that comes after.
      contains: (x, y) => (!one.flight || one.flight.t > 0.8) && meant(one.place, row.length, raised?.place, x, y),
      getBounds: () => {
        const { x, y, width, height } = touchBox(one.place, row.length, raised?.place)
        return new Rectangle(x, y, width, height)
      },
    }
    // The place to touch never moves; the card does.
    const touch = view.addChild(new Container())
    const one: Held = {
      uid: face.uid, card, place, lit: false, down: false, answered: false, coming: undefined, drag: undefined, flight: undefined,
      x: motion.spring({ stiffness: 430, damping: 33, value: spot.x, precision: 0.05 }),
      y: motion.spring({ stiffness: 430, damping: 33, value: spot.y, precision: 0.05 }),
      turn: motion.spring({ stiffness: 320, damping: 24, value: spot.rotation, precision: 0.0005 }),
      size: motion.spring({ stiffness: 760, damping: 37, value: 1, precision: 0.001 }),
    }
    held.set(face.uid, one)
    things.set(face.uid, input.add(touch, {
      name: `card:${face.uid}`,
      area,
      get command() { return `play${one.place + 1}` as Command },
      // Before everything else on the table: the first Tab finds the first card.
      get order() { return one.place - 10 },
      press: () => press(one),
      drag: (drag) => follow(one, drag),
      look: ({ lit, down }) => look(one, lit, down),
      inspect: () => options.inspect?.(one.card.face, { x: one.card.x, y: one.card.y }),
    }))
    return one
  }

  /** The card leaves the hand but not the stage: a journey takes it from here. */
  function release(uid: number): Card | undefined {
    const one = held.get(uid)
    if (!one) return undefined
    held.delete(uid)
    row[one.place] = undefined
    if (raised === one) raised = undefined
    if (one.drag) letGo(one)
    things.get(uid)?.view.destroy()
    things.delete(uid)
    for (const spring of [one.x, one.y, one.turn, one.size]) spring.remove()
    aimAll()
    return one.card
  }

  function settle(one: Held): void {
    one.flight = undefined
    aim(one)
    for (const spring of [one.x, one.y, one.turn, one.size]) spring.settle()
    carry(one)
    one.card.settle()
  }

  /** After the row has changed. */
  function replace(): void {
    row.forEach((uid, place) => {
      const one = held.get(uid ?? NaN)
      if (one) one.place = place
    })
  }

  function gapFor(uid: number): number {
    const gap = row.indexOf(undefined)
    const place = gap < 0 ? row.length : gap
    row[place] = uid
    return place
  }

  function arrive(face: CardFace, place: number, flight: Flight, ms: number): Motion {
    const one = take(face, place)
    aimAll()
    one.x.settle()
    one.y.settle()
    return fly(one, flight, ms)
  }

  /** From where it starts to wherever its place is by then. Stopped on its way, it still finds home. */
  function fly(one: Held, flight: Flight, ms: number): Motion {
    one.flight = flight
    carry(one)
    return inTheEnd(motion, motion.tween(ms, (t) => { flight.t = 1 - (1 - t) ** 2.2 }, 'linear'), () => {
      if (one.flight !== flight) return
      one.flight = undefined
      // It comes to lie: a little down into the others and back.
      if (flight.t === 1) one.card.jump(-120)
      else fly(one, from(one, 0), 160)
    })
  }

  /** A flight that begins where the card is now. */
  const from = ({ card }: Held, up: number): Flight =>
    ({ from: { x: card.x, y: card.y, rotation: card.rotation, size: card.scale.x }, t: 0, up, spin: 0, tip: 0 })

  /** On a layer of its own: whatever a journey brings to the stage is gone when it is over. */
  function leave(uid: number, journey: (card: Card) => Motion, zIndex = 200): Motion {
    const card = release(uid)
    if (!card) return motion.wait(0)
    const layer = view.addChild(new Container({ children: [card], zIndex }))
    return inTheEnd(motion, journey(card), () => layer.destroy({ children: true }))
  }

  // ---- the player

  function look(one: Held, lit: boolean, down: boolean): void {
    if (lit && !one.lit) audio.cue('hover', {})
    one.lit = lit
    if (lit) raised = one
    else if (raised === one) raised = undefined
    if (down && !one.down) snatch(one)
    if (!lit) one.answered = false
    one.down = down
    aimAll()
  }

  /** The answer to a touch, in the same frame, before anybody has decided anything. */
  function snatch(one: Held): void {
    one.answered = true
    one.card.jump()
    audio.cue('pick', {})
  }

  function press(one: Held): void {
    if (!one.answered) snatch(one)
    one.answered = false
    options.play(one.uid)
  }

  function zoneAt(x: number, y: number): Zone | undefined {
    const { glass } = places
    if (x >= glass.x && x <= glass.x + glass.width && y >= glass.y && y <= glass.y + glass.height) return 'swallow'
    return y < edge ? 'play' : undefined
  }

  /** The finger has the card at one point; the rest of it comes after on a spring. */
  function follow(one: Held, { phase, x, y, dx, dy }: Drag): void {
    if (phase === 'start') {
      const size = one.size.value
      one.drag = { x, y, gripX: (x - dx - one.x.value) / size, gripY: (y - dy - one.y.value) / size, zone: undefined }
      one.card.bend.holdX = within((2 * one.drag.gripX) / cardWidth)
      one.card.bend.holdY = within((2 * one.drag.gripY) / cardHeight)
    }
    const { drag } = one
    if (!drag) return
    drag.x = x
    drag.y = y
    const zone = phase === 'cancel' ? undefined : zoneAt(x, y)
    if (zone !== drag.zone) enter(one, zone)
    if (phase === 'end' || phase === 'cancel') {
      letGo(one)
      if (zone === 'play') options.play(one.uid)
      if (zone === 'swallow') options.swallow(one.uid)
    }
    aimAll()
  }

  function enter(one: Held, zone: Zone | undefined): void {
    if (one.drag) one.drag.zone = zone
    motion.to(window, { alpha: zone === 'play' ? 1 : 0 }, zone === 'play' ? 160 : 220)
    window.position.copyFrom(places.lantern)
    options.over?.(zone, one.uid)
  }

  function letGo(one: Held): void {
    if (one.drag?.zone) enter(one, undefined)
    one.drag = undefined
    one.card.bend.holdX = one.card.bend.holdY = 0
  }

  const hand: Hand = {
    view,
    get uids() { return row.filter((uid) => uid !== undefined) },
    card: (uid) => held.get(uid)?.card,
    show(faces) {
      const wanted = new Map(faces.map((face) => [face.uid, face]))
      for (const uid of [...held.keys()]) if (!wanted.has(uid)) release(uid)?.destroy({ children: true })
      row = row.filter((uid) => uid !== undefined)
      for (const face of faces) {
        const one = held.get(face.uid)
        if (one) {
          one.coming = undefined
          one.card.face = face
        }
        else row.push(face.uid)
      }
      row.forEach((uid, place) => {
        const face = wanted.get(uid ?? NaN)
        if (face && !held.has(face.uid)) take(face, place)
      })
      replace()
      for (const one of held.values()) settle(one)
    },
    deal: (face, pile = places.pile) => arrive(face, gapFor(face.uid), { from: { ...pile, rotation: 0.12, size: 0.72 }, t: 0, up: 34, spin: Math.PI, tip: 0 }, lengths.deal),
    dealAll(faces, pile) {
      // Room for all of them first, so that every card flies to its last place.
      const gaps = row.length - hand.uids.length
      row.push(...faces.slice(gaps).map(() => undefined))
      aimAll()
      return motion.parallel(...faces.map((face, i) => motion.sequence(() => motion.wait(i * 75), () => hand.deal(face, pile))))
    },
    back: (face, cloth = places.lantern) => arrive(face, gapFor(face.uid), { from: { ...cloth, rotation: 0, size: 0.5 }, t: 0, up: 60, spin: 0, tip: 2 * Math.PI }, lengths.back),
    copy(uid, face) {
      const one = held.get(uid)
      if (!one) return hand.deal(face)
      const place = one.place + 1
      if (row[place] !== undefined || place === row.length) row.splice(place, 0, undefined)
      row[place] = face.uid
      replace()
      one.card.jump()
      return arrive(face, place, from(one, 96), lengths.copy)
    },
    swap(first, second) {
      const [a, b] = [held.get(first), held.get(second)]
      if (!a || !b) return motion.wait(0)
      ;[a.place, b.place] = [b.place, a.place]
      row[a.place] = a.uid
      row[b.place] = b.uid
      const flights = [fly(a, from(a, 74), lengths.swap), fly(b, from(b, -30), lengths.swap)]
      aimAll()
      return motion.parallel(...flights)
    },
    tie: (face) => held.get(face.uid)?.card.tie(face) ?? motion.wait(0),
    swallow: (uid) => leave(uid, (card) => swallowJourney(motion, card, places.mouth)),
    throwAway: (uid) => leave(uid, (card) => awayJourney(motion, card, card.x < 300 ? 1 : -1)),
    pocket: (uid) => leave(uid, (card) => pocketJourney(motion, card), -1),
    draught: (uid) => leave(uid, (card) => draughtJourney(motion, card, places.door)),
    tear: (uid) => leave(uid, (card) => tearJourney(context, motion, card)),
    play: (uid) => leave(uid, (card) => playJourney(context, motion, card, places.lantern)),
    mark: (uid, marks) => held.get(uid)?.card.mark(marks),
    change(faces) {
      const changed = faces.flatMap((face) => {
        const one = held.get(face.uid)
        if (one) one.coming = face
        return one ?? []
      }).sort((a, b) => a.place - b.place)
      const roll = (one: Held): Motion | undefined => {
        const { coming, card } = one
        one.coming = undefined
        return coming && !card.destroyed ? card.change(coming) : undefined
      }
      const wave = motion.parallel(...changed.map((one, i) => motion.sequence(() => motion.wait(i * 34), () => roll(one))))
      return inTheEnd(motion, wave, () => { for (const one of changed) roll(one) })
    },
    get resting() { return resting },
    set resting(value) {
      if (value === resting) return
      resting = value
      for (const thing of things.values()) thing.enabled = !value
      for (const one of held.values()) if (one.drag) letGo(one)
      aimAll()
    },
    command(command) {
      const [, place] = /^swallow(\d+)$/.exec(command) ?? []
      const one = place && held.get(row[Number(place) - 1] ?? NaN)
      if (!one || resting) return false
      snatch(one)
      one.answered = false
      options.swallow(one.uid)
      return true
    },
    gather() {
      row = row.filter((uid) => uid !== undefined)
      replace()
      aimAll()
    },
  }
  return hand
}

const within = (value: number): number => Math.max(-1, Math.min(1, value))

/** Light on the cloth in the shape of a slide: let go, and the trick opens here. */
function lanternWindow(): Graphics {
  const arch = (size: number): GraphicsPath => new GraphicsPath(moved(slideWindow, { size }))
  const g = new Graphics()
  for (let i = 0; i < 6; i++) g.path(arch(1.36 + i * 0.05)).fill({ color: '#fffbe6', alpha: 0.13 })
  return g.path(arch(1.36)).stroke({ width: 3.5, color: colours.saffron, join: 'round' })
}
