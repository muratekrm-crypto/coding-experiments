import { Container, Graphics, Rectangle } from 'pixi.js'
import { sets } from '../../art/index.ts'
import type { Dye } from '../../art/types.ts'
import { cordPlate, handsSize, pileOf } from '../../art/sets/table.ts'
import { colours, hide, Label, sign, type Motion } from '../engine/index.ts'
import type { Kit, Point } from './kit.ts'
import type { Rect } from './places.ts'

export interface ShelfState {
  /** How many tricks of each kind are in the pile. */
  pile: { price: number; charm: number; scheme: number; junk?: number }
  /** Whether a swallow is still free on this string. */
  free: boolean
  favours: number
  /** What a new hand would cost now; null while there is none to be had. */
  newHand: number | null
  /** Whether the hand may be taken. */
  hands: boolean
}

export interface ShelfOptions {
  /** Somebody wants to look through the pile. */
  look?(): void
}

export interface Shelf {
  /** 0, 0 is the nail of the big tag, at the front edge of the stage. */
  readonly view: Container
  /** Boxes on the stage: tricks come from the pile and are swallowed over the glass; blue beads fly to the favours. */
  readonly spots: { pile: Rect; glass: Rect; favours: Point }
  set(state: ShelfState): void
  to(state: ShelfState): Motion
  /** One blue bead has landed. */
  earn(count?: number): Motion
}

