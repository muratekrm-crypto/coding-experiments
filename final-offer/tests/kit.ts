import { act, clone, legal, newRun, priceOf, register, startHaggle } from '../src/core/index.ts'
import type { Action, Card, CustomerDef, GameEvent, GoodsDef, Haggle, Marks, RunState, TrickDef } from '../src/core/index.ts'
import { plainHand } from '../src/core/hooks.ts'
import { printed } from '../src/core/price.ts'

/** Somebody who never does anything, goods worth 100, and a trick that only passes the time: a table without surprises. */
export const nobody: CustomerDef = {
  id: 'nobody', name: 'Nobody', day: 0, habit: { line: '', text: '' }, moves: [{ sign: 'rest', do() {} }],
  soft: { line: '', text: '', goal: 0 }, gift: { line: '', text: '', rule: {} },
}
export const thing: GoodsDef = { id: 'thing', name: 'Thing', day: 0, worth: 100, twist: { line: '', text: '' } }
export const nod: TrickDef = { id: 'nod', name: 'Nod', set: 'test', type: 'SCHEME', rarity: 'C', line: '', text: '', play() {} }
register({ customers: { nobody }, goods: { thing }, tricks: { nod } })

/** Tricks are written `silly`, or `silly+red` with a ribbon. */
export interface Table {
  cust?: string
  goods?: string
  day?: number
  slot?: number
  seed?: number
  keeper?: string
  seasons?: string[]
  stools?: string[]
  favours?: number
  biscuits?: number
  /** From left to right. */
  hand?: string[]
  /** The next one first. Eight nods if nothing is said. */
  pile?: string[]
  discard?: string[]
  tile?: number
  /** Tiles they have passed since they were at the counter; all up to `tile` if nothing is said. */
  passed?: number[]
  strings?: number[]
  string?: number
  bead?: number
  coins?: number
  mult?: number
  rent?: number
  glasses?: number
  empties?: number
  onlookers?: number
  extras?: number
  reach?: number
  marks?: Partial<Marks>
  /** Tricks played so far, so that you may take their hand at once. */
  played?: number
}

type Pattern = { e: GameEvent['e'] } & Record<string, unknown>

