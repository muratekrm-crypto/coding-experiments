import { act, back, closer, legal, newWeek, rest } from '../../../src/core/index.ts'
import type { Action, AlleyDef, Content, CustomerDef, Emit, GameEvent, GoodsDef, KeeperDef, LetterDef, Rarity, RibbonDef, RunPhase, RunState, SeasonDef, TrickDef, WeekSetup } from '../../../src/core/index.ts'
import { list } from './everyday.ts'

/** A small bazaar for four days: plain people, plain goods, plain tricks. What is special about them is in their ids. */

const trick = (id: string, set: string, rarity: Rarity, type: TrickDef['type'], play: TrickDef['play']): TrickDef =>
  ({ id, name: id, set, rarity, type, line: id, text: id, play })

const shop = (set: string): TrickDef[] => [
  trick(`${set}-shout`, set, 'C', 'PRICE', (t) => { t.add(60); t.back(1) }),
  trick(`${set}-cup`, set, 'C', 'CHARM', (t) => { t.closer(2); t.glasses(1) }),
  trick(`${set}-turn`, set, 'U', 'SCHEME', (t) => { t.mul(1.3); t.back(2) }),
  trick(`${set}-home`, set, 'U', 'CHARM', (t) => { t.home() }),
  trick(`${set}-dream`, set, 'R', 'PRICE', (t) => { t.mul(2) }),
]

const tricks: TrickDef[] = [
  ...['base', 'red', 'green', 'blue', 'white', 'locked'].flatMap(shop),
  trick('own', 'signatures', 'S', 'CHARM', (t) => { t.closer(4) }),
  { ...trick('rubbish', 'junk', 'C', 'SCHEME', () => {}), junk: true },
]

const person = (id: string, day: number, more: Partial<CustomerDef> = {}): CustomerDef => ({
  id, name: id, day, habit: { line: id, text: id }, moves: [back(1), closer(1), back(2), rest()],
  soft: { line: id, text: id, goal: 1, rule: { home(h) { h.soft() } } }, gift: { line: id, text: id, rule: {} }, ...more,
})
const people = (day: number, ...ids: string[]): CustomerDef[] => ids.map((id) => person(id, day))

const customers: CustomerDef[] = [
  ...people(0, 'ali', 'bea', 'can', 'dede', 'ela', 'fil'),
  ...people(1, 'gul', 'han', 'ida', 'jem'),
  ...people(2, 'kaya', 'lale', 'mert', 'nur'),
  ...people(3, 'ozan', 'pina', 'rana', 'sami'),
  // Gifts that do something between the haggles.
  person('early', 0, { gift: { line: '', text: '', rule: { morning(w) { w.acts(); w.favours(1) } } } }),
  person('late', 0, { gift: { line: '', text: '', rule: { evening(w) { w.acts(); w.favours(2) } } } }),
  person('choosy', 1, { gift: { line: '', text: '', rule: { offer: (n) => n + 1 } } }),
  person('friendly', 1, { goesWith: ['ali', 'green'] }),
  person('north', 0, { big: true, at: 1 }), person('east', 1, { big: true }), person('south', 2, { big: true }), person('west', 3, { big: true }),
  person('uninvited', 4),
]

const thing = (id: string, day: number, worth: number, more: Partial<GoodsDef> = {}): GoodsDef => ({ id, name: id, day, worth, twist: { line: '', text: '' }, ...more })
const goods: GoodsDef[] = [
  thing('lamp', 0, 60), thing('pot', 0, 90), thing('bowl', 0, 110), thing('spoon', 0, 70, { many: true }), thing('rug', 0, 80, { rule: { setup(h) { h.worth(2) } } }),
  thing('mirror', 1, 100), thing('watch', 1, 90), thing('sack', 1, 70), thing('chess', 1, 120),
  thing('cage', 2, 100), thing('map', 2, 110), thing('puppet', 2, 120), thing('samovar', 2, 130),
  thing('piano', 3, 200), thing('bath', 3, 180), thing('door', 3, 140), thing('trunk', 3, 100),
]

const ribbons: RibbonDef[] = [
  { id: 'quick', name: 'Quick', text: '', quick: true }, { id: 'first', name: 'First', text: '', first: true }, { id: 'all', name: 'All', text: '', all: true },
  { id: 'near', name: 'Near', text: '', play(t) { t.closer(1) } }, { id: 'far', name: 'Far', text: '', play(t) { t.back(1) } },
]