const shelfAt = 200
const pileAt = -21
const glassAt = 31
const favoursAt = 104
const chipInks: Record<keyof ShelfState['pile'], Dye> = {
  price: ['#c22347', '#8c1436'], charm: ['#1f9a94', '#0f5f6c'], scheme: ['#7a4bc4', '#4a2a8c'], junk: ['#8b8078', '#574c4c'],
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

export function createShelf({ motion, input, settings }: Kit, { look }: ShelfOptions = {}): Shelf {
  const view = new Container()
  let state: ShelfState = { pile: { price: 0, charm: 0, scheme: 0 }, free: true, favours: 0, newHand: null, hands: false }
  const calm = settings.calm ? 0.3 : 1

  // The pile and the glass on their board.
  const shelf = view.addChild(new Container({ y: shelfAt }))
  shelf.addChild(hide(sets.board!.art))
  const pile = shelf.addChild(new Container({ x: pileAt }))
  const chips = shelf.addChild(new Container({ y: 10 }))
  const glass = shelf.addChild(new Container({ x: glassAt }))
  glass.addChild(hide(sets.tumbler!.art))
  const water = glass.addChild(hide(sets.water!.art))
  const bounce = motion.spring({ stiffness: 420, damping: 14, precision: 0.02, apply: (y) => { pile.y = Math.min(0, y) } })

  // Blue beads on a cord, how many, and below them what the next one buys.
  const favours = view.addChild(new Container({ y: favoursAt }))
  const cord = favours.addChild(new Graphics())
  const beads = favours.addChild(new Container())
  const price = favours.addChild(new Container({ y: 27 }))
  const jump = motion.spring({ stiffness: 380, damping: 11, precision: 0.02, apply: (y) => { beads.y = y } })

  // The big tag.
  const nail = view.addChild(new Container())
  nail.addChild(new Graphics().moveTo(0, -30).lineTo(0, 0).stroke({ width: 5, color: colours.ink }).moveTo(0, -30).lineTo(0, 0).stroke({ width: 2.4, color: '#e0a04a' }))
  const tag = nail.addChild(new Container())
  tag.addChild(hide(sets.handstag!.art))
  const glow = tag.addChild(hide(sets.handstag!.art, true))
  glow.alpha = 0
  tag.addChild(sign('shake', 60, colours.ink)).position.set(0, 37)
  tag.addChild(new Label('Take the hand', 'strong', { size: 16, fill: colours.ink, anchor: [0.5, 0.5] })).position.set(0, 70)
  const swing = motion.spring({ stiffness: 70, damping: 3.6, precision: 0.0005, apply: (angle) => { tag.rotation = angle } })

  const lift = (thing: Container) => ({ lit, down }: { lit: boolean; down: boolean }): void => {
    void motion.to(thing.scale, { x: down ? 0.95 : lit ? 1.06 : 1, y: down ? 0.95 : lit ? 1.06 : 1 }, 90)
  }
  const take = input.add(nail, {
    name: 'hand', command: 'hand', area: new Rectangle(-handsSize.width / 2, -10, handsSize.width, handsSize.height + 10),
    look: (now) => {
      lift(tag)(now)
      void motion.to(glow, { alpha: now.lit ? 0.8 : 0 }, 110)
    },
    note: () => ({ title: 'Take the hand', text: 'No more talking. Every shake flips a trick from the pile and raises the price, until the grip breaks or you say “Sold”.' }),
  })
  const buy = input.add(favours, {
    name: 'favours', command: 'favour', area: new Rectangle(-50, -16, 100, 56), look: lift(price),
    note: () => ({
      title: count(state.favours, 'favour', 'favours'),
      text: state.newHand === null ? 'Somebody owes you something.' : `A new hand costs ${state.newHand} now, and twice as much the next time with this customer.`,
    }),
  })
  input.add(pile, {
    name: 'pile', area: new Rectangle(-26, -68, 52, 90), ...(look && { press: look }),
    note: () => {
      const { price: prices, charm, scheme, junk = 0 } = state.pile
      return { title: `${count(prices + charm + scheme + junk, 'trick', 'tricks')} in the pile`, text: `[price] ${prices}  [charm] ${charm}  [scheme] ${scheme}${junk ? `  and ${junk} nobody wants` : ''}` }
    },
  })
  input.add(glass, {
    name: 'glass', area: new Rectangle(-19, -48, 38, 70),
    note: () => ({ title: 'A glass of water', text: state.free ? 'You can swallow one trick on this string for nothing.' : 'Swallowing another trick takes a bead until the next string.' }),
  })

  const total = ({ price: prices, charm, scheme, junk = 0 }: ShelfState['pile']): number => prices + charm + scheme + junk
  const clear = (box: Container): void => { for (const old of box.removeChildren()) old.destroy({ children: true }) }

  function drawPile(): void {
    clear(pile)
    clear(chips)
    const all = total(state.pile)
    const layers = Math.min(7, Math.ceil(all / 3))
    if (layers) {
      pile.addChild(hide(pileOf(layers)))
      const label = pile.addChild(new Label(`${all}`, 'name', { size: 28, outline: 4, anchor: [0.5, 0.5] }))
      label.position.set(0, -26 - layers * 2)
    }
    const kinds = (['price', 'charm', 'scheme', 'junk'] as const).filter((kind) => kind !== 'junk' || state.pile.junk)
    kinds.forEach((kind, i) => {
      const chip = chips.addChild(new Container({ x: -36 + i * 23 }))
      chip.addChild(hide(chipOf(kind)), new Label(`${state.pile[kind] ?? 0}`, 'strong', { size: 17, anchor: [0.5, 0.5] }))
    })
  }

  function drawFavours(): void {
    clear(beads)
    clear(price)
    cord.clear()
    const shown = Math.min(3, state.favours)
    const label = new Label(`${state.favours}`, 'name', { size: 27, outline: 4, anchor: [0, 0.5] })
    const wide = shown * 17 + 6 + label.textWidth
    const left = -wide / 2 + 9
    cord.moveTo(-49, -5).quadraticCurveTo(0, 5, 49, -5).stroke({ width: 5, color: colours.ink, cap: 'round' })
    cord.moveTo(-49, -5).quadraticCurveTo(0, 5, 49, -5).stroke({ width: 2.4, color: '#e0a04a', cap: 'round' })
    for (let i = 0; i < shown; i++) beads.addChild(hide(sets.eyebead!.art)).position.set(left + i * 17, 0)
    beads.addChild(label).position.set(left + shown * 17 - 2, 0)
    if (state.newHand === null) return
    const words = new Label(`new hand −${state.newHand}`, 'strong', { size: 16, fill: colours.ink, anchor: [0.5, 0.5] })
    const enough = state.favours >= state.newHand
    price.addChild(hide(enough ? offer : tooMuch), words)
    words.alpha = enough ? 1 : 0.55
  }

  function become(next: ShelfState): void {
    state = next
    drawPile()
    drawFavours()
    buy.enabled = next.newHand !== null && next.favours >= next.newHand
    take.enabled = next.hands
  }

  become(state)
  nail.visible = false
  return {
    view,
    get spots() {
      const { x, y } = view
      return {
        pile: { x: x + pileAt - 24, y: y + shelfAt - 66, width: 48, height: 66 },
        glass: { x: x + glassAt - 19, y: y + shelfAt - 48, width: 38, height: 48 },
        favours: { x, y: y + favoursAt },
      }
    },
    set(next) {
      become(next)
      nail.visible = next.hands
      nail.scale.set(1)
      water.scale.y = next.free ? 1 : 0
    },
    to(next) {
      const before = state
      const grew = total(next.pile) - total(before.pile)
      become(next)
      if (grew) bounce.kick(grew > 0 ? -60 * calm : -24 * calm)
      if (next.favours !== before.favours) jump.kick(-70 * calm)
      if (next.hands && !before.hands) {
        nail.visible = true
        nail.scale.set(0.3)
        swing.kick(1.6 * calm)
      }
      return motion.parallel(
        () => motion.to(water.scale, { y: next.free ? 1 : 0 }, 260, 'inOut'),
        () => motion.sequence(
          () => motion.to(nail.scale, next.hands ? { x: 1, y: 1 } : { x: 0.3, y: 0.3 }, next.hands === before.hands ? 0 : 200, next.hands ? 'bump' : 'in'),
          () => { nail.visible = state.hands },
        ),
      )
    },
    earn(more = 1) {
      state = { ...state, favours: state.favours + more }
      drawFavours()
      buy.enabled = state.newHand !== null && state.favours >= state.newHand
      jump.kick(-90 * calm)
      return motion.wait(120)
    },
  }
}

const offer = cordPlate(94, ['#fff3d8', '#f0cd97'], 23)
const tooMuch = cordPlate(94, ['#b7a99a', '#8d7c74'], 23)
const chipArt = new Map<string, ReturnType<typeof cordPlate>>()
function chipOf(kind: keyof typeof chipInks): ReturnType<typeof cordPlate> {
  let art = chipArt.get(kind)
  if (!art) chipArt.set(kind, (art = cordPlate(21, chipInks[kind], 20)))
  return art
}
