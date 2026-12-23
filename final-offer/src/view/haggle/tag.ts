import { Container, Rectangle } from 'pixi.js'
import { sets } from '../../art/index.ts'
import { tagSize } from '../../art/sets/table.ts'
import { hide, Label, type Motion } from '../engine/index.ts'
import { Amount, money, moneyWords, times } from '../money.ts'
import { blow, cordTo, type Kit, type Point } from './kit.ts'
import { createLadder, type Rung } from './ladder.ts'

export interface PriceTagOptions {
  /** A rung of the ladder has been reached: half the rent, the rent, twice the rent … */
  reached?(rung: Rung): void
}

export interface PriceTag {
  /** 0, 0 is the nail, out of sight above the stage. */
  readonly view: Container
  /** The price it shows, or rolls to. */
  readonly price: number
  /** Where the price stands on the stage: things fly there. */
  readonly spot: Point
  /** It is so now. A rent of 0 takes the ladder away. */
  set(state: { price: number; worth: number; rent: number }): void
  /** The price changes: the number rolls, the tag swings by the size of the jump, the price climbs along the hooks. */
  to(price: number, options?: { ms?: number }): Motion
  /** What the price would be after the trick under the mouse; `home` if it would bring them home. Null when nobody asks. */
  forecast(next: { price: number; home?: boolean } | null): void
  /** Somebody pushes it: 1 is a hard slap from the left, −1 from the right. */
  push(strength: number): void
  /** The blue beads come off the ladder and fly to a place on the stage, one after the other. */
  pay(to: Point, landed?: (nth: number) => void): Motion
}

/** From the nail to the hole in the leather. */
const cordLength = 34
const up = '#ffc93c'
const down = '#c9bccf'

