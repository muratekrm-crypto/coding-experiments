import { Container, Graphics } from 'pixi.js'
import { sets } from '../../art/index.ts'
import { cordPlate } from '../../art/sets/table.ts'
import type { Art, Dye } from '../../art/types.ts'
import { colours, hide, Label } from '../engine/index.ts'
import { money } from '../money.ts'
import type { Kit, Point } from './kit.ts'

/** Where a price stands between the hooks on the cord. */
export interface Rung {
  /** Blue beads this price is worth: one for the rent, one more for every doubling. */
  favours: number
  /** What the hook that waits asks for: the rent, then twice, four times … the rent. */
  next: number
  /** The way to it from the last hook, 0 to 1. Half the rent lies half way to the first one. */
  climb: number
  /** Biscuits the landlord eats at this price: 1, then 0.5 from half the rent on, then none. */
  biscuits: 0 | 0.5 | 1
}

export function rungOf(price: number, rent: number): Rung {
  if (price < rent) return { favours: 0, next: rent, climb: Math.max(0, price) / rent, biscuits: price < rent / 2 ? 1 : 0.5 }
  const doublings = Math.floor(Math.log2(price / rent))
  const reached = rent * 2 ** doublings
  return { favours: doublings + 1, next: reached * 2, climb: Math.min(1, price / reached - 1), biscuits: 0 }
}

export interface Ladder {
  readonly view: Container
  /** It is so now. Without a rent there is no ladder. */
  set(price: number, rent: number): void
  /** The price is on its way: hooks that are passed snap and send their bead along the cord. */
  pass(price: number): void
  forecast(price: number | null): void
  /** Takes the beads off and says where they hung, from left to right. */
  strip(): Point[]
}

/** Up to this many beads hang side by side; more are one bead and a number. */
const most = 4
const beadStep = 17.5

/**
 * The cord under the price tag. What the price would bring now sits at its left end, the next hook with its amount at the
 * right, and the price climbs from one to the other. What has been reached slides over to the left. 0, 0 is the middle.
 */
