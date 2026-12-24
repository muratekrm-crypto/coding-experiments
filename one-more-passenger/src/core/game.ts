import { Bus as EventBus } from '../engine/bus.ts';
import { bellyOf, type Belly } from './acts/dough.ts';
import { glanceAtCity, type CityGlance } from './acts/city.ts';
import { glanceAtNight, type NightGlance } from './acts/night.ts';
import { ACTS, SHOWN } from './acts/index.ts';
import { answered, glanceAtAlbum, happened, waited, type AlbumGlance } from './album.ts';
import { insightOf, type Insight } from './acts/inside.ts';
import { air, EXHALE, judge, stepBreath, type Moment } from './breath.ts';
import type { BaseCommand, Command, Refusal } from './commands.ts';
import type { StampId } from './data/stamps.ts';
import type { GameEvent, GameEvents } from './events.ts';
import { hangingOut, receiptOf, ridersOf, type Receipt } from './fares.ts';
import { goalOf, type Goal } from './goals.ts';
import type { Live } from './live.ts';
import { newState } from './newgame.ts';
import { makeRulebook, type Rulebook } from './rulebook.ts';
import { pack, unpack, type SaveError } from './save/save.ts';
import { buy, wallOf, type Wall } from './shop.ts';
import { aim, beginShove, endShove, riskOf, tightness } from './shove.ts';
import type { Bus, GameState, StrainParts } from './state.ts';
import { chargeOf, strainOf, strainParts } from './strain.ts';
import { glanceAt, type Glance } from './stops.ts';
import { mayPullAway, pullAway, rush, stepBus } from './trip.ts';
import { World } from './world.ts';

/** The state as others may see it. */
export type Frozen<T> = T extends object ? { readonly [K in keyof T]: Frozen<T[K]> } : T;

export type Loaded = { ok: true; game: Game } | { ok: false; why: SaveError; detail: string };

/** The rules are exact for steps up to this long. Longer ones are cut. */
const LONGEST_STEP = 1 / 20;

const DO: { readonly [T in BaseCommand['type']]: (w: World, c: Extract<BaseCommand, { type: T }>) => Refusal | null } = {
  beginShove: (w, c) => beginShove(w, w.focus, c.person, c.opening),
  aim: (w, c) => aim(w, w.focus, c.opening),
  endShove: (w) => endShove(w, w.focus),
  pullAway: (w) => pullAway(w, w.focus),
  rush: (w) => rush(w, w.focus),
  buy: (w, c) => buy(w, c.part),
  use: (w, c) => {
    const x = w.live(w.focus).effects.find((e) => e.from === c.part && e.rule.use);
    return x ? x.rule.use!(x.effect, x, w, w.focus) : 'nothing-to-use';
  },
  assist: (w, c) => {
    if (!(c.window >= 1 && c.window <= 2)) return 'not-now';
    w.state.options.window = c.window;
    w.emit({ type: 'save', why: 'option' });
    return null;
  },
};

/**
 * The game without a picture. Give it time with `step`, tell it what the player does with `do`, read `state` and the getters,
 * and listen to `events`. The same start and the same calls give the same game, to the last digit.
 */
export class Game {
  /** Told after the step or command is over. A listener may give commands. */
  readonly events = new EventBus<GameEvents>();
  private readonly watchers = new Set<(e: GameEvent) => void>();
  private readonly w: World;
  private telling = false;
  /** Asked for many times between two steps, and not cheap. undefined = has to be worked out. */
  private insight: Insight | null | undefined;
  private cityNow: CityGlance | null | undefined;

  private constructor(readonly book: Rulebook, state: GameState) {
    this.w = new World(book, state);
  }

  /** `won`: the stamps of the game before (`state.album.won`). Whoever starts over keeps the album. */
  static start(seed = 1, book = BOOK, won: Readonly<Record<string, number>> = {}): Game {
    return new Game(book, newState(seed, book, won));
  }

  /** From `save()`, or from whatever somebody has pasted. Build the picture anew from `state` afterwards. */
  static load(save: string, book = BOOK): Loaded {
    const read = unpack(save, book);
    return read.ok ? { ok: true, game: new Game(book, read.state) } : read;
  }
  /** The same for a save that `load` calls damaged: if only a letter of it has changed, most of the time all of the game is still there. */
  static mend(save: string, book = BOOK): Loaded {
    const read = unpack(save, book, undefined, undefined, true);
    return read.ok ? { ok: true, game: new Game(book, read.state) } : read;
  }

  save(): string {
    return pack(this.w.state);
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    const n = Math.ceil(dt / LONGEST_STEP - 1e-9);
    for (let i = 0; i < n; i++) this.oneStep(dt / n);
  }

  private oneStep(dt: number): void {
    const { w } = this;
    w.state.time += dt;
    stepBreath(w, dt);
    w.eachBus((bus) => stepBus(w, bus, dt));
    for (const act of w.acts) act.step?.(w, w.layer(act), dt);
    this.stick(waited(w.state, dt));
    this.tell();
  }

  /** Null = done. Otherwise nothing has changed, and this is why. (Only the album remembers who was turned away.) */
  do(c: Command): Refusal | null {
    const answer = this.answer(c);
    if (answer === null) for (const act of this.w.acts) act.touched?.(this.w, this.w.layer(act), c);
    this.stick(answered(this.w.state, c, answer));
    this.tell();
    return answer;
  }

