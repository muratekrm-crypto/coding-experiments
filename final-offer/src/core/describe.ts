import { clone } from './clone.ts'
import { typesOf } from './cards.ts'
import type { Num, TrickDef, Words } from './defs.ts'
import type { Hand } from './hand.ts'
import { plainHand } from './hooks.ts'
import { stronger, valueOf } from './numbers.ts'
import { ALL_LEFT, countTimes, lay, playing } from './play.ts'
import { inflation, printed } from './price.ts'
import { ribbonDef, trickDef } from './registry.ts'
import type { RunState, TrickType } from './types.ts'
import { bentSteps } from './walk.ts'

/** Writes coins; whole coins come in. The view brings it. */
export type Money = (coins: number) => string

/** The words of a trick with the numbers of this moment in them. */
export interface Described {
  line: string
  text: string
  /** Cut signs for the corner: `[quick]`, `[bead] 2`, `[once]`, `[copy]`, `[grows] 2`, `[again] 2`. */
  badges: string[]
  /** What it counts as: its own type, the Mirror Maker's, all three with Patchwork. */
  types: readonly TrickType[]
}

/** What a template can ask about a number. */
interface Numbers {
  /** Is there a table to count on? */
  table: boolean
  strength: number
  get(name: string): Num
  /** The value now; undefined if something is counted and there is no table to count on. */
  value(num: Num): number | undefined
  /** The price that so many of Monday's coins bring; `part` leaves out what joins in only once, such as onlookers. */
  coins(n: number, part: boolean): number
  factor(num: Num): number | undefined
  /** One of the factors in "×1.15 for each", or of the shares in "+10% for each". */
  oneFactor(num: Num): number
  /** Steps and other whole things. */
  count(n: number, name: string): number
}

/** `+{add}` coins, `×{mul}` and `+{mul}%` factors, `{back}` anything counted; `.each`, `.base`, `.grow` and `.then` are parts of a number. */
const slot = /(\+|×)?\{(\w+)(?:\.(each|base|grow|then))?\}(%)?/g
/** What only makes sense at a table: `(now +60)`. */
const nowOnly = / ?\(now[^()]*\)/g
/** `{beads} more bead(s)`: one bead, two beads; `{glasses} glass(es)`. */
const plural = /(\d[\d,.]*)([^\d.]*?)\((e?s)\)/g
const hasCoins = /\+\{\w+\}(?!%)/

/** This trick at this table, as if it were played now. */
export function describe(run: RunState, uid: number, money: Money): Described {
  const h = plainHand(clone(run), undefined)
  const card = h.s.cards[uid]!
  const def = trickDef(card.id)
  const t = lay(h, uid, [])
  const p = playing(h.s, card)
  countTimes(t, p)
  const beads = h.s.takes < ALL_LEFT ? h.s.takes : Math.max(1, h.beadsLeft)
  return {
    ...words(def, card.ribbon, (by) => atTable(by ? t.as(by, { ...t.now!, crowd: !hasCoins.test(def.text) }) : t), money),
    badges: [
      ...beadBadge(beads), ...onceBadge(def, card.ribbon),
      ...(card.copy ? ['[copy]'] : []), ...growBadge(def, card.grown), ...(p.times > 1 ? [`[again] ${p.times}`] : []),
    ],
    types: typesOf(card),
  }
}

/** A trick where there is no table to count on: in an offer, at the market, in the album. */
export function describeTrick(id: string, on: { ribbon?: string; day?: number; also?: TrickType }, money: Money): Described {
  const def = trickDef(id)
  const { ribbon = '', day = 0, also = '' } = on
  const tied = ribbon ? ribbonDef(ribbon) : undefined
  return {
    ...words(def, ribbon, (by) => atHome(by ? tied!.n : def.n, by || id, day, tied?.strength ?? 1), money),
    badges: [
      ...beadBadge(def.quick || tied?.quick ? 0 : def.beads === 'string' ? 1 : (def.beads ?? 1)), ...onceBadge(def, ribbon), ...growBadge(def, 0),
    ],
    types: typesOf({ uid: 0, id, ribbon, also, deck: 0, copy: false, grown: 0 }),
  }
}

/**
 * The words of a habit, a gift or a twist. A coin number stands in them as Monday's coins: `+{30}`.
 * Without a run, or with nobody at the table, it is Monday's or this day's.
 */
export function describeWords(run: RunState | null, { line, text }: Words, money: Money): Words {
  const numbers = run?.haggle ? atTable(plainHand(run, undefined)) : atHome({}, '', run?.day ?? 0, 1)
  return { line: fill(line, numbers, money), text: fill(text, numbers, money) }
}

/** `numbers` of the trick itself, or of what speaks as `ribbon:…`. */
function words(def: TrickDef, ribbon: string, numbers: (by: string) => Numbers, money: Money): Words {
  const own = numbers('')
  const tail = ribbon ? ` ${fill(ribbonDef(ribbon).text, numbers(`ribbon:${ribbon}`), money)}` : ''
  return { line: fill(def.line, own, money), text: fill(def.text, own, money) + tail }
}

