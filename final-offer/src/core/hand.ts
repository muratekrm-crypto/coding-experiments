import { beadsLeft, growHand } from './beads.ts'
import { draught, flipTop, inHand, moveCard, newCard, newHand, reshuffle, typesOf } from './cards.ts'
import { dice, roll } from './chance.ts'
import { clone } from './clone.ts'
import type { Num, Rule } from './defs.ts'
import type { Emit, Pile, Place } from './events.ts'
import { autoPick, feet, lastPlayed, once } from './play.ts'
import { pile, refill } from './piles.ts'
import { add, change, inflation, multiply, priceOf, setCap, setPrice } from './price.ts'
import { customerDef, ribbonDef, ruleOf, trickDef } from './registry.ts'
import { lastTile, lengthen, runnerChanged, shiftNumbers, shuffleNumbers } from './runner.ts'
import type { Actor, By, Card, Haggle, Mem, Played, RunState, Stream, TrickType } from './types.ts'
import { moveOther, send, step } from './walk.ts'

/** The trick that is happening right now. Lives only as long as it happens. */
export interface Now {
  readonly card: Card
  readonly types: readonly TrickType[]
  readonly pick: readonly number[]
  /** Every number is this many times as strong: 0.5 at half strength. */
  readonly strength: number
  /** The part of it that does not come from the ribbon. */
  readonly power: number
  /** Steps back are left out. */
  readonly noBack: boolean
  /** Flipped in a handshake. */
  readonly flipped: boolean
  /** Only its steps happen, everything else is silent. */
  readonly feet: boolean
  /** Onlookers have not joined in yet. */
  crowd: boolean
}

const noRule: Rule = {}

/** What a number is worth when it has grown so often, with whatever is counted for it at this table. */
export function valueOf(num: Num, grown: number, t: Hand): number {
  if (typeof num === 'number') return num
  const { base = 0, each = 0, per, grow = 0, pow, when, then = 0 } = num
  if (when?.(t)) return then
  if (pow) return each ** per!(t)
  return base + (per ? each * per(t) : 0) + grow * grown
}

/** Twice as strong, ×1.4 is ×1.8; half as strong, ×1.2. */
export const stronger = (factor: number, strength: number): number => Math.max(0, 1 + (factor - 1) * strength)

/**
 * What tricks and rules can do, bound to a run and to somebody who does it. It holds no state of its own:
 * everything is in the run, so a copy of the run is a copy of everything.
 */
export class Hand {
  readonly run: RunState
  readonly s: Haggle
  readonly emit: Emit | undefined
  readonly actor: Actor
  readonly rule: Rule
  readonly now: Now | null
  readonly why: 'rule' | 'move'

  constructor(run: RunState, emit: Emit | undefined, actor: Actor, rule: Rule = noRule, now: Now | null = null, why: 'rule' | 'move' = 'rule') {
    this.run = run
    this.s = run.haggle!
    this.emit = emit
    this.actor = actor
    this.rule = rule
    this.now = now
    this.why = why
  }

  // ---- who speaks

  get by(): By { return this.actor.by }
  /** Memory of this rule for this customer. */
  get mem(): Mem { return this.actor.mem }
  /** Memory of this rule for the whole run. */
  get keep(): Mem { return (this.run.mem[this.by] ??= {}) }
  /** The same moment, but somebody or something else does it. */
  as(by: By, now: Now | null = null): Hand { return new Hand(this.run, this.emit, { by, mem: {}, until: 'haggle' }, noRule, now) }
  of(actor: Actor, why: 'rule' | 'move' = 'rule'): Hand { return new Hand(this.run, this.emit, actor, ruleOf(actor.by), null, why) }
  forTrick(card: Card, pick: readonly number[], strength = 1, noBack = false, flipped: '' | 'feet' | 'text' = ''): Hand {
    const now: Now = {
      card, pick, noBack, types: typesOf(card), flipped: flipped !== '', feet: flipped === 'feet', crowd: true,
      power: strength, strength: strength * ((card.ribbon && ribbonDef(card.ribbon).strength) || 1),
    }
    return new Hand(this.run, this.emit, { by: `trick:${card.id}`, mem: {}, until: 'haggle' }, noRule, now)
  }