  private answer(c: Command): Refusal | null {
    const { w } = this;
    if (Object.hasOwn(DO, c.type)) return (DO[c.type as BaseCommand['type']] as (w: World, c: Command) => Refusal | null)(w, c);
    for (let i = w.acts.length - 1; i >= 0; i--) {
      const act = w.acts[i]!;
      const answer = act.command?.(w, w.layer(act), c);
      if (answer !== undefined) return answer;
    }
    return 'no-such-command';
  }

  private stick(ids: readonly StampId[]): void {
    for (const id of ids) this.w.emit({ type: 'stamp', id });
  }

  /** Every event, in order: for logs, bots and tests. Returns the function that stops it. */
  watch(fn: (e: GameEvent) => void): () => void {
    this.watchers.add(fn);
    return () => void this.watchers.delete(fn);
  }

  private tell(): void {
    this.insight = undefined;
    this.cityNow = undefined;
    const { outbox } = this.w;
    if (this.telling || outbox.length === 0) return;
    this.telling = true;
    try {
      for (let e = outbox.shift(); e; e = outbox.shift()) {
        // First of all, so that a listener who saves now has them in the save.
        this.stick(happened(this.w.state, e));
        for (const fn of [...this.watchers]) fn(e);
        (this.events.emit as (name: string, e: GameEvent) => void).call(this.events, e.type, e);
      }
    } finally {
      this.telling = false;
    }
  }

  // What there is to see

  get state(): Frozen<GameState> {
    return this.w.state;
  }

  /** The bus under the player's hand. What is asked without a bus is about this one: `src/game/view.ts` makes a view of the game from another. */
  get bus(): Frozen<Bus> {
    return this.w.focus;
  }

  /** What follows from the state of a bus: people, room, numbers, effects in force. */
  live(bus: Frozen<Bus> = this.bus): Live {
    return this.w.live(bus as Bus);
  }

  /** 0 = at ease … 1 = the scream. */
  strain(bus: Frozen<Bus> = this.bus): number {
    return strainOf(this.w, bus as Bus);
  }
  strainParts(bus: Frozen<Bus> = this.bus): StrainParts {
    return strainParts(this.w, bus as Bus);
  }

  /** For the audio engine and the pictures: place in the bar, seconds for a bar at the present speed, start of the exhale. */
  get breath(): { bar: number; phase: number; period: number; exhale: number; air: number } {
    const { bar, phase, rate } = this.w.state.breath;
    return { bar, phase, period: 1 / rate, exhale: EXHALE, air: air(phase) };
  }

  /** How good this very moment is for a shove. */
  get moment(): Moment {
    return judge(this.w.state.breath.phase, this.live().sheet.window * this.w.state.options.window);
  }

  /** The strain right after letting go now: from 1 on the bus would scream. For worried faces at the door, and for bots. */
  get risk(): number {
    return riskOf(this.w, this.bus as Bus);
  }

  /** How flat the one in the hand is pressed, 0..1. */
  get charge(): number {
    return chargeOf(this.w, this.bus as Bus);
  }

  /** 0 = room behind this opening, 1 = jammed. */
  tight(opening: string): number {
    return tightness(this.w, this.bus as Bus, opening);
  }

  /** What pulling away now would bring. */
  get worth(): Receipt {
    const bus = this.bus as Bus;
    const riders = ridersOf(this.w, bus);
    const fallen = hangingOut(bus, this.live(bus).sheet.spill, riders);
    return receiptOf(this.w, bus, riders.slice(0, riders.length - fallen.length), fallen);
  }
  /** What is going on at this stop. Null at most of them. */
  get mood(): Glance | null {
    return glanceAt(this.w, this.bus as Bus, this.bus.trip.mood === null ? 0 : this.worth.mood);
  }
  /** Act II: air, vents, the hand in the dough and the conductors. Null before it. */
  get belly(): Belly | null {
    return bellyOf(this.w);
  }
  /** Act III: the buses inside, who drives them, and what they are doing to each other. Null before it. */
  get inside(): Insight | null {
    if (this.insight === undefined) this.insight = insightOf(this.w);
    return this.insight;
  }
  /** Act IV: the giant at the door, the rule of the place, and the map. Null before it. */
  get city(): CityGlance | null {
    if (this.cityNow === undefined) this.cityNow = glanceAtCity(this.w);
    return this.cityNow;
  }
  /** Night Shift: clock, score, wishes, and who has come along. Null in the story. */
  get night(): NightGlance | null {
    return glanceAtNight(this.w);
  }
  get mayPullAway(): boolean {
    return mayPullAway(this.w, this.bus as Bus);
  }

  get goal(): Goal | null {
    return goalOf(this.w);
  }
  /** The stamp album, page by page. */
  get album(): AlbumGlance {
    return glanceAtAlbum(this.w.state);
  }
  get wall(): Wall {
    return wallOf(this.w);
  }

  /** For tests and the test hook, and for the stamps that a night brings home: change anything by hand. */
  tamper(fn: (state: GameState, w: World) => void): void {
    fn(this.w.state, this.w);
    this.w.sync();
    this.tell();
  }
}

/** The data and rules of the game as it is shown, and with all acts that have rules. They read each other's saves up to the act that both have. */
export const BOOK: Rulebook = makeRulebook(ACTS.slice(0, SHOWN));
export const WHOLE: Rulebook = SHOWN < ACTS.length ? makeRulebook(ACTS) : BOOK;
