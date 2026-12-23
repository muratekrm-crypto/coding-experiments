import { Container, Rectangle } from 'pixi.js'
import { audio } from '../../audio/index.ts'
import { Card, type CardFace } from '../card.ts'
import type { Area, Command, Motion, SceneContext, Spring, Thing } from '../engine/index.ts'
import { bow, lengths, playJourney, type Point } from './journeys.ts'
import { meant, nudge, raisedAt, raisedSize, spotAt, touchBox } from './places.ts'

/** Where the hand sends its cards and gets them from, on the stage. The scene may move them at any time. */
export interface HandPlaces {
  pile: Point
  /** Where a trick that is played opens on the cloth. */
  lantern: Point
}

export interface HandOptions {
  places: HandPlaces
  /** The player played this card: by click, key or drag. It has jumped already; what happens to it is yours to say. */
  play(uid: number): void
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
  /** On its way from somewhere: where it started, how far it is. */
  flight: { from: Point & { rotation: number; size: number }; t: number; up: number; spin: number } | undefined
}

export interface Hand {
  readonly view: Container
  /** What is held, from left to right. */
  readonly uids: number[]
  /** It is so now: these cards, no others. Cards that stay keep their places. */
  show(faces: readonly CardFace[]): void
  /** One card from the pile into the first gap, or to the end. */
  deal(face: CardFace, from?: Point): Motion
  /** Out of the hand and onto the cloth. The gap stays until the next card comes or `gather`. */
  play(uid: number): Motion
  /** Closes the gaps for which no card will come. */
  gather(): void
}

type HandContext = Pick<SceneContext, 'motion' | 'input' | 'stage' | 'random' | 'settings'>

export function createHand(context: HandContext, { places, play }: HandOptions): Hand {
  const { motion, input } = context
  const view = new Container({ sortableChildren: true })
  const held = new Map<number, Held>()
  const things = new Map<number, Thing>()
  /** Places from left to right; a gap is undefined. */
  let row: (number | undefined)[] = []
  let raised: Held | undefined

  motion.each(() => {
    for (const one of held.values()) carry(one)
  })

  // ---- places

  function aim(one: Held): void {
    const count = row.length
    const up = one === raised
    const spot = up ? raisedAt(one.place, count) : spotAt(one.place, count)
    one.x.target = spot.x + nudge(one.place, raised?.place, count)
    one.y.target = spot.y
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
    } else {
      card.position.set(x, y)
      card.rotation = one.turn.value
      card.scale.set(one.size.value)
      card.bend.spin = 0
    }
    const height = Math.max(0, Math.min(1, (card.scale.x - 1) * 4))
    card.lift = flight ? Math.max(height, 1 - flight.t) : height
    card.glow = one.lit ? height : height * 0.6
    card.zIndex = one.place + (one === raised ? 100 : flight ? 60 : height > 0.45 ? 40 : 0)
  }

  // ---- cards come and go

  function take(face: CardFace, place: number): Held {
    const card = view.addChild(new Card(context, face))
    const spot = spotAt(place, row.length)
    const area: Area = {
      contains: (x, y) => meant(one.place, row.length, raised?.place, x, y),
      getBounds: () => {
        const { x, y, width, height } = touchBox(one.place, row.length, raised?.place)
        return new Rectangle(x, y, width, height)
      },
    }
    // The place to touch never moves; the card does.
    const touch = view.addChild(new Container())
    const one: Held = {
      uid: face.uid, card, place, lit: false, down: false, answered: false, flight: undefined,
      x: motion.spring({ stiffness: 430, damping: 33, value: spot.x, precision: 0.05 }),
      y: motion.spring({ stiffness: 430, damping: 33, value: spot.y, precision: 0.05 }),
      turn: motion.spring({ stiffness: 320, damping: 24, value: spot.rotation, precision: 0.0005 }),
      size: motion.spring({ stiffness: 560, damping: 31, value: 1, precision: 0.001 }),
    }
    held.set(face.uid, one)
    things.set(face.uid, input.add(touch, {
      name: `card:${face.uid}`,
      area,
      get command() { return `play${one.place + 1}` as Command },
      get order() { return one.place },
      press: () => press(one),
      look: ({ lit, down }) => look(one, lit, down),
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
    things.get(uid)?.view.destroy()
    things.delete(uid)
    for (const spring of [one.x, one.y, one.turn, one.size]) spring.remove()
    one.card.zIndex = 200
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
    play(one.uid)
  }

  const hand: Hand = {
    view,
    get uids() { return row.filter((uid) => uid !== undefined) },
    show(faces) {
      const wanted = new Map(faces.map((face) => [face.uid, face]))
      for (const uid of [...held.keys()]) if (!wanted.has(uid)) release(uid)?.destroy({ children: true })
      row = row.filter((uid) => uid !== undefined)
      for (const face of faces) {
        const one = held.get(face.uid)
        if (one) one.card.face = face
        else row.push(face.uid)
      }
      row.forEach((uid, place) => {
        const one = held.get(uid!) ?? take(wanted.get(uid!)!, place)
        one.place = place
      })
      for (const one of held.values()) settle(one)
    },
    deal(face, from = places.pile) {
      const gap = row.indexOf(undefined)
      const place = gap < 0 ? row.length : gap
      row[place] = face.uid
      const one = take(face, place)
      const flight = { from: { ...from, rotation: 0.12, size: 0.72 }, t: 0, up: 34, spin: Math.PI }
      one.flight = flight
      aimAll()
      carry(one)
      return motion.sequence(
        () => motion.tween(lengths.deal, (t) => { flight.t = 1 - (1 - t) ** 2.2 }, 'linear'),
        () => {
          if (one.flight === flight) one.flight = undefined
        },
      )
    },
    play(uid) {
      const card = release(uid)
      return card ? playJourney(context, motion, card, places.lantern) : motion.wait(0)
    },
    gather() {
      row = row.filter((uid) => uid !== undefined)
      row.forEach((uid, place) => { held.get(uid!)!.place = place })
      aimAll()
    },
  }
  return hand
}
