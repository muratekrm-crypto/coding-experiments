/**
 * The visit without a picture: a shop with a game in it and a car in its bay, and papers that lie there until a
 * test says what somebody does with them. Whatever is answered is answered at once.
 */
import { Object3D, PerspectiveCamera, Ray, Vector3 } from 'three';
import type { YouEvent } from '../../src/content/story/index.ts';
import type { Action, Game, GameEvent, Grade, PersonId, SlotId } from '../../src/sim/index.ts';
import type { Papers } from '../../src/world/scenes/shop/visit/papers.ts';
import { Visiting } from '../../src/world/scenes/shop/visit/visiting.ts';
import type { ActId } from '../../src/content/story/acts.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';

/** A paper that lies there. */
export interface Sheet {
  readonly name: 'ask' | 'verdict' | 'say' | 'bill' | 'old' | 'theirs' | 'hear' | 'tin' | 'leaf';
  /** What stands on it, as the game has written it. */
  readonly options: Record<string, unknown>;
  part: string | null;
  pointing: boolean;
  holds: boolean;
  /** What is ticked on a card. */
  filled: unknown;
  /** What somebody does with it. Null: puts it away. */
  answers(what: unknown): void;
}

/** A promise that doesn't wait for the next moment: nobody in here has the time. */
function soon<T>(): { promise: Promise<T>; settle(what: T): void } {
  const waiting: ((what: T) => void)[] = [];
  let told: { what: T } | null = null;
  const settle = (what: T): void => {
    if (told !== null) return;
    told = { what };
    for (const one of waiting) one(what);
  };
  const promise = { then(done: (what: T) => unknown) {
    const next = soon<unknown>();
    const goes = (what: T): void => next.settle(done(what));
    if (told === null) waiting.push(goes);
    else goes(told.what);
    return next.promise;
  } };
  return { promise: promise as unknown as Promise<T>, settle };
}

export class Desk {
  readonly #lies: Sheet[] = [];
  /** Everything that has ever lain there. */
  readonly seen: Sheet['name'][] = [];
  /** The day on the calendar, as long as it is held before your eyes. */
  hangs: number | null = null;
  /** What stands on Sabri's slate, and what nobody has to be told any more. */
  slate: string | null = null;
  readonly known = new Set<string>();

  get lies(): readonly Sheet[] {
    return this.#lies;
  }

  get top(): Sheet | null {
    return this.#lies.at(-1) ?? null;
  }

  #lay(name: Sheet['name'], options: object): { sheet: Sheet; promise: Promise<never>; close(): void } {
    const { promise, settle } = soon<never>();
    const sheet: Sheet = { name, options: options as Record<string, unknown>, part: null, pointing: false, holds: false, filled: null, answers: (what) => {
      const at = this.#lies.indexOf(sheet);
      if (at < 0) return;
      this.#lies.splice(at, 1);
      settle(what as never);
    } };
    this.#lies.push(sheet);
    this.seen.push(name);
    return { sheet, promise, close: () => sheet.answers(null) };
  }

  readonly papers: Papers = {
    covered: false,
    ask: (options: object) => {
      const { promise, close } = this.#lay('ask', options);
      return { answer: promise, close };
    },
    verdict: (options: object) => {
      const { sheet, promise, close } = this.#lay('verdict', options);
      sheet.pointing = true;
      return {
        done: promise, close, part: (name: string | null) => { sheet.part = name; }, hold: (on: boolean) => { sheet.holds = on; },
        get filled() { return sheet.filled; }, fill: (what: unknown) => { sheet.filled = what; },
      };
    },
    say: (options: object) => {
      const { sheet, promise, close } = this.#lay('say', options);
      return { said: promise, close, get pointing() { return sheet.pointing; }, part: (name: string | null) => { sheet.part = name; }, hold: (on: boolean) => { sheet.holds = on; } };
    },
    bill: (options: object) => {
      const { promise, close } = this.#lay('bill', options);
      return { done: promise, close, own() {} };
    },
    theirs: (options: object) => {
      const { promise, close } = this.#lay('theirs', options);
      return { back: promise, close };
    },
    old: (options: object) => {
      const { promise, close } = this.#lay('old', options);
      return { given: promise, close };
    },
    hear: (options: object) => {
      const { promise, close } = this.#lay('hear', options);
      return { answer: promise, close };
    },
    tin: (options: object) => {
      const { promise, close } = this.#lay('tin', options);
      return { shut: promise, close };
    },
    calendar: { show: (today: { day: number }, tomorrow: object | null = null) => {
      const { sheet, promise, close } = this.#lay('leaf', { today, tomorrow });
      this.hangs = today.day;
      // A leaf that has been torn off leaves the calendar where it is, with the next day on it.
      return { torn: promise.then((yes) => yes ?? false), close: () => { this.hangs = null; close(); }, tear: () => sheet.answers(true) };
    } },
    tag: { show() {} },
    hints: { wait: ({ name }: { name: string }) => { this.slate = name; }, did: (name: string) => { this.known.add(name); this.slate = null; }, never: () => { this.slate = null; } },
  } as unknown as Papers;
}