export function table(setup: Table = {}) {
  const hand = setup.hand ?? []
  const pile = setup.pile ?? Array<string>(8).fill('nod')
  const discard = setup.discard ?? []
  let events: GameEvent[] = []
  const emit = (event: GameEvent): void => { events.push(event) }

  const run = newRun({
    seed: setup.seed ?? 1, day: setup.day ?? 0, slot: setup.slot ?? 0, favours: setup.favours ?? 0, biscuits: setup.biscuits ?? 3,
    ...(setup.keeper && { keeper: setup.keeper }), seasons: setup.seasons ?? [], stools: setup.stools ?? [],
    deck: [...hand, ...pile, ...discard].map((name) => {
      const [id = '', ribbon] = name.split('+')
      return ribbon ? { id, ribbon } : { id }
    }),
    queue: [],
  })
  startHaggle(run, setup.cust ?? 'nobody', setup.goods ?? 'thing', emit)
  arrange(run.haggle!, setup, hand.length, pile.length)
  let before = priceOf(run.haggle!)

  const find = (name: string, among: number[]): Card => {
    const [id, ribbon] = name.split('+')
    const card = among.map((uid) => run.haggle!.cards[uid]!).find((c) => c.id === id && (ribbon === undefined || c.ribbon === ribbon))
    if (!card) throw new Error(`no "${name}" there`)
    return card
  }

  const t = {
    run,
    get s(): Haggle { return run.haggle! },
    get price() { return priceOf(run.haggle!) },
    get tile() { return run.haggle!.tile },
    /** What the last action changed the price by. */
    get gain() { return priceOf(run.haggle!) - before },
    get phase() { return run.haggle!.phase },
    /** What the last action told, or the start if there was none. */
    get events() { return events },
    get hand() { return ids(run.haggle!, 'hand') },
    get pile() { return ids(run.haggle!, 'pile').reverse() },
    get discard() { return ids(run.haggle!, 'discard') },
    get gone() { return ids(run.haggle!, 'gone') },
    get numbers() { return run.haggle!.runner.map((tile) => (tile.here ? tile.x : 0)) },

    act(action: Action) {
      events = []
      before = priceOf(run.haggle!)
      act(run, action, emit)
      return t
    },
    /** Plays tricks one after the other. `pick`: options, or names of tricks in the hand. */
    play(name: string, ...pick: (number | string)[]) {
      const { uid } = find(name, run.haggle!.hand)
      const picked = pick.map((p) => (typeof p === 'number' ? p : find(p, run.haggle!.hand.filter((other) => other !== uid)).uid))
      return t.act(picked.length ? { a: 'play', uid, pick: picked } : { a: 'play', uid })
    },
    swallow(name: string) { return t.act({ a: 'swallow', uid: find(name, run.haggle!.hand).uid }) },
    take(name: string) { return t.act({ a: 'take', uid: find(name, run.haggle!.pile.toReversed()).uid }) },
    takeHand() { return t.act({ a: 'hand' }) },
    shake() { return t.act({ a: 'shake' }) },
    sold() { return t.act({ a: 'sold' }) },
    half() { return t.act({ a: 'call', for: 'half' }) },
    full() { return t.act({ a: 'call', for: 'full' }) },

    /** Puts tricks of the pile on top, the next one first. */
    stack(...names: string[]) {
      const { pile } = run.haggle!
      for (const name of names.toReversed()) {
        const { uid } = find(name, pile)
        pile.push(pile.splice(pile.indexOf(uid), 1)[0]!)
      }
      return t
    },
    /** The coin number a trick in the hand shows now. */
    printed(name: string, number = 'add') {
      const copy = clone(run)
      const card = copy.haggle!.cards[find(name, run.haggle!.hand).uid]!
      const h = plainHand(copy, undefined).forTrick(card, [])
      return printed(h, h.n(number))
    },
    /** Everything of the last action that fits, or the first of it. */
    all(e: GameEvent['e']) { return events.filter((event) => event.e === e) as Pattern[] },
    saw(pattern: Pattern) { return events.some((event) => Object.entries(pattern).every(([key, value]) => same((event as Pattern)[key], value))) },
    /** The names of the events, in order. */
    get story() { return events.map((event) => event.e) },
    legal: () => legal(run),
    may: (a: Action['a']) => legal(run).some((action) => action.a === a),
    fork: () => clone(run),
  }
  return t
}

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

const ids = (s: Haggle, place: 'hand' | 'pile' | 'discard' | 'gone'): string[] => s[place].map((uid) => s.cards[uid]!.id)

/** Puts everything where the setup says; what rules brought at the start lies under the pile. */
function arrange(s: Haggle, setup: Table, hand: number, pile: number): void {
  const uids = s.cards.map((card) => card.uid)
  const own = hand + pile + (setup.discard?.length ?? 0)
  s.hand = uids.slice(0, hand)
  // A rule may have thrown something away while the first hand was dealt.
  s.gone = s.gone.filter((uid) => uid >= hand + pile + (setup.discard?.length ?? 0))
  s.pile = [...uids.slice(own).filter((uid) => !s.gone.includes(uid)), ...uids.slice(hand, hand + pile).reverse()]
  s.discard = uids.slice(hand + pile, own)
  const { tile, passed, marks, rent, strings, string, bead, coins, mult, glasses, empties, onlookers, extras, reach } = setup
  Object.assign(s, defined({ tile, rent, strings, string, bead, coins, mult, glasses, empties, onlookers, extras, reach }))
  Object.assign(s.marks, marks)
  s.all.played = setup.played ?? 0
  if (tile === undefined && !passed) return
  s.runner.forEach((t, i) => { t.passed = passed ? passed.includes(i) : i <= s.tile })
  s.carried = 0
  s.runner.forEach((t, i) => { if (t.here && t.passed && t.x > (s.runner[s.carried]?.here ? s.runner[s.carried]!.x : 0)) s.carried = i })
}

const defined = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

export type { RunState }
