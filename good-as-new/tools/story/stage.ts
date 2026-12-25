/**
 * "Good as New" in words, with people in it. The shop in words (`tools/shop`) is still the shop: every
 * tool, test and handshake is its own. Between its lines the director plays, and what one sees people do
 * stands there, short, and without a reason.
 *
 * Time here is a human's: what you do costs the seconds a pair of hands needs, and then you wait until
 * they have finished speaking, as one does.
 */
import { slice as plan } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { ACTS, slice } from '../../src/content/story/index.ts';
import type { ActId, Order, StoryEvent, YouEvent } from '../../src/content/story/index.ts';
import { aboutOf, called } from '../../src/content/words/index.ts';
import type { Told } from '../../src/content/words/index.ts';
import { createGame, loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { Game, GameEvent, PersonId, Signals } from '../../src/sim/index.ts';
import { commandOf, Director } from '../../src/story/index.ts';
import type { Plan } from '../../src/sim/day/types.ts';
import type { Beat } from '../../src/story/index.ts';
import type { Book } from '../shop/bench.ts';
import { pack, unpack } from '../shop/pack.ts';
import { Shop } from '../shop/shop.ts';
import { costs } from './hands.ts';
import { Overheard } from './overheard.ts';
import { cap, Teller } from './tell.ts';
import { outside, typed } from './typed.ts';

const BEAT = 0.25;
/** So long anybody listens to people who have something to say, and watches how half a day goes by. */
const LISTENS = 26;
const HOURS = 30;
/** Seconds in which nobody begins anything new. */
const CALM = 1.5;
/** Whatever you do takes at least that long. */
const LEAST = 2;
/** Things of their own that people do are told one at a time, and not while something is going on. */
const HABITS = 1;

export interface Logged {
  /** Seconds of play. */
  at: number;
  /** The day on the calendar. */
  day: number;
  beat: Beat;
}

interface Kept {
  shop: string;
  game: string;
  story: string;
  count: Record<string, number>;
  asked: boolean;
  over: boolean;
}

const book = (seed: number): Book => ({
  deal: { seed, week: true, day: 1, who: 'hayri', cause: null, car: 'keklik', weather: 'sun' }, came: [], tried: [], spot: 'front', job: null, it: [], asks: null, told: {}, turns: {},
  last: '', same: 0, mishaps: [], looks: {}, undone: [], open: [], hand: [], seen: null, halted: null, wanted: null, bare: [], week: { tea: [], asked: 0, night: [] }, missed: [], lines: [],
} as unknown as Book);

export class Stage {
  readonly shop: Shop;
  readonly director: Director;
  readonly game: Game;
  /** Everything there was to see and hear, with the second it came in. */
  readonly log: Logged[] = [];
  /** Called after every beat, for whoever keeps watch. */
  onBeat: () => void = () => {};
  /** Silences that a scene has asked for: when they began, and how long they held. */
  readonly hushes: { at: number; lasts: number }[] = [];
  /** The curtain: once more, or on. */
  over = false;
  readonly #teller: Teller;
  readonly #count: Record<string, number>;
  /** Beats nobody has told yet, and what the shop said in between. */
  #beats: Logged[] = [];
  #asked: boolean;
  #sound: Signals | null = null;
  #listened = 0;

  /** `days`: other people on other days, for whoever wants to see somebody in particular. */
  constructor(seed: number, kept?: Kept, days: Plan = plan) {
    const content = { ...demirkuyu, plan: days };
    const real = kept === undefined ? createGame(content, seed) : loadGame(content, kept.game);
    const notes = kept === undefined ? book(seed) : JSON.parse(kept.shop) as Book;
    this.game = new Overheard(real, (events) => this.#hears(events), (command) => this.pass(costs(command)));
    this.director = new Director(real, slice, notes.told as Told, kept?.story);
    this.shop = new Shop({ game: this.game, book: notes });
    this.#count = kept?.count ?? {};
    this.#asked = kept?.asked ?? false;
    this.over = kept?.over ?? false;
    this.#teller = new Teller((who) => this.shop.bench.person(who), (who) => this.#called(who), this.#count);
  }

  /** Şeref is the only one nobody introduces, and nobody has seen before. */
  #called(who: PersonId): string {
    if (who !== 'seref') return this.shop.bench.person(who);
    const { state, content } = this.game;
    return called(who, aboutOf(state, { who, job: null }, content.people ?? {}, 'sun'), this.shop.bench.book.told as Told).replace(/^.*,.*$/, '$&,');
  }

  static load(text: string, days?: Plan): Stage {
    return new Stage(0, JSON.parse(unpack(text)) as Kept, days);
  }

  save(): string {
    const kept: Kept = { shop: JSON.stringify(this.shop.bench.book), game: this.game.save(), story: this.director.save(), count: this.#count, asked: this.#asked, over: this.over };
    return pack(JSON.stringify(kept));
  }

  /** The first thing anybody sees. */
  begin(): string {
    this.pass(BEAT * 2);
    return this.#tell(false);
  }

  /** You have been away, and now you are back. */
  wakes(): string {
    this.you({ type: 'you.wakes' });
    this.settle();
    return `${this.#tell(true)}\n${this.status()}`;
  }

  /** One line in, some lines out. What people do comes after what you do. */
  do(line: string): string {
    const { lines } = this.shop.bench.book;
    const before = lines.length;
    const said = line.split(/;/).map((one) => one.trim()).filter((one) => one !== '').map((one) => this.#one(one)).filter((one) => one !== '');
    const all = said.length === 0 ? this.#one('') : said.join('\n');
    // The shop has written down its own part of it.
    lines.splice(before, Infinity, [line, all]);
    return `${all}\n${this.status()}`;
  }

  status(): string {
    const { bench } = this.shop;
    if (this.over) return '[again, or: on]';
    if (this.game.state.days.stage !== 'open') return '[the shutter is down]';
    const status = this.shop.status().replace(/^\[\w+ /, '[');
    if (!this.outside) return status;
    return bench.hasCar ? status.replace(/you are [^·\]]*?(?= · |\])/, 'you are in the street') : status.replace(' · ', ' · you are in the street · ');
  }

  /** You have gone out, and nothing you have done since was done in here. */
  get outside(): boolean { return this.director.facts.you === 'out'; }

  // ---- Time -----------------------------------------------------------------------------------------

  /** Lets so many seconds of the story pass, with whatever the engine sounds like now. */
  pass(seconds: number): void {
    for (let left = seconds; left > 1e-6; left -= BEAT) {
      this.director.tick(BEAT, this.#sounds());
      for (const order of this.director.orders()) this.#orders(order.what, order.who);
      this.#collect();
      this.onBeat();
      const { hushed, story: { now } } = this.director;
      const last = this.hushes.at(-1);
      if (!hushed) continue;
      if (last !== undefined && now - last.at - last.lasts <= BEAT + 1e-6) last.lasts = now - last.at;
      else this.hushes.push({ at: now, lasts: 0 });
    }
  }

  #collect(): void {
    const { now: at, day } = this.director.story;
    const beats = this.director.drain().map((beat) => ({ at, day, beat }));
    this.#beats.push(...beats);
    this.log.push(...beats);
  }

  /** Until they have finished. */
  settle(most = LISTENS): void {
    for (let waited = 0, calm = 0; waited < most && calm < CALM; waited += BEAT) {
      this.pass(BEAT);
      calm = this.director.busy ? 0 : calm + BEAT;
    }
  }

  /** An engine sounds the same for a second. After whatever you do one listens anew. */
  #sounds(): Signals | null {
    const { bench } = this.shop;
    if (bench?.hasCar !== true || !bench.running) return this.#sound = null;
    const { now } = this.director.story;
    if (this.#sound === null || now - this.#listened >= 1) {
      this.#sound = signals(runFor(bench.car, this.game.content, () => {}));
      this.#listened = now;
    }
    return this.#sound;
  }

  #hears(events: GameEvent[]): void {
    this.#sound = null;
    this.director.hear(events);
    // "That was me" needs to know what there is to own up to.
    this.#collect();
  }

  you(...events: YouEvent[]): void {
    this.director.hear(events as StoryEvent[]);
    this.#collect();
  }

  // ---- What scenes ask of the rules -----------------------------------------------------------------

  #orders(what: Order, who: PersonId | null): void {
    const { shop, game } = this;
    const { bench } = shop;
    const week = shop.week!;
    const { days } = game.state;
    switch (what) {
      case 'greet': {
        if (week.waiting.length === 0) bench.street();
        const caller = week.waiting.find((one) => who === null || one.who === who) ?? week.waiting[0];
        if (caller !== undefined) week.turnTo(caller, true);
        bench.heard.splice(0);
        return;
      }
      case 'over':
        this.over = true;
        return;
      default: {
        const command = commandOf({ what, who }, game.state);
        if (command !== null) bench.send(command);
        bench.heard.splice(0);
        if (what === 'open') this.#asked = false;
        if (days.stage !== 'open') bench.book.job = null;
      }
    }
  }

  // ---- One thing you do -----------------------------------------------------------------------------

  #one(line: string): string {
    this.#teller.turn();
    const began = this.director.story.now;
    const out = this.outside ? outside(line, this) : null;
    const mine = out ?? typed(line, this);
    // Nobody can reach an engine from the street.
    const text = mine ?? [this.outside ? this.goesIn() : '', this.#shops(line)].filter((one) => one !== '').join('\n');
    this.pass(Math.max(0, LEAST + began - this.director.story.now));
    this.settle();
    // Whoever is due comes in as soon as nobody else is going out.
    if (this.game.state.days.stage === 'open' && !this.shop.bench.hasCar && this.shop.week!.waiting.length === 0) {
      this.somebody();
      this.settle(LISTENS + HOURS);
    }
    const told = [text, this.#tell(mine !== null)].filter((one) => one !== '').join('\n');
    if (told === '' && this.game.state.days.stage !== 'open') return this.shop.bench.say('dark', 'It is dark.', 'It is still dark.', 'Your eyes get used to it. There isn\'t more to see.');
    return told !== '' ? told : this.shop.bench.say('nothing', 'It is quiet.', 'Nobody says anything, and nobody minds.', 'The big hand of the clock over the bench jumps on by one.', 'You wait. So does the car.');
  }

  goesIn(): string {
    this.you({ type: 'you.returns' });
    this.pass(3);
    return this.shop.bench.say('goes in', 'You go back in.', 'You go in again.', 'In again, then.');
  }

  /** The street gets a look in. */
  somebody(): void {
    if (this.shop.week!.waiting.length > 0) return;
    this.shop.bench.street();
    this.shop.bench.heard.splice(0);
  }

  #shops(line: string): string {
    try {
      return this.shop.do(line).replace(/\n?\[[^\n]*\]$/, '');
    } catch (error) {
      // The rules say in a sentence what can't be done just now. A mistake in the program is something else.
      if (!(error instanceof Error) || error.constructor !== Error) throw error;
      return `${error.message}.`;
    }
  }

  /** Whether somebody means it who pulls the shutter down with people in the shop. */
  meansIt(): string | null {
    const { week, bench } = this.shop;
    const names = [...week!.waiting, ...week!.inHand.filter(({ stays }) => stays !== true)].map(({ who }) => bench.person(who));
    const early = !this.game.state.days.quiet && names.length === 0;
    if (this.#asked || (names.length === 0 && !early)) return null;
    this.#asked = true;
    return `You have your hand on the chain. ${names.length > 0 ? `${cap(names.join(' and '))} ${names.length === 1 ? 'is' : 'are'} still here` : 'It is early'}. (Once more, if you mean it.)`;
  }

  /** What has been seen since the last time, a habit only where nothing else goes on. `idle`: you have done nothing but look. */
  #tell(idle: boolean): string {
    const beats = this.#beats.splice(0);
    const staged = beats.some(({ beat }) => beat.type === 'line' || (beat.type === 'act' && beat.own === 'scene'));
    let habits = staged && !idle ? 0 : idle ? HABITS + 2 : HABITS;
    const owner = this.director.facts.owner || null;
    return beats.flatMap(({ beat, day }, i): string[] => {
      this.#teller.day(day);
      if (beat.type === 'notice') return [beat.text];
      if (beat.type === 'line') return this.#teller.line(beat, beats[i - 1]?.beat ?? null);
      if (beat.own === 'habit' && habits-- <= 0) return [];
      const text = this.#teller.act(beat.who, beat.does, owner, beat.at);
      return text === '' ? [] : [text];
    }).join('\n');
  }

  /** What one sees who looks round: everybody, and what they are at. */
  round(only?: PersonId): string {
    const owner = this.director.facts.owner || null;
    this.#teller.day(this.director.story.day);
    return this.director.people.filter(({ who, at }) => (only === undefined || who === only) && at !== 'away' && !['shop', 'street', 'cat'].includes(who)).map(({ who, does, at }) => {
      this.#teller.turn();
      const { bodies, now } = this.director.story;
      // What is over is over, and then they only stand there.
      const over = bodies[who]!.now.until < now && ACTS[does].pose !== true;
      const how = ['stool', 'chair', 'tyres'].includes(at) ? 'sits' : 'stands';
      return this.#teller.act(who, !over ? does : `${who}.${how}` in ACTS ? `${who}.${how}` as ActId : `any.${how}`, owner, now, true);
    }).join('\n');
  }
}