/** The numbers of a trick at a table. Everything comes from the functions that change the price and move the feet. */
function atTable(t: Hand): Numbers {
  const strength = t.now?.strength ?? 1
  const step = { back: 1, closer: -1 } as const
  return {
    table: true,
    strength,
    get: (name) => t.numbered(name),
    value: (num) => valueOf(num, t.now?.card.grown ?? 0, t),
    coins: (n, part) => printed(t, n) - (part ? printed(t, 0) : 0),
    factor: (num) => t.factor(num),
    oneFactor: (num) => stronger(eachFactor(num), strength),
    count(n, name) {
      const whole = t.whole(n)
      return name in step && whole > 0 ? Math.max(0, bentSteps(t, whole, step[name as keyof typeof step], 'trick').n) : whole
    },
  }
}

/** The same numbers with nobody at the table. */
function atHome(n: Record<string, Num> | undefined, whose: string, day: number, strength: number): Numbers {
  const known = (num: Num): number | undefined => (typeof num === 'number' ? num : num.per ? undefined : (num.base ?? 0))
  return {
    table: false,
    strength,
    get(name) {
      const num = n?.[name]
      if (num === undefined) throw new Error(`${whose} has no number "${name}"`)
      return num
    },
    value: known,
    coins: (coins) => coins * strength * inflation(day),
    factor(num) {
      const x = known(num)
      return x === undefined ? undefined : stronger(x, strength)
    },
    oneFactor: (num) => stronger(eachFactor(num), strength),
    count: (count) => Math.ceil(count * strength),
  }
}

/** "×1.15 for each" is a factor by itself, "+10% for each" a share that is added. */
const eachFactor = (num: Num): number => (typeof num === 'number' ? num : num.pow ? (num.each ?? 1) : 1 + (num.each ?? 0))

function fill(template: string, numbers: Numbers, money: Money): string {
  const said = numbers.table ? template : template.replace(nowOnly, '')
  return said.replace(slot, (_, kind: string | undefined, name: string, part: Part | undefined, percent: string | undefined) => {
    // A number that is typed in: coins of a rule, which has no names for its numbers.
    const num: Num = /^\d/.test(name) ? Number(name) : numbers.get(name)
    if (kind === '×' || percent) return factorText(numbers, num, part, percent !== undefined)
    // Only the whole is rounded: a part of it may be half a step.
    const write = (n: number, one: boolean): string => {
      if (kind) return `+${money(Math.round(numbers.coins(n, one)))}`
      return one ? short(n * numbers.strength) : `${numbers.count(n, name)}`
    }
    if (part) return write(partOf(num, part), true)
    const value = numbers.value(num)
    if (value !== undefined) return write(value, false)
    // Nothing to count on: +25 × [glass], [closer] 1 + [doubt].
    const { base = 0, each = 0, sign } = counted(num)
    const many = !kind && each * numbers.strength === 1 ? `[${sign}]` : `${write(each, true)} × [${sign}]`
    return base ? `${write(base, true)} ${kind ? many.replace('+', '+ ') : `+ ${many}`}` : many
  }).replace(plural, (_, n: string, thing: string, s: string) => `${n}${thing}${n === '1' ? '' : s}`)
}

type Part = 'each' | 'base' | 'grow' | 'then'
const counted = (num: Num): Exclude<Num, number> => (typeof num === 'number' ? { base: num } : num)
const partOf = (num: Num, part: Part): number => counted(num)[part] ?? 0

function factorText(numbers: Numbers, num: Num, part: Part | undefined, percent: boolean): string {
  if (part === 'grow') return `+${short(partOf(num, part) * (percent ? 100 : 1))}${percent ? '%' : ''}`
  if (part) return factor(numbers.oneFactor(num), percent)
  const now = numbers.factor(num)
  if (now !== undefined) return factor(now, percent)
  const { pow, sign } = counted(num)
  return pow ? `${factor(numbers.oneFactor(num), false)} each [${sign}]` : `${factor(numbers.oneFactor(num), true)} × [${sign}]`
}

/** ×1.4 and −20%; as a percentage +40% and −20%. */
function factor(x: number, percent: boolean): string {
  if (x < 1) return `−${short((1 - x) * 100)}%`
  return percent ? `+${short((x - 1) * 100)}%` : `×${short(x)}`
}

const short = (x: number): string => `${Math.round(x * 100) / 100}`

const beadBadge = (beads: number): string[] => (beads === 1 ? [] : [beads ? `[bead] ${beads}` : '[quick]'])
const onceBadge = (def: TrickDef, ribbon: string): string[] => (def.once || def.junk || (ribbon && ribbonDef(ribbon).once) ? ['[once]'] : [])

function growBadge({ n }: TrickDef, grown: number): string[] {
  if (!n || !Object.values(n).some((num) => typeof num === 'object' && num.grow)) return []
  return [grown ? `[grows] ${grown}` : '[grows]']
}