  // ---- reading the table

  /** The haggle goes on: nobody is out of the door or dizzy. */
  get live(): boolean { return !this.s.out && !this.s.dizzy }
  get price(): number { return priceOf(this.s) }
  get tile(): number { return this.s.tile }
  get lastTile(): number { return lastTile(this.s) }
  /** They stand where nobody waits. */
  get onDoorstep(): boolean { return this.s.tile >= this.s.sill }
  get canReach(): boolean {
    const { s } = this
    const hand = customerDef(s.cust).two?.hand
    const at = hand === 'both' ? Math.max(s.tile, s.other) : hand === 'second' ? (s.who === 0 ? s.other : s.tile) : s.tile
    return at <= s.reach
  }
  get beadsLeft(): number { return beadsLeft(this) }
  /** The tricks in the hand, from left to right. */
  get hand(): Card[] { return inHand(this.s).map((uid) => this.s.cards[uid]!) }
  /** Tricks of this id that are not gone, wherever they are. */
  around(id: string): Card[] { return this.s.cards.filter((card) => card.id === id && !this.s.gone.includes(card.uid)) }
  /** How often this trick was played on this customer. */
  played(id: string): number { return this.s.history.filter((p) => p.id === id).length }
  /** Tricks played on this string, in order. */
  get onString(): Played[] { return this.s.history.filter((p) => p.string === this.s.string) }
  get history(): readonly Played[] { return this.s.history }
  /** The last trick that was played before this one; never one that repeats others. */
  last(type?: TrickType): Played | undefined { return lastPlayed(this.s, type && ((p) => p.types.includes(type))) }
  /** This trick is being played on this customer for the first time. */
  get first(): boolean { return this.s.history.filter((p) => p.uid === this.card.uid).length === 1 }
  get types(): readonly TrickType[] { return this.now?.types ?? [] }
  get card(): Card { return this.now!.card }
  /** What was chosen when the trick was played. */
  get pick(): readonly number[] { return this.now?.pick ?? [] }

  /** A number of this trick by its name, as it is now. Operations take the name directly. */
  n(name: string): number { return valueOf(this.numbered(name), this.card.grown, this) }
  /** The number as it is written in the data of the trick, or of its ribbon if that speaks. */
  numbered(name: string): Num {
    const { card } = this
    const num = (this.by.startsWith('ribbon:') ? ribbonDef(card.ribbon) : trickDef(card.id)).n?.[name]
    if (num === undefined) throw new Error(`${this.by} has no number "${name}"`)
    return num
  }
  private num(n: number | string): number { return typeof n === 'string' ? this.n(n) : n }
  private get strength(): number { return this.now?.strength ?? 1 }
  /** What a trick would do if it happened now, tried on a copy. */
  wouldBe(uid: number, pick: readonly number[] = []): { price: number; tile: number; out: boolean } {
    const h = new Hand(clone(this.run), undefined, this.actor)
    once(h, h.s.cards[uid]!, pick, { n: 1, of: 1 })
    return { price: h.price, tile: h.tile, out: h.s.out }
  }
  private times(x: number | string): number { return this.factor(typeof x === 'string' ? this.numbered(x) : x) }
  /** Whole things: steps, glasses, tricks. At half strength rounded up. */
  whole(n: number | string): number {
    const x = this.num(n) * this.strength
    return x < 0 ? Math.floor(x) : Math.ceil(x)
  }
  /** A factor as strong as it is now: ×1.4 is ×1.2 at half strength, and so is every single one of "×1.4 for each". */
  factor(num: Num): number {
    if (typeof num === 'object' && num.pow) return stronger(num.each ?? 1, this.strength) ** num.per!(this)
    return stronger(valueOf(num, this.now?.card.grown ?? 0, this), this.strength)
  }
  /** Nothing but steps happens now. */
  private get mute(): boolean { return !this.live || (this.now?.feet ?? false) }

