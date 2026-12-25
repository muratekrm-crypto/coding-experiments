/**
 * What every part of the shop in words works with: the game, the book in which it notes what only
 * the telling needs (where you stand, what was said already), and a pair of hands that does things
 * through commands and hears what comes of them. It looks at nothing a player couldn't see.
 */
import { demirkuyu } from '../../src/content/people/index.ts';
import { fairPrice } from '../../src/sim/index.ts';
import { dateOf, skyOf } from '../../src/sim/day/calendar.ts';
import { NAMELESS } from '../../src/content/words/index.ts';
import type { Told, Weather } from '../../src/content/words/index.ts';
import type {
  Act, Action, BoltId, BoltSpec, CarId, CarSpec, CarState, CauseId, Command, Game, GameEvent, Grade, Lying, Observation, PersonId, SlotId, SlotSpec, Spot, Test, ThingId, Visit, Weather as Sky, Who,
} from '../../src/sim/index.ts';
import type { Deal } from './deal.ts';
import { Names } from './names.ts';
import { cap, count, hash, vary } from './vary.ts';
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
  /** How often in a row it has been said. */
  same: number;
  /** What has given way before your eyes, on which car, and how bad that is. */
  mishaps: { car: CarId; slot: SlotId; bad: number }[];
  /** How closely each part has been looked at, and what it looked like then. */
  looks: Record<string, { is: string; depth: number }>;
  /** Bolts of which you know why they aren't tight. */
  undone: string[];
  /** Doors, lids and flaps that stand open. */
  open: string[];
  /** What you have taken out of a car and still have in your hand. */
  hand: { what: ThingId; whose: Who | null; car: CarId }[];
  /** The thing that was seen last where it doesn't belong. */
  seen: ThingId | null;
  /** The test that ended because nobody would have gone on, for "go on". */
  halted: Test | null;
  /** What the hand couldn't get at, for "what is in the way". */
  wanted: SlotId | null;
  /** The nuts that were missing when you last looked for them, for "put a new one on". */
  bare: BoltId[];
  /** Only while somebody lives by the calendar. */
  week: Weeks | null;
  /** What was typed and not understood. For whoever lets others play. */
  missed: string[];
  lines: [did: string, came: string][];
}

export interface Weeks {
  /** Who has been given tea on a stool, by their visit. */
  tea: number[];
  /** The day on which you have been asked whether you really want to close up. */
  asked: number;
  /** What the night has left for the morning. */
  night: GameEvent[];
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

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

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
  /** How often this line has asked for a car that isn't here, or for a hand that somebody holds. */
  lacks = 0;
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
    // In a white dress nobody has a name, and nobody asks whoever sits behind her for one.
    if (this.game.state.people[id]?.feast === this.game.state.clock.day) return 'the bride';
    if (NAMELESS[id] !== undefined) return NAMELESS[id];
    return this.game.content.people?.[id]?.name ?? this.game.state.people[id]?.character?.name ?? demirkuyu.people[id]?.name ?? 'Somebody';
  }

  slot(id: SlotId): SlotSpec { return this.spec.slots[id]!; }
  the(id: SlotId): string { return this.names.the(id); }
  on(id: SlotId): boolean { return this.car.parts[id]!.fitted; }
  /** What the street would call right. */
  fair(slot: SlotId | null, action: Action, grade?: Grade): number {
    return fairPrice(this.game.content.prices!, slot === null ? null : this.slot(slot).kind, action, grade);
  }
  /** What hides a part right now. Anybody can see that. */
  covers(id: SlotId): SlotId[] { return this.slot(id).under.filter((one) => this.on(one)); }

  // -- Bolts -----------------------------------------------------------------------------------

  bolts(slot: SlotId): BoltId[] {
    return Object.entries(this.spec.bolts).filter(([, { holds }]) => holds.includes(slot)).map(([id]) => id);
  }

  head(id: BoltId): string { return HEADS[this.spec.bolts[id]!.head]; }
  /** Screwed in by itself, like a plug, or turned by hand, like a cap: people don't call that a bolt. */
  isOwn(id: BoltId): boolean { return ['hand', 'self'].includes(this.spec.bolts[id]!.head); }

  /** Whether it was you who turned it out. */
  undone(id: BoltId): boolean { return this.book.undone.includes(`${this.carId} ${id}`); }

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

  act(act: Act): GameEvent[] {
    if (act.type === 'bolt.turn' && this.car.bolts[act.bolt]!.turn > act.to && !this.undone(act.bolt)) this.book.undone.push(`${this.carId} ${act.bolt}`);
    return this.send({ ...act, car: this.carId, by: 'you' });
  }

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

  /** Something that lies about where nobody would put it. */
  thing({ what, name, where, whose }: Lying): string {
    this.book.seen = what;
    if (this.game.content.things[what]!.trails !== undefined) return `${cap(where)}, on the ground, ${name}.`;
    return `${this.say('lies there', `${cap(where)} lies ${name}`, `There is ${name} lying ${where}`)}${whose === null ? '' : whose === 'you' ? ', with your own mark on it' : `, with the letter ${whose.charAt(0).toUpperCase()} scratched into it`}.`;
  }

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
    const shut = this.book.open.indexOf(`${this.book.job === null ? '' : this.carId} bonnet`);
    const lift = shut >= 0 && ['front', 'left', 'right'].includes(spots[0]!) ? 'You lift the bonnet again.' : '';
    if (lift !== '') this.book.open.splice(shut, 1);
    if (spots.includes(this.book.spot)) return lift;
    this.book.spot = spots[0]!;
    return `${this.say(`go ${this.book.spot}`, ...WAY[this.book.spot])}${lift === '' ? '' : ` ${lift}`}`;
  }

  get where(): string { return SPOTS[this.book.spot]; }
  /** A share from 0 to 1 that is always the same for the same question in the same game. */
  chance(about: string): number { return (hash(`${this.game.state.seed} ${about}`) % 1000) / 1000; }

  sky(day: number): Sky { return this.book.week === null ? SKIES[this.weatherOn(day)] : skyOf(this.game.content.plan!, day); }

  /** "Day 3", or in a life with a calendar "Wed 28 September". */
  date(day: number): string {
    if (this.book.week === null) return `Day ${day}`;
    const { day: date, month, weekday } = dateOf(this.game.content.plan!, day);
    return `${WEEKDAYS[weekday]} ${date} ${MONTHS[month - 1]}`;
  }

  weatherOn(day: number): Weather {
    const { deal, week } = this.book;
    if (week !== null) {
      const { look } = skyOf(this.game.content.plan!, day);
      return look === 'fog' ? 'grey' : look;
    }
    if (day <= deal.day) return deal.weather;
    return (['sun', 'sun', 'grey', 'grey', 'rain', 'rain', 'sun'] as const)[Math.floor(7 * this.chance(`sky ${day}`))]!;
  }
}

export const SKIES: Record<Weather, Sky> = {
  sun: { day: 22, night: 12, rain: 0 }, grey: { day: 13, night: 7, rain: 0 }, rain: { day: 12, night: 8, rain: 0.8 }, snow: { day: 0, night: -5, rain: 0.3 },
};
