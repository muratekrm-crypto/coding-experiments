import { Container } from 'pixi.js'
import { colours, Counter, sign, type Motion, type Motions, type TextLook } from './engine/index.ts'

/** Each unit is a thousand of the one before; the first is a million coins. */
const units = [
  { id: 'sack', one: 'sack', many: 'sacks' },
  { id: 'cart', one: 'cart', many: 'carts' },
  { id: 'ship', one: 'ship', many: 'ships' },
  { id: 'palace', one: 'palace', many: 'palaces' },
  { id: 'bazaar', one: 'bazaar', many: 'bazaars' },
  { id: 'moon', one: 'moon', many: 'moons' },
] as const

/** More than anybody can write down: a million moons. */
const everything = 1e27
const million = 1e6

/** An amount cut into what is written: figures, and the unit they count, if they count more than coins. */
interface Written { figures: string; unit?: (typeof units)[number] }

/**
 * Four figures and a unit from a million on. The rest is cut off, never rounded up: a price must not look as if it had
 * reached the rent when it has not. `steady` keeps zeros at the end, so that a rolling number keeps its width.
 */
function write(value: number, steady = false): Written {
  const whole = Math.max(0, Math.round(value))
  if (whole < million) return { figures: whole.toLocaleString('en-GB') }
  if (!(whole < everything)) return { figures: 'everything' }
  let index = 0
  while (index < units.length - 1 && whole >= million * 1000 ** (index + 1)) index++
  // 4.35e6 / 1e6 * 1000 can be a hair below 4350.
  const thousandths = Math.floor((whole / (million * 1000 ** index)) * 1000 * (1 + 1e-12))
  const count = thousandths / 1000
  if (count >= 1000) return { figures: Math.floor(count).toLocaleString('en-GB'), unit: units[index]! }
  const places = 3 - Math.floor(Math.log10(count))
  const cut = Math.floor(thousandths / 10 ** (3 - places)) / 10 ** places
  return { figures: steady ? cut.toFixed(places) : String(cut), unit: units[index]! }
}

/** For a `Label`: `1,376`, `1.253 [sack]`, `everything`. */
export function money(value: number): string {
  const { figures, unit } = write(value)
  return unit ? `${figures} [${unit.id}]` : figures
}

/** For sentences: `1,376`, `1.253 sacks`, `one sack`, `everything`. */
export function moneyWords(value: number): string {
  const { figures, unit } = write(value)
  if (!unit) return figures
  return figures === '1' ? `one ${unit.one}` : `${figures} ${unit.many}`
}

/** `+60`, `−1,376`, for a change. */
export function moneyChange(by: number): string {
  return `${by < 0 ? '−' : '+'}${money(Math.abs(by))}`
}

/** How many times its worth: `1.4`, `12`, `3,400`. */
export function times(ratio: number): string {
  if (ratio >= 1e6) return moneyWords(ratio)
  return ratio >= 10 ? Math.floor(ratio).toLocaleString('en-GB') : String(Math.floor(ratio * 10 + 1e-6) / 10)
}

export interface AmountOptions {
  look?: TextLook
  size?: number
  fill?: string
  outline?: number
  edge?: string
  value?: number
  /** Widest it may get; longer amounts are written smaller. */
  room?: number
  /** Which point sits on x, y, across; it always stands in the middle of its line. */
  anchor?: number
}

/** An amount of money that rolls. The unit is a cut sign beside it. */
export class Amount extends Container {
  readonly #counter: Counter
  readonly #options: Required<Pick<AmountOptions, 'size' | 'fill' | 'outline' | 'room' | 'anchor'>>
  #unit: Container | undefined
  #unitId = ''
  #steady = false
  #full = 0
  #rolling: object | undefined

  constructor({ look = 'price', size = 60, fill = colours.bone, outline = 0, edge, value = 0, room = Infinity, anchor = 0.5 }: AmountOptions = {}) {
    super()
    this.#options = { size, fill, outline, room, anchor }
    this.#counter = this.addChild(new Counter({
      look, size, fill, outline, value, anchor: [0, 0.5], ...(edge && { edge }),
      format: (shown) => write(shown, this.#steady).figures,
    }))
    this.#arrange(value)
  }

  /** The amount it stands for, or rolls to. */
  get value(): number { return this.#counter.value }
  set value(value: number) {
    this.#steady = false
    this.#counter.value = value
    this.#arrange(value)
  }

  /** On the stage, unit included. */
  get textWidth(): number { return this.#full * this.scale.x }

  /** `each` hears every amount on the way, the last one included. */
  roll(motions: Motions, value: number, ms = 450, each?: (shown: number) => void): Motion {
    this.#steady = true
    const rolling = this.#counter.roll(motions, value, ms)
    const own = {}
    this.#rolling = own
    return motions.parallel(rolling, motions.tween(ms, (t) => {
      if (this.#rolling !== own) return
      if (t === 1) this.value = value
      else this.#arrange(this.#counter.shown)
      each?.(this.#counter.shown)
    }))
  }

  #arrange(shown: number): void {
    const { size, fill, outline, room, anchor } = this.#options
    const { unit } = write(shown)
    if ((unit?.id ?? '') !== this.#unitId) {
      this.#unit?.destroy({ children: true })
      this.#unitId = unit?.id ?? ''
      this.#unit = unit && this.addChild(sign(unit.id, size * 0.9, fill, outline))
    }
    const numbers = this.#counter.textWidth
    const beside = this.#unit ? size * 1.15 : 0
    this.#full = numbers + beside
    this.scale.set(Math.min(1, room / this.#full))
    this.#counter.x = -this.#full * anchor
    if (this.#unit) this.#unit.x = this.#counter.x + numbers + beside / 2 + size * 0.03
  }
}