  // ---- the price

  /** Adds coins: Monday's number, bent by the rules, times inflation and everything so far. */
  add(n: number | string): void { if (!this.mute) add(this, this.num(n)) }
  mul(x: number | string): void { if (!this.mute) multiply(this, this.times(x)) }
  set(price: number): void { if (!this.mute) setPrice(this, price) }
  /** Puts coins and multiplier back to what they were once. */
  putBack(coins: number, mult: number): void { if (!this.mute) change(this, coins, mult, 'set') }
  /** From now on the price cannot pass this. */
  cap(price: number): void { if (!this.mute) setCap(this, price) }
  /** Coins of today for coins of Monday. */
  today(n: number): number { return n * inflation(this.run.day) }
  /** In `setup`: the goods are worth so many times as much. */
  worth(x: number): void { this.s.worth *= x }

  // ---- their feet: these also happen when a trick is flipped

  back(n: number | string): void {
    if (this.live && !this.now?.noBack) step(this, this.whole(n), 1, this.now ? 'trick' : this.why)
  }
  closer(n: number | string): void { if (this.live) step(this, this.whole(n), -1, this.now ? 'trick' : this.why) }
  /** To a tile, from wherever they are. */
  go(tile: number): void { if (this.live) send(this, Math.max(0, Math.min(this.lastTile, tile)), this.now ? 'trick' : this.why) }
  home(): void { this.go(0) }
  /** Out of the door, and nobody stops them. */
  out(): void { if (!this.mute) send(this, this.lastTile + 1, this.now ? 'trick' : this.why) }
  /** They wait for one more trick on the doorstep. */
  wait(): void { if (!this.mute) this.s.waiting = false }
  /** Customers made of two: from now on the other one is moved. */
  turn(): void {
    const { s } = this
    const { tile } = s
    s.tile = s.other
    s.other = tile
    s.who = s.who ? 0 : 1
  }
  /** In a handshake: this shake pays so many times as much; every later one pays this much more. */
  pays(times: number | string): void { if (!this.mute && this.s.shook) this.s.shook.times *= this.times(times) }
  paysLater(more: number | string): void { if (!this.mute && this.s.shook) this.s.shook.later += this.num(more) * this.strength }
  /** The last call of this customer pays so many times as much, half price too. */
  callPays(times: number | string): void { if (!this.mute) this.s.lastPays *= this.times(times) }
  /** The one who is not being moved goes to a tile. */
  other(tile: number): void { if (!this.mute) moveOther(this, tile) }
  /** You can reach so many tiles farther with this customer. */
  reach(n: number | string = 1): void { if (!this.mute) this.s.reach += this.whole(n) }
  /** You take their hand as soon as this trick is over. */
  grab(): void { if (!this.mute) this.s.grab = true }

  // ---- the runner

  lengthen(): void { if (!this.mute) lengthen(this) }
  shift(by: number): void { if (!this.mute) shiftNumbers(this, by) }
  /** The numbers are dealt out anew, any one to any tile. */
  shuffleNumbers(): void { if (!this.mute) shuffleNumbers(this) }
  /** Changes numbers directly; what they carry is looked up again. */
  runner(change: (tiles: Haggle['runner']) => void): void {
    if (this.mute) return
    change(this.s.runner)
    runnerChanged(this)
  }

  // ---- what piles up