/** The shop as a visit sees it. The game may be closed and opened again: then it is another one with the same things in it. */
export function stand(game: () => Game, desk = new Desk()) {
  const things = new Things();
  const pad = new Object3D();
  const chain = { goal: 1, held: false, pull(share: number) { chain.goal = Math.min(1, Math.max(0, chain.goal + share)); } };
  const camera = new PerspectiveCamera();
  let car: string | null = null;
  /** What people still have to say, one after the other. */
  const turns: { who: PersonId }[] = [];
  /** Who speaks, where the head of whoever has come is and where their face is turned to, what they do, where they have put their notebook, and what they have been told by you. */
  const cast = {
    here: true, speaker: null as PersonId | null, head: null as Vector3 | null, ahead: null as Vector3 | null, act: null as ActId | null, book: null as Vector3 | null, told: [] as YouEvent[],
    troupe: { face: () => cast.head?.clone() ?? null, facing: () => cast.ahead?.clone() ?? null, all: { has: () => cast.here, get: () => ({ person: { things: { where: () => (cast.book === null ? 'worn' : 'left'), at: () => cast.book } }, plays: { now: { asked: cast.act === null ? null : { does: cast.act } } } }) } }, does(event: YouEvent) { cast.told.push(event); }, asks: () => false, director: { hasMore: (who: string) => turns.some((one) => one.who === who) },
  };
  const brought: { slot: SlotId; grade: Grade }[] = [];
  const verbs = { tool: null as string | null, work: { here: false }, add() {}, take(tool: string | null) { verbs.tool = tool; } };
  const bay = () => (car === null ? null : { id: car, spot: 'bay', signals: { get rpm() { return game().state.cars[car!]!.live.running ? 800 : 0; } }, view: { isOpen: () => 0 } });
  const shop = {
    get game() { return game(); },
    things, papers: desk.papers, stage: { camera },
    cars: { get bay() { return bay(); } },
    day: { passes: true, kept: { coming: [], leaving: [] }, give() {} }, chain,
    room: { small: { find: () => pad } },
    hands: { verbs, parts: { bring: (slot: SlotId, grade: Grade) => brought.push({ slot, grade }) }, get on() { return bay(); } },
    player: { input: { pressed: () => false, bindings: { keys: () => ['KeyC'] } }, pointer: { locked: false, mode: 'look', at: { x: 0, y: 0 }, ray: () => new Ray(new Vector3(), new Vector3(0, 0, -1)) }, rig: { eye: new Vector3(), yaw: 0, pitch: 0, look: { yaw: 0, pitch: 0 }, dock: null, way: null, turn() {} }, leave: () => {} },
    part: (name: string) => (name === 'cast' ? cast : undefined), done() {}, note() {},
  } as unknown as Shop;
  const visit = new Visiting(shop, desk.papers);
  return {
    desk, visit, shop, brought, pad, chain, turns, cast,
    /** Whose car stands in the bay. */
    stands(id: string | null): void { car = id; },
    /** Time passes for the papers. The rules have their own. */
    waits(seconds: number, events: readonly GameEvent[] = []): void {
      for (const event of events) visit.hear(event);
      for (let t = 0; t < seconds; t += 0.1) visit.step(0.1);
    },
    /** Takes the pad, points, chooses, turns the price and tears it off. */
    claims({ slot, action, price, grade }: { slot: SlotId | null; action: Action; price: number; grade?: Grade }): void {
      if (desk.top?.name !== 'verdict') visit.card();
      if (slot !== null) visit.pointing.meant(slot);
      desk.top!.answers({ action, price: action === 'later' ? null : price, ...(grade !== undefined && { grade }) });
    },
  };
}
export type Stand = ReturnType<typeof stand>;