export function createPriceTag(kit: Kit, { reached }: PriceTagOptions = {}): PriceTag {
  const { motion, input, settings, random } = kit
  const view = new Container()
  /** Turns round the nail; everything on the cord goes with it. */
  const hung = view.addChild(new Container())
  const slab = hung.addChild(new Container({ y: cordLength }))
  const ladder = createLadder(kit, tagSize.width - 4, (rung) => reached?.(rung))
  ladder.view.y = tagSize.height - 3
  const amount = new Amount({ look: 'price', size: 66, fill: '#fff3d6', outline: 5, room: 262 })
  /** Swells and drops without disturbing the size the number needs. */
  const number = new Container({ y: 31, children: [amount] })
  const small = new Label('', 'small', { size: 17, fill: '#f3cfa0', anchor: [0.5, 0.5] })
  small.y = 70
  const next = new Container({ y: 73, visible: false })
  const coins = new Container()
  slab.addChild(ladder.view, hide(sets.pricetag!.art), number, small, next)
  hung.addChild(cordTo(0, -30, cordLength))
  view.addChildAt(coins, 0)
  /** Blue beads on their way. */
  const paid = view.addChild(new Container())

  let worth = 1
  let rent = 0
  let asked = ''

  const calm = settings.calm ? 0.3 : 1
  const swing = motion.spring({ stiffness: 62, damping: 3.4, precision: 0.0004, apply: (angle) => { hung.rotation = angle } })
  const sag = motion.spring({ stiffness: 240, damping: 13, precision: 0.02, apply: (y) => { hung.y = y } })

  const width = tagSize.width
  input.add(view, {
    name: 'price', area: new Rectangle(-width / 2, 14, width, tagSize.height + 28),
    note: () => ({ title: `${moneyWords(amount.value)}`, text: noteOf(amount.value, worth, rent) }),
  })

  function tellWorth(): void {
    const ratio = amount.value / worth
    small.text = ratio < 1 ? 'less than its worth' : ratio < 1.1 ? 'what it is worth' : ratio < 1e6 ? `${times(ratio)} times its worth` : 'nobody asks what it is worth'
  }

  function forecast(ahead: { price: number; home?: boolean } | null): void {
    const words = ahead ? `${ahead.home ? '[home]' : '[speed]'} ${money(ahead.price)}` : ''
    if (words === asked) return
    asked = words
    ladder.forecast(ahead ? ahead.price : null)
    for (const old of next.removeChildren()) old.destroy({ children: true })
    small.visible = !ahead
    next.visible = Boolean(ahead)
    if (!ahead) return
    const rises = ahead.price >= amount.value
    const label = next.addChild(new Label(words, 'name', { size: 36, fill: rises ? up : down, outline: 4.5, anchor: [0.5, 0.5] }))
    label.scale.set(Math.min(1, 250 / label.textWidth))
    next.scale.set(0.8)
    void motion.to(next.scale, { x: 1, y: 1 }, 130, 'bump')
  }

  /** Small coins jump out from behind the leather and rain down; they never cover the number. */
  function shower(count: number): void {
    for (let i = 0; i < count; i++) {
      const coin = coins.addChild(hide(sets.mint!.art))
      const speed = { x: (random() - 0.5) * 640, y: -120 - random() * 280 }
      const from = { x: (random() - 0.5) * 230, y: cordLength + 40 }
      const seconds = 0.75 + random() * 0.35
      const spin = 6 + random() * 10
      const size = 0.85 + random() * 0.5
      void motion.tween(seconds * 1000, (t) => {
        const s = t * seconds
        coin.position.set(from.x + speed.x * s, from.y + speed.y * s + 620 * s * s)
        // A coin that turns gets narrow and wide again.
        coin.scale.set(Math.cos(s * spin) * size, size)
        coin.alpha = t > 0.8 ? (1 - t) * 5 : 1
        if (t === 1) coin.destroy({ children: true })
      }, 'linear')
    }
  }

  return {
    view,
    get price() { return amount.value },
    get spot() {
      const { x, y } = view.position
      return { x, y: y + cordLength + number.y }
    },
    set(state) {
      worth = Math.max(1, state.worth)
      rent = state.rent
      forecast(null)
      amount.value = state.price
      amount.tint = 0xffffff
      number.scale.set(1)
      small.visible = true
      ladder.set(state.price, rent)
      for (const bead of paid.removeChildren()) bead.destroy({ children: true })
      tellWorth()
    },
    to(price, { ms } = {}) {
      const from = amount.value
      forecast(null)
      if (price === from) return motion.wait(0)
      const force = blow(from, price)
      const rises = price > from
      const length = ms ?? (rises ? 220 + 280 * force : 250)
      if (rises) {
        swing.kick((random() < 0.5 ? -1 : 1) * (0.25 + 1.15 * force) * calm)
        sag.kick((40 + 170 * force) * calm)
        if (force > 0.5) shower(Math.round(4 + (force - 0.5) * 24))
      } else {
        sag.kick(210 * calm)
      }
      amount.tint = rises ? up : down
      small.visible = false
      return motion.parallel(
        amount.roll(motion, price, length, (shown) => ladder.pass(shown)),
        motion.tween(length + 260, (t) => {
          const arc = t === 1 ? 0 : Math.sin(Math.PI * t)
          number.scale.set(rises ? 1 + 0.16 * force * arc : 1 - 0.06 * arc)
          if (t === 1) amount.tint = 0xffffff
        }, 'linear'),
        motion.tween(length, (t) => {
          if (t < 1) return
          tellWorth()
          small.visible = !asked
        }),
      )
    },
    forecast,
    push: (strength) => swing.kick(-strength * 1.6 * calm),
    pay(to, landed) {
      const spots = ladder.strip().map(({ x, y }) => ({ x: x + view.x, y: y + ladder.view.y + cordLength + view.y }))
      return motion.parallel(...spots.map((from, i) => () => motion.sequence(
        () => motion.wait(i * 130),
        () => fly(from, { x: to.x, y: to.y }, i),
      )))

      function fly(from: Point, goal: Point, nth: number): Motion {
        const bead = paid.addChild(hide(sets.eyebead!.art))
        return motion.tween(420, (t) => {
          if (bead.destroyed) return
          const rise = Math.sin(Math.PI * t) * 60
          bead.position.set(from.x + (goal.x - from.x) * t - view.x, from.y + (goal.y - from.y) * t ** 1.6 - rise - view.y)
          if (t < 1) return
          bead.destroy({ children: true })
          landed?.(nth)
        }, 'linear')
      }
    },
  }
}

function noteOf(price: number, worth: number, rent: number): string {
  const lines = [`It is worth ${moneyWords(worth)}, so this is ${times(price / worth)} times as much.`]
  if (rent) {
    lines.push(price < rent
      ? `The landlord wants ${moneyWords(rent)}. Sell for less, and he eats a biscuit; for half of it or more, only half a biscuit.`
      : `The rent of ${moneyWords(rent)} is paid. Every doubling hangs one more blue bead: that is a favour for you.`)
  }
  return lines.join('\n')
}