  /** Glasses, empties, onlookers, extras. Returns by how many it changed. */
  pile(what: Pile, n: number | string): number { return this.mute ? 0 : pile(this, what, this.whole(n)) }
  glasses(n: number | string): number { return this.pile('glasses', n) }
  onlookers(n: number | string): number { return this.pile('onlookers', n) }
  extras(n: number | string): number { return this.pile('extras', n) }
  refill(): void { if (!this.mute) refill(this) }
  /** Junk goes into the pile, to a random place. */
  junk(id: string, n: number | string = 1): void {
    if (this.mute) return
    for (let i = this.whole(n); i > 0; i--) {
      this.place(newCard(this.s, { id, ribbon: '', also: '', deck: -1, copy: false, grown: 0 }), 'pile')
    }
  }
  /** Copies of a trick; they last until the customer is gone. */
  copy(uid: number, to: Place, n: number | string = 1): void {
    if (this.mute) return
    for (let i = this.whole(n); i > 0; i--) {
      this.place(newCard(this.s, { ...this.s.cards[uid]!, deck: -1, copy: true, grown: 0 }), to)
      this.s.all.copies++
      this.s.on.copies++
    }
  }
  private place(card: Card, to: Place): void { moveCard(this, card.uid, to) }
  /** Moves a trick, from wherever it is. Returns false if nothing moved. */
  move(uid: number, to: Place): boolean { return !this.mute && moveCard(this, uid, to) }
  /** Until the next customer; junk of the deck for good. */
  lose(uid: number): boolean { return this.move(uid, 'gone') }
  /** Turns over the top trick of the pile, for everybody to see; it goes to the discard. */
  flip(): readonly TrickType[] {
    if (this.mute) return []
    reshuffle(this)
    const card = flipTop(this)
    return card ? typesOf(card) : []
  }
  /** The wind takes a trick out of the hand, any one, and another one comes. */
  draught(): void { if (!this.mute) draught(this) }
  newHand(): void { if (!this.mute) newHand(this) }
  /** Every trick in the hand that grows, grows now. */
  grow(): void { if (!this.mute) growHand(this) }
  /** When this trick is over, you look at the next tricks of the pile and take one. */
  look(n: number | string): void { if (!this.mute) this.s.looks.push(this.whole(n)) }

  // ---- time

  /** More beads on this string, never fewer than have fallen. */
  beads(n: number | string): void {
    if (this.mute) return
    const { s } = this
    const from = s.strings[s.string]!
    const to = Math.max(s.bead, from + this.whole(n))
    s.strings[s.string] = to
    if (this.emit && to !== from) this.emit({ e: 'beads', string: s.string, from, to, by: this.by })
  }
  /** This string is the last one; those after it are taken away. */
  lastString(): void {
    if (this.mute) return
    const { strings, string } = this.s
    while (strings.length > string + 1) {
      const from = strings.pop()!
      if (this.emit) this.emit({ e: 'beads', string: strings.length, from, to: 0, by: this.by })
    }
  }
  /** One more string at the end. */
  string(beads: number | string): void {
    if (this.mute) return
    const to = this.whole(beads)
    this.s.strings.push(to)
    if (this.emit) this.emit({ e: 'beads', string: this.s.strings.length - 1, from: 0, to, by: this.by })
  }

  // ---- marks

  private mark(what: string, n = 1): void { if (this.emit) this.emit({ e: 'mark', what, n, by: this.by }) }
  /** They skip their next move. */
  skip(): void {
    if (this.mute) return
    this.s.marks.skip = true
    this.mark('skip')
  }
  /** They cannot leave on this string. */
  stay(): void {
    if (this.mute) return
    this.s.marks.stay = true
    this.mark('stay')
  }
  /** The next trick (of this type) happens so many more times. */
  more(n: number | string, type: TrickType | '' = ''): void {
    if (this.mute) return
    const times = this.whole(n)
    this.s.marks.more.push({ type, n: times })
    this.mark('more', times)
  }
  /** So many of the next tricks are Quick. */
  quick(n = 1): void {
    if (this.mute) return
    this.s.marks.quick += n
    this.mark('quick', this.s.marks.quick)
  }
  /** The next homecoming counts so many tiles farther. */
  farther(n: number | string = 1): void {
    if (this.mute) return
    this.s.marks.farther += this.whole(n)
    this.mark('farther', this.s.marks.farther)
  }
  /** The next homecoming multiplies once more. */
  twice(): void {
    if (this.mute) return
    this.s.marks.twice++
    this.mark('twice', this.s.marks.twice)
  }

