import { dice, roll } from './chance.ts'
import type { Rule } from './defs.ts'
import type { Emit } from './events.ts'
import { draw, drawRibbons, drawTricks } from './pool.ts'
import { ruleOf, trickDef } from './registry.ts'
import { BISCUIT_ROOM, DECK_LEAST } from './tune.ts'
import type { By, DeckCard, Mem, RunState, Stream, TrickType } from './types.ts'

/**
 * What can be done to the shop between two customers: by gifts, shopkeepers and seasons in the morning and in the
 * evening, and by whoever stands in the alley. The counterpart of `Hand`, and like it without any state of its own.
 */
export class Shop {
  readonly run: RunState
  readonly emit: Emit | undefined
  readonly by: By
  readonly stream: Stream

  constructor(run: RunState, emit: Emit | undefined, by: By, stream: Stream = 'night') {
    this.run = run
    this.emit = emit
    this.by = by
    this.stream = stream
  }

  /** Memory of this rule for the whole run, the same as at the table. */
  get keep(): Mem { return (this.run.mem[this.by] ??= {}) }
  /** The owner of a rule shows that it was them. */
  acts(): void { if (this.emit) this.emit({ e: 'rule', by: this.by }) }

  // ---- favours, biscuits, stools

  favours(n: number): void {
    const from = this.run.favours
    this.run.favours = Math.max(0, from + n)
    if (this.emit && this.run.favours !== from) this.emit({ e: 'favours', from, to: this.run.favours, by: this.by })
  }
  /** The plate has room for four; what does not fit is lost. Nobody but the landlord eats the last one. */
  biscuits(n: number): void {
    const from = this.run.biscuits
    this.run.biscuits = Math.min(BISCUIT_ROOM, Math.max(Math.min(from, 1), from + n))
    if (this.emit && this.run.biscuits !== from) this.emit({ e: 'biscuits', from, to: this.run.biscuits, by: this.by })
  }
  /** One more stool, for good. */
  room(n = 1): void {
    const from = this.run.stoolRoom
    this.run.stoolRoom += n
    if (this.emit) this.emit({ e: 'room', from, to: this.run.stoolRoom, by: this.by })
  }

  // ---- the deck

  /** A new trick for the deck. */
  learn(id: string, ribbon = ''): DeckCard {
    const { run } = this
    const card: DeckCard = { uid: run.nextUid++, id: trickDef(id).id, ...(ribbon && { ribbon }) }
    run.deck = [...run.deck, card]
    if (run.week && !trickDef(id).junk) run.week.learned = [...run.week.learned, id]
    if (this.emit) this.emit({ e: 'learn', uid: card.uid, id, ribbon, by: this.by })
    return card
  }
  /** Takes a trick out of the deck. The last few stay, and so does the shopkeeper's own. */
  forget(uid: number): void {
    const { run } = this
    const card = this.card(uid)
    if (!card || !mayForget(card) || run.deck.length <= DECK_LEAST) return
    run.deck = run.deck.filter((other) => other !== card)
    if (run.week && !trickDef(card.id).junk) run.week.forgotten = [...run.week.forgotten, card.id]
    if (this.emit) this.emit({ e: 'forget', uid, id: card.id, by: this.by })
  }
  /** Ties a ribbon to a trick; an empty name takes it off. */
  tie(uid: number, ribbon: string): void {
    const { ribbon: _, ...plain } = this.card(uid)!
    this.replace(ribbon ? { ...plain, ribbon } : plain)
    if (this.emit) this.emit({ e: 'tie', uid, id: plain.id, ribbon, by: this.by })
  }
  /** From now on a trick counts as another type as well. */
  also(uid: number, type: TrickType): void {
    const card = { ...this.card(uid)!, also: type }
    this.replace(card)
    if (this.emit) this.emit({ e: 'also', uid, id: card.id, type, by: this.by })
  }
  card(uid: number): DeckCard | undefined { return this.run.deck.find((card) => card.uid === uid) }
  private replace(card: DeckCard): void { this.run.deck = this.run.deck.map((other) => (other.uid === card.uid ? card : other)) }

  /** Puts so many tricks on the table to choose one from, or to leave them for a favour. */
  offer(n: number, least: 'C' | 'U' | 'R' = 'C'): void {
    const week = this.run.week!
    this.run.phase = 'offer'
    week.tricks = drawTricks(this.run, this.stream, Array<typeof least>(n).fill(least), week.tricks)
    if (this.emit) this.emit({ e: 'offer', tricks: week.tricks, n: week.spent })
  }

  // ---- chance

  /** One of a list, any one. */
  any<T>(list: readonly T[]): T | undefined { return draw(this.run, this.stream, list) }
  /** Any trick of the base set and the four signs, at least so rare. */
  trick(least: 'C' | 'U' | 'R' = 'C'): string | undefined { return drawTricks(this.run, this.stream, [least])[0] }
  ribbon(): string | undefined { return drawRibbons(this.run, this.stream, 1)[0] }
  /** A whole number from 0 up to n − 1. Everybody sees it fall. */
  dice(n: number): number {
    const got = dice(this.run, this.stream, n)
    if (this.emit) this.emit({ e: 'dice', n, got, by: this.by })
    return got
  }
  chance(p: number): boolean {
    const yes = roll(this.run, this.stream) < p
    if (this.emit) this.emit({ e: 'dice', n: 0, got: yes ? 1 : 0, by: this.by })
    return yes
  }
}

/** The signature trick is who the shopkeeper is. */
export const mayForget = (card: DeckCard): boolean => trickDef(card.id).rarity !== 'S'

/** Everybody who bends rules between the haggles, in the order of rules.md 9. */
export function household(run: RunState): By[] {
  return [
    `keeper:${run.keeper}`, ...run.stools.map((id) => `gift:${id}`), ...run.seasons.map((id) => `season:${id}`), ...(run.week?.today ?? []),
  ].filter(ruleOf)
}

export function ask(run: RunState, emit: Emit | undefined, hook: 'begin' | 'morning' | 'evening'): void {
  for (const by of household(run)) ruleOf(by)![hook]?.(new Shop(run, emit, by))
}

/** A number that rules may change before anybody sees it. */
export function count(run: RunState, hook: 'door' | 'offer', n: number): number {
  return household(run).reduce((now, by) => (ruleOf(by) as Rule)[hook]?.(now, run) ?? now, n)
}

