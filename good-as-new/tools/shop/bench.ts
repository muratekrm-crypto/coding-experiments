/**
 * What every part of the shop in words works with: the game, the book in which it notes what only
 * the telling needs (where you stand, what was said already), and a pair of hands that does things
 * through commands and hears what comes of them. It looks at nothing a player couldn't see.
 */
import { demirkuyu } from '../../src/content/people/index.ts';
import type { Told, Weather } from '../../src/content/words/index.ts';
import type {
  Act, BoltId, BoltSpec, CarId, CarSpec, CarState, CauseId, Command, Game, GameEvent, Observation, PersonId, SlotId, SlotSpec, Spot, Test, Visit, Weather as Sky,
} from '../../src/sim/index.ts';
import type { Deal } from './deal.ts';
import { Names } from './names.ts';
import { count, hash, vary } from './vary.ts';
import type { Turns } from './vary.ts';

export interface Book {
  /** What was dealt. The shop puts it here for `reveal.ts` and never opens it again. */
  readonly deal: Deal;
  /** Every car there has been, with what was put into it, and every test. Also only for `reveal.ts`. */
  came: { car: CarId; who: PersonId; cause: CauseId | null; day: number }[];
  tried: { car: CarId; test: Test }[];
  spot: Spot;
  /** Who stands in front of you, by their job. */
  job: number | null;
  /** What was handled last, for "it" and "the cap". */
  it: SlotId[];
  /** A line that waits for somebody to say which part they mean. */
  asks: string | null;
  told: Told;
  turns: Turns;
  last: string;
  /** For which job it was said that something still lies on the cloth. */
  cloth: number | null;
  lines: [did: string, came: string][];
}

/** Some events share a shape, so an event counts if its type may be this one. */
type Among<E, T> = E extends { type: infer K } ? (T extends K ? E : never) : never;
type Heard<T extends GameEvent['type']> = Among<GameEvent, T>;

const SPOTS: Record<Spot, string> = {
  front: 'at the front of the car', left: 'on the left of the engine', right: 'on the right of the engine', cabin: 'at the wheel',
  under: 'in the pit, under the car', rear: 'behind the car',
};
const WAY: Record<Spot, readonly string[]> = {
  front: ['You go round to the front.', 'You walk to the front and lean in over the engine.'],
  left: ['You go round to the left side.', 'You walk round to the left of the engine.'],
  right: ['You go round to the right side.', 'You walk round to the right of the engine.'],
  cabin: ['You sit down at the wheel.', 'You get in behind the wheel.'],
  under: ['You climb down into the pit.', 'You go down the steps, under the car.'],
  rear: ['You walk round to the back.', 'You go to the back of the car.'],
};

const HEADS: Record<BoltSpec['head'], string> = { bolt: 'bolt', nut: 'nut', screw: 'screw', clip: 'clip', hand: 'thread', self: 'thread' };
/** Bolts everybody calls by a name of their own. */
const CALLED: Record<BoltId, string> = {
  alt_arm: "the nut on the alternator's slotted arm", alt_pivot: "the alternator's pivot bolt", dist_clamp: "the distributor's clamp bolt",
  points_screw: 'the screw of the points',
};

export class Bench {
  readonly game: Game;
  readonly book: Book;
  /** What has happened and hasn't been told yet. */
  readonly heard: GameEvent[] = [];
  /** The last thing that was tried didn't go. */
  stuck = false;
  private known: Names | undefined;

  constructor(game: Game, book: Book) {
    this.game = game;
    this.book = book;
  }

  // -- Who and what is here --------------------------------------------------------------------

  /** The visit that isn't over yet. */
  get job(): Visit | null {
    return this.game.state.jobs.find((one) => one.id === this.book.job && one.stage !== 'done') ?? null;
  }

  /** The visit before you, over or not. */
  get visit(): Visit | null { return this.game.state.jobs.find((one) => one.id === this.book.job) ?? null; }

  /** Whether there is a car to put your hands on. */
  get hasCar(): boolean { return this.job !== null; }
  get carId(): CarId { return this.visit!.car; }
  get car(): CarState { return this.game.state.cars[this.carId]!; }
  get spec(): CarSpec { return this.game.content.cars[this.car.model]!; }
  get names(): Names { return (this.known ??= new Names(Object.values(this.game.content.cars)[0]!, this.game.content.materials)); }
  get running(): boolean { return this.hasCar && this.car.live.running; }
  /** Whether anything on it turns. */
  get turning(): boolean { return this.hasCar && this.car.live.rpm !== 0; }

  person(id: PersonId): string {
    return this.game.content.people?.[id]?.name ?? this.game.state.people[id]?.character?.name ?? demirkuyu.people[id]?.name ?? 'Somebody';
  }

  slot(id: SlotId): SlotSpec { return this.spec.slots[id]!; }
  the(id: SlotId): string { return this.names.the(id); }
  on(id: SlotId): boolean { return this.car.parts[id]!.fitted; }
  /** What hides a part right now. Anybody can see that. */
  covers(id: SlotId): SlotId[] { return this.slot(id).under.filter((one) => this.on(one)); }

  // -- Bolts -----------------------------------------------------------------------------------

  bolts(slot: SlotId): BoltId[] {
    return Object.entries(this.spec.bolts).filter(([, { holds }]) => holds.includes(slot)).map(([id]) => id);
  }