export function createLadder({ motion, random }: Kit, width: number, reached: (rung: Rung) => void): Ladder {
  const view = new Container()
  const cord = view.addChild(new Graphics())
  const paid = plate('[tick] paid', ['#4fae55', '#1c6638'], colours.bone)
  const whole = plate('−[biscuit]', ['#8a5a4a', '#50302c'], '#ffdca8')
  const half = plate('−[biscuit-half]', ['#8a5a4a', '#50302c'], '#ffdca8')
  /** The rung on the way to the rent: from here on only half a biscuit is lost. */
  const halfway = plate('[biscuit-half]', 'bone', '#8a4a20')
  view.addChild(halfway, whole, half)
  const pack = view.addChild(new Container())
  const hook = view.addChild(new Container())
  const ghostKnob = view.addChild(hide(sets.knob!.art))
  const knob = view.addChild(hide(sets.knob!.art))
  ghostKnob.alpha = 0.55
  view.addChild(paid)
  let beads: Container[] = []
  let count: Label | undefined
  let hookWidth = 0
  let hookFor = ''
  let rent = 0
  let now: Rung = rungOf(0, 1)
  let ahead: Rung | null = null
  let time = random() * 10

  const hang = (x: number): number => 7 * (1 - (2 * x / width) ** 2)
  const onCord = <T extends Container>(piece: T, x: number): T => {
    piece.position.set(x, hang(x))
    return piece
  }

  const left = -width / 2
  const firstBead = left + paid.plateWidth + 13
  const beadAt = (i: number): number => firstBead + Math.min(i, most - 1) * beadStep
  const written = (favours: number): boolean => favours > most

  /** Where the way to the next hook begins and ends. */
  function way(): [number, number] {
    const shown = now.favours && Math.max(now.favours, ahead?.favours ?? 0)
    const start = shown === 0 ? left + (now.biscuits === 1 ? whole : half).plateWidth + 9 : written(shown) ? firstBead + 18 + (count?.textWidth ?? 14) : beadAt(shown - 1) + 18
    return [start, width / 2 - hookWidth - 12]
  }

  function drawHook(): void {
    const open = now.favours === 0
    const text = open ? `rent ${money(now.next)}` : `[favour] ${money(now.next)}`
    const lit = (ahead?.favours ?? 0) > now.favours
    if (text + String(lit) === hookFor) return
    hookFor = text + String(lit)
    for (const old of hook.removeChildren()) old.destroy({ children: true })
    const made = hook.addChild(open ? plate(text, 'bone', '#8c1436', lit) : plate(text, ['#3c49ad', '#23245f'], colours.bone, lit))
    hookWidth = made.plateWidth
    onCord(hook, width / 2 - hookWidth / 2)
  }

  function drawPack(): void {
    const { favours } = now
    // Beads that would come are shown among others; before the rent is paid, the notch says enough.
    const later = favours ? ahead?.favours ?? favours : 0
    const many = written(Math.max(favours, later))
    const wanted = many ? 1 : Math.max(favours, later)
    while (beads.length > wanted) beads.pop()!.destroy({ children: true })
    while (beads.length < wanted) beads.push(onCord(pack.addChild(hide(sets.eyebead!.art)), beadAt(beads.length)))
    beads.forEach((bead, i) => { bead.alpha = many || i < Math.min(favours, later) ? 1 : 0.62 })
    count?.destroy({ children: true })
    count = undefined
    if (!many) return
    const change = later - favours
    count = pack.addChild(new Label(`${favours}${change ? ` ${change > 0 ? '+' : '−'}${Math.abs(change)}` : ''}`, 'name', { size: 20, anchor: [0, 0.5], outline: 3.4 }))
    count.position.set(firstBead + 13, hang(firstBead) + 1)
  }

  function drawCord(): void {
    const [start, end] = way()
    const at = (climb: number): number => start + (end - start) * climb
    const here = at(now.climb)
    const stretch = (from: number, to: number, thick: number, color: string): void => {
      cord.moveTo(from, hang(from))
      for (let i = 1; i <= 8; i++) cord.lineTo(from + ((to - from) * i) / 8, hang(from + ((to - from) * i) / 8))
      cord.stroke({ width: thick, color, cap: 'round' })
    }
    cord.clear()
    stretch(left, width / 2, 6.5, colours.ink)
    stretch(left, width / 2, 2.6, '#b98a5e')
    stretch(start, here, 3.4, colours.saffron)
    onCord(knob, here)
    onCord(halfway, at(0.5))
    halfway.visible = now.biscuits === 1 && !ahead?.favours
    ghostKnob.visible = false
    if (!ahead) return
    const there = ahead.favours > now.favours ? end : ahead.favours < now.favours ? start : at(ahead.climb)
    if (Math.abs(there - here) < 1) return
    ghostKnob.visible = true
    onCord(ghostKnob, there)
    stretch(here, there, 3.4, there > here ? '#ffe9a8' : '#8d7b8c')
  }

  function draw(): void {
    view.visible = rent > 0
    if (!rent) return
    for (const [piece, biscuits] of [[whole, 1], [half, 0.5], [paid, 0]] as const) {
      piece.visible = now.biscuits === biscuits
      onCord(piece, left + piece.plateWidth / 2)
    }
    drawHook()
    drawPack()
    drawCord()
  }

  /** Lets a piece slide to where it stands from somewhere else on the cord. */
  function slide(piece: Container, from: number, ms: number): void {
    const { x, y } = piece
    onCord(piece, from)
    void motion.to(piece, { x, y }, ms)
  }

  /** The rent is paid: everybody has a moment to read it before it takes its place. */
  function proclaim(): void {
    const { x, y } = paid
    const middle = width / 2 - hookWidth - paid.plateWidth * 0.8
    void motion.sequence(
      () => {
        onCord(paid, middle)
        paid.scale.set(0.6)
        return motion.to(paid.scale, { x: 1.5, y: 1.5 }, 200, 'bump')
      },
      () => motion.wait(160),
      () => motion.parallel(motion.to(paid, { x, y }, 300, 'inOut'), motion.to(paid.scale, { x: 1, y: 1 }, 300)),
    )
  }

  /** What was reached slides to the left; the next hook drops in from the right. */
  function snap(before: Rung, middle: number): void {
    if (!now.favours) slide(half, middle, 320)
    else {
      if (!before.favours) proclaim()
      const bead = beads.at(-1)
      if (bead) slide(bead, hook.x, 260)
      hook.scale.set(1.35)
      void motion.to(hook.scale, { x: 1, y: 1 }, 260, 'bump')
    }
    reached(now)
  }

  function move(price: number, loud: boolean): void {
    const before = now
    const middle = halfway.x
    now = rungOf(price, rent || 1)
    draw()
    if (loud && rent && (now.favours > before.favours || now.biscuits < before.biscuits)) snap(before, middle)
  }

  /** What the forecast would reach, or lose, cannot keep still. */
  motion.each((ms) => {
    time += ms / 1000
    const tremble = Math.sin(time * 26)
    const change = ahead ? ahead.favours - now.favours : 0
    const crumbs = ahead ? ahead.biscuits - now.biscuits : 0
    hook.rotation = change > 0 ? tremble * 0.045 : 0
    halfway.rotation = crumbs < 0 ? tremble * 0.12 : 0
    for (const piece of [half, paid]) piece.rotation = crumbs > 0 ? tremble * 0.06 : 0
    beads.forEach((bead, i) => { bead.rotation = change && i >= Math.min(now.favours, ahead!.favours) ? tremble * 0.12 : 0 })
  })

  return {
    view,
    set(price, wanted) {
      rent = wanted
      ahead = null
      pack.visible = true
      move(price, false)
    },
    pass: (price) => move(price, true),
    forecast(price) {
      ahead = price === null || !rent ? null : rungOf(price, rent)
      if (rent) draw()
    },
    strip() {
      const spots = beads.map(({ x, y }) => ({ x, y }))
      pack.visible = false
      return spots
    },
  }
}

const hides = new Map<string, Art>()

class Plate extends Container {
  plateWidth = 0
}

/** Words on a small plate; plates of nearly the same width share their hide. */
function plate(text: string, dye: Dye, fill: string, lit = false): Plate {
  const words = new Label(text, 'strong', { size: text.includes('biscuit') ? 23 : 19, fill, anchor: [0.5, 0.5] })
  const width = Math.ceil((words.textWidth + 16) / 6) * 6
  const key = `${width} ${String(dye)}`
  const art = hides.get(key) ?? cordPlate(width, dye)
  hides.set(key, art)
  const made = new Plate({ children: [hide(art, lit), words] })
  made.plateWidth = width
  return made
}