const deck = [...Array<string>(4).fill('base-shout'), ...Array<string>(4).fill('base-cup'), 'base-turn', 'base-home', 'own']
const keepers: KeeperDef[] = [
  { id: 'plain', name: 'Plain', shop: '', signature: 'own', text: '', deck },
  { id: 'signs', name: 'Signs', shop: '', signature: 'own', text: '', deck: ['base-shout', 'base-shout', 'base-cup', 'base-cup', 'own'], themed: true, stools: 3 },
]

const seasons: SeasonDef[] = [
  { id: 'nephew', name: 'Nephew', text: '', rule: { begin(w) { w.acts(); w.biscuits(-1) } } },
  // Weeks that go on to the end, for tests of the whole chain.
  { id: 'gentle', name: 'Gentle', text: '', rule: { rent: (rent) => rent / 100 } },
]

const alley: AlleyDef[] = [
  { id: 'giver', name: '', text: '', choices: [{ line: '', text: '', do(w) { w.favours(3); w.learn('rubbish') } }, { line: '', text: '', do(w) { w.biscuits(1) } }] },
  {
    id: 'rainman', name: '', text: '', until: 2, choices: [
      { line: '', text: '', cost: 1, rule: { rent: (rent) => rent * 0.5 } },
      { line: '', text: '', rule: { stringStart(h) { if (h.s.string === 0) { h.acts(); h.beads(1) } }, evening(w) { w.acts(); w.favours(2) } } },
    ],
  },
  { id: 'dealer', name: '', text: '', choices: [{ line: '', text: '', do(w) { w.offer(3) } }, { line: '', text: '', cost: 2, do(w) { w.offer(2, 'R') } }] },
  {
    id: 'sewer', name: '', text: '', choices: [
      {
        line: '', text: '', pick: 2, fits: (card, nth) => (nth ? !card.ribbon : Boolean(card.ribbon)),
        do(w, [from, to]) { const { ribbon } = from!; w.tie(from!.uid, ''); w.tie(to!.uid, ribbon!) },
      },
      { line: '', text: '', do(w) { w.room() } },
    ],
  },
]

const quiet: AlleyDef = { id: 'quiet', name: '', text: '', choices: [{ line: '', text: '', do(w) { w.favours(1) } }, { line: '', text: '' }] }

const letters: LetterDef[] = [0, 1, 2, 3].map((day) => ({ id: `letter${day}`, day, text: '', neighbour: '', shop: '' }))

export const bazaar: Content = {
  tricks: list(tricks), customers: list(customers), goods: list(goods), ribbons: list(ribbons), keepers: list(keepers), seasons: list(seasons),
  alley: list([...alley, quiet]), letters: list(letters),
}

export const signs = ['red', 'green', 'blue', 'white']
export const week = (setup: Partial<WeekSetup> = {}, emit?: Emit): RunState => newWeek({ seed: 1, keeper: 'plain', themes: signs, ...setup }, emit)

/** Plays a haggle in the plainest way: whatever comes first, their hand as soon as it is there, half price at the last call. */
export function haggle(run: RunState): void {
  while (run.phase === 'haggle' && run.haggle!.phase !== 'done') {
    const actions = legal(run)
    act(run, actions.find(({ a }) => a === 'hand' || a === 'sold') ?? actions[0]!)
  }
}

/** The plainest way on: the last thing on the list, nobody new on a stool, no favour spent. */
export function onward(run: RunState): void {
  haggle(run)
  if (run.phase !== 'end') act(run, legal(run).findLast(({ a }) => a !== 'again')!)
}

/** Goes on until the run stands in this phase, on this day, for this customer. */
export function until(run: RunState, phase: RunPhase, day = run.day, slot = -1): RunState {
  do {
    if (run.phase === 'end') throw new Error(`the run is over before ${phase} of day ${day}`)
    onward(run)
  } while (run.phase !== phase || run.day !== day || (slot >= 0 && run.slot !== slot))
  return run
}

/** Does it and returns what was told. */
export function told(run: RunState, action: Action): GameEvent[] {
  const events: GameEvent[] = []
  act(run, action, (event) => events.push(event))
  return events
}
export const may = (run: RunState, a: Action['a']): boolean => legal(run).some((action) => action.a === a)