  head(id: BoltId): string { return HEADS[this.spec.bolts[id]!.head]; }
  /** Screwed in by itself, like a plug, or turned by hand, like a cap: people don't call that a bolt. */
  isOwn(id: BoltId): boolean { return ['hand', 'self'].includes(this.spec.bolts[id]!.head); }

  bolt(id: BoltId): string {
    const known = CALLED[id];
    if (known !== undefined) return known;
    const { slot } = this.spec.bolts[id]!;
    if (this.isOwn(id)) return this.the(slot);
    const row = this.bolts(slot).filter((one) => this.head(one) === this.head(id));
    return `${row.length === 1 ? 'the ' : ''}${this.head(id)}${row.length === 1 ? '' : ` ${row.indexOf(id) + 1}`} on ${this.the(slot)}`;
  }

  /** Several bolts in as few words as it takes. */
  boltList(ids: readonly BoltId[]): string[] {
    const groups = new Map<string, BoltId[]>();
    for (const id of ids) {
      const { slot } = this.spec.bolts[id]!;
      const key = `${slot} ${this.head(id)}`;
      groups.set(key, [...(groups.get(key) ?? []), id]);
    }
    return [...groups.values()].flatMap((group) => {
      const [first] = group as [BoltId];
      const row = this.bolts(this.spec.bolts[first]!.slot).filter((one) => this.head(one) === this.head(first));
      if (group.length === 1 || group.some((id) => CALLED[id] !== undefined)) return group.map((id) => this.bolt(id));
      const all = group.length === row.length;
      return [`${all ? 'the ' : ''}${count(group.length)}${all ? '' : ` of the ${count(row.length)}`} ${this.head(first)}s on ${this.the(this.spec.bolts[first]!.slot)}`];
    });
  }

  // -- Doing things ----------------------------------------------------------------------------

  send(command: Command): GameEvent[] {
    this.game.dispatch(command);
    const news = this.game.drain();
    this.heard.push(...news);
    return news;
  }

  act(act: Act): GameEvent[] { return this.send({ ...act, car: this.carId, by: 'you' }); }

  /** What has been taken off and not put back. */
  get onCloth(): SlotId[] { return Object.keys(this.spec.slots).filter((slot) => !this.on(slot)); }

  test<K extends Test['kind']>(test: Extract<Test, { kind: K }>): Extract<Observation, { test: K }> {
    const [seen] = Bench.of(this.act({ type: 'car.test', test }), 'car.observed');
    this.book.tried.push({ car: this.carId, test });
    return seen!.seen as Extract<Observation, { test: K }>;
  }

  static of<T extends GameEvent['type']>(news: readonly GameEvent[], ...types: readonly T[]): Heard<T>[] {
    return news.filter((event): event is Heard<T> => (types as readonly string[]).includes(event.type));
  }

  /** Lets the car in front of you live for a moment, so that what you hear is what it does now. */
  live(seconds: number, until: () => boolean = () => false): void {
    if (!this.hasCar) return;
    for (let left = seconds; left > 1e-6 && !until(); left -= 0.1) this.game.tick(Math.min(0.1, left));
    this.heard.push(...this.game.drain());
  }

  /** The street goes on while you work: whoever wants to look in does it now. */
  street(): void {
    this.game.tick(1 / 120);
    this.heard.push(...this.game.drain());
  }

  // -- Saying things ---------------------------------------------------------------------------

  /** The next way of saying this kind of thing. */
  say(key: string, ...shapes: readonly string[]): string { return vary(this.book.turns, this.game.state.seed, key, shapes); }

  /** Where a part can be got at from. */
  spots(slot: SlotId): Spot[] {
    const { node, region, name } = this.slot(slot);
    const [x, y, z] = this.spec.nodes[node]!.at;
    if (region === 'cabin') return ['cabin'];
    if (/left$/.test(name) && Math.abs(x) > 0.5) return z < 0 ? ['left', 'front', 'under'] : ['rear', 'under'];
    if (/right$/.test(name) && Math.abs(x) > 0.5) return z < 0 ? ['right', 'front', 'under'] : ['rear', 'under'];
    if (z > 1.2) return y < 0.35 ? ['rear', 'under'] : ['rear'];
    if (z < -0.6 && y > 0.4) return ['front', ...(x < 0.1 ? ['left' as const] : []), ...(x > -0.1 ? ['right' as const] : []), ...(y < 0.55 ? ['under' as const] : [])];
    return ['under'];
  }

  /** Goes where it can be done from, and says so if that is somewhere else. */
  go(spots: readonly Spot[]): string {
    if (spots.includes(this.book.spot)) return '';
    this.book.spot = spots[0]!;
    return this.say(`go ${this.book.spot}`, ...WAY[this.book.spot]);
  }

  get where(): string { return SPOTS[this.book.spot]; }
  /** A share from 0 to 1 that is always the same for the same question in the same game. */
  chance(about: string): number { return (hash(`${this.game.state.seed} ${about}`) % 1000) / 1000; }

  sky(day: number): Sky { return SKIES[this.weatherOn(day)]; }

  weatherOn(day: number): Weather {
    const { deal } = this.book;
    if (day <= deal.day) return deal.weather;
    return (['sun', 'sun', 'grey', 'grey', 'rain', 'rain', 'sun'] as const)[Math.floor(7 * this.chance(`sky ${day}`))]!;
  }
}

export const SKIES: Record<Weather, Sky> = {
  sun: { day: 22, night: 12, rain: 0 }, grey: { day: 13, night: 7, rain: 0 }, rain: { day: 12, night: 8, rain: 0.8 }, snow: { day: 0, night: -5, rain: 0.3 },
};
