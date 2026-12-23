import { Container, Graphics, Rectangle } from 'pixi.js'
import { homeFlag } from '../../art/sets/table.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import { Amount } from '../money.ts'
import type { Kit, Point } from './kit.ts'
import type { Rect } from './places.ts'

export interface HomeLabel {
  /** Stage coordinates; leave it at 0, 0. */
  readonly view: Container
  /** Where the flag is, for others that want to stay out of its way. */
  readonly box: Rect | null
  /** Call it in every frame: where the left edge of the number they carry is, and how far that has swung. */
  hang(at: Point, angle?: number): void
  /** What the price would be if they came home now; null while they carry nothing. */
  set(price: number | null): void
  /** The amount rolls; a better one makes the flag flare. Null: it comes off. */
  to(price: number | null, options?: { ms?: number }): Motion
}

const height = 48
const thread = 9

/** “Home now 2,940”: a flag on the number they carry. It points to the counter, because that is what it is about. */
export function createHomeLabel({ motion, settings, input }: Kit): HomeLabel {
  const view = new Container({ visible: false })
  const tied = view.addChild(new Container())
  for (const [width, color] of [[4.6, colours.ink], [2, '#ffcf7a']] as const) {
    tied.addChild(new Graphics().moveTo(1, -8).lineTo(-thread, -3).moveTo(1, 8).lineTo(-thread, 3).stroke({ width, color, cap: 'round' }))
  }
  const flag = tied.addChild(new Container({ x: -thread }))
  const leather = flag.addChild(new Container())
  const words = flag.addChild(new Label('home now', 'strong', { size: 16, fill: '#6b2413', anchor: [0.5, 0.5] }))
  words.y = -12
  const amount = flag.addChild(new Amount({ look: 'name', size: 27, fill: colours.ink, outline: 0, anchor: 0.5 }))
  amount.y = 8
  const area = new Rectangle(0, -height / 2, 0, height)
  let price: number | null = null
  let width = 0
  let swung = 0
  const calm = settings.calm ? 0.3 : 1
  const flap = motion.spring({ stiffness: 95, damping: 4.2, precision: 0.0005, apply: (angle) => { tied.rotation = swung + angle } })

  /** The leather is as long as the number; it is cut in steps, so that a rolling number does not make it tremble. */
  function cut(): void {
    const wanted = Math.ceil((Math.max(words.textWidth, amount.textWidth) + 38) / 12) * 12
    if (wanted === width) return
    width = wanted
    area.x = -width - thread
    area.width = width
    for (const old of leather.removeChildren()) old.destroy({ children: true })
    leather.addChild(hide(homeFlag(width, height)))
    words.x = amount.x = -(width - 14) / 2
  }

  input.add(tied, {
    name: 'home', area,
    note: () => ({ title: 'Home now', text: 'What the price would be if they came to the counter now: times the best number they have passed.' }),
  })

  return {
    view,
    get box() { return price === null ? null : { x: tied.x - width - thread, y: tied.y - height / 2, width: width + thread, height } },
    hang({ x, y }, angle = 0) {
      tied.position.set(x, y)
      swung = angle * 0.6
      tied.rotation = swung + flap.value
    },
    set(next) {
      price = next
      view.visible = next !== null
      flag.scale.set(1)
      flag.alpha = 1
      if (next === null) return
      amount.value = next
      cut()
    },
    to(next, { ms = 420 } = {}) {
      const before = price
      price = next
      if (next === null) {
        if (before === null) return motion.wait(0)
        return motion.sequence(
          () => motion.parallel(motion.to(flag.scale, { x: 0.2, y: 0.5 }, 170, 'in'), motion.to(flag, { alpha: 0 }, 170, 'in')),
          () => { view.visible = price !== null },
        )
      }
      if (before === null) {
        amount.value = next
        cut()
        view.visible = true
        flag.alpha = 1
        flag.scale.set(0.2, 0.6)
        flap.kick(2.2 * calm)
        return motion.to(flag.scale, { x: 1, y: 1 }, 220, 'bump')
      }
      flag.alpha = 1
      if (next === before) return motion.to(flag.scale, { x: 1, y: 1 }, 0)
      const better = next > before
      flap.kick((better ? 1.8 : -0.9) * calm)
      return motion.parallel(
        () => amount.roll(motion, next, ms, cut),
        () => motion.tween(ms, (t) => flag.scale.set(1 + (better ? 0.2 : -0.08) * Math.sin(Math.PI * Math.min(1, t * 1.25)))),
      )
    },
  }
}