  // ---- tricks that make tricks happen

  /** A trick that was played happens once more, with the choice it was played with. */
  repeat(played: Played | undefined, way: { strength?: number; noBack?: boolean } = {}): void {
    if (played && !this.mute) once(this, this.s.cards[played.uid]!, played.pick, { n: 1, of: 1, ...way })
  }
  /** This trick happens so many more times, in the same way. */
  again(n: number | string): void {
    if (this.mute || !this.now) return
    const { card, pick, power, noBack } = this.now
    for (let i = this.whole(n); i > 0; i--) once(this, card, pick, { n: 1, of: 1, strength: power, noBack })
  }
  /** A trick happens from wherever it is, without being played. */
  happen(uid: number): void {
    const card = this.s.cards[uid]!
    if (!this.mute) once(this, card, autoPick(card), { n: 1, of: 1 })
  }
  /** Only the steps of a trick happen, as in a handshake: back, closer, home, to a tile. */
  feet(uid: number): void { if (!this.mute) feet(this, this.s.cards[uid]!) }
  /** Everything that was held back happens now. */
  release(): void {
    if (this.mute) return
    const { held } = this.s
    this.s.held = []
    for (const { uid, pick, times, grown } of held) {
      const card = this.s.cards[uid]!
      const now = card.grown
      card.grown = grown
      for (let n = 1; n <= times; n++) once(this, card, pick, { n, of: times })
      card.grown = now
    }
  }
  /** The rule of this trick stays on the table: with this customer, or on this string. */
  stays(until: 'haggle' | 'string' = 'haggle'): void {
    if (this.mute) return
    this.s.actors.push({ by: this.by, mem: {}, until })
    this.mark(this.by)
  }

  // ---- people

  /** In `setup`: they also have the habit of another customer, moves included. */
  habit(id: string): void {
    const actor: Actor = { by: `cust:${id}`, mem: {}, until: 'haggle' }
    this.s.actors.splice(1, 0, actor)
    const h = this.of(actor)
    h.rule.setup?.(h)
  }
  /** The owner of a rule shows that it was them. */
  acts(): void { if (this.emit) this.emit({ e: 'rule', by: this.by }) }
  /** One step toward the soft spot. */
  soft(n = 1): void { this.softTo(this.s.soft.now + n) }
  softTo(n: number): void {
    const { soft, cust } = this.s
    // A borrowed habit does not touch the soft spot of somebody else.
    if (this.by.startsWith('cust:') && this.by !== `cust:${cust}`) return
    const now = Math.max(0, Math.min(soft.goal, n))
    if (now === soft.now) return
    soft.now = now
    if (this.emit) this.emit({ e: 'soft', now, goal: soft.goal })
  }
  favours(n: number): void {
    const from = this.run.favours
    this.run.favours = Math.max(0, from + n)
    if (this.emit && this.run.favours !== from) this.emit({ e: 'favours', from, to: this.run.favours, by: this.by })
  }
  /** Chance: a whole number from 0 up to n − 1. Everybody sees it fall. */
  dice(n: number, stream: Stream = 'table'): number {
    const got = dice(this.run, stream, n)
    if (this.emit) this.emit({ e: 'dice', n, got, by: this.by })
    return got
  }
  /** Chance with a probability from 0 to 1. */
  chance(p: number, stream: Stream = 'table'): boolean {
    const yes = roll(this.run, stream) < p
    if (this.emit) this.emit({ e: 'dice', n: 0, got: yes ? 1 : 0, by: this.by })
    return yes
  }
}
