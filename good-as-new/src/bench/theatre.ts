/**
 * Plays a tape in the real shop: a game that somebody has lived in words (`tests/cast/tape.ts`). It does
 * what they did, when they did it, from where they stood, and everything else is the game itself: its
 * rules, its director, its people. What takes longer in here than in words is waited for.
 */
import { Vector3 } from 'three';
import type { YouEvent } from '../content/story/index.ts';
import type { CarId, Command, GameState, PersonId } from '../sim/index.ts';
import type { Cast } from '../world/scenes/cast.ts';
import type { TroupeNow } from '../world/scenes/cast/troupe.ts';
import type { Shop } from '../world/scenes/shop.ts';

/** One thing you have done, or where you have gone, and the second of the story it was. */
export type Done = { readonly at: number } & ({ readonly command: Command } | { readonly you: YouEvent } | { readonly spot: string });

/** The beginning of a scene, with everything there is to know then: `Kept`, packed. */
export interface Bookmark {
  readonly id: string;
  readonly at: number;
  /** The first thing done after it. */
  readonly next: number;
  readonly kept: string;
}

export interface Tape {
  readonly seed: number;
  readonly last: number;
  readonly done: readonly Done[];
  readonly scenes: readonly Bookmark[];
}

interface Kept {
  readonly game: string;
  readonly story: string;
  readonly told: Record<string, unknown>;
  readonly troupe: TroupeNow;
  readonly spot: string;
  readonly bay: CarId | null;
}

/** Where you stand, and what you look at when nobody speaks. Metres; the car stands at nought. */
const SPOTS: Readonly<Record<string, readonly [x: number, z: number, look: readonly [number, number, number]]>> = {
  chain: [1.35, 3.1, [-0.2, 1.1, 5.4]], waits: [1.5, 2.7, [-0.4, 1.2, 7]], out: [0.5, 7.6, [-0.6, 1.3, 2]],
  front: [0.1, -2.95, [0, 0.95, -1.2]], left: [-1.5, -1.15, [0, 0.85, -1.2]], right: [1.5, -0.95, [0, 0.85, -1.2]],
  rear: [-0.5, 2.9, [0, 0.9, 1.6]], inside: [-1.45, 0.3, [-0.2, 1, -0.2]], under: [0.1, -2.95, [0, 0.4, -1.2]],
};
/** Metres in a second, and how much of what is left a head turns in one. */
const WALKS = 1.5;
const TURNS = 3.2;
/** Seconds after which it isn't waited for any more, and that somebody is looked at who has spoken. */
const PATIENCE = 45;
const LISTENS = 1.2;
/** And whoever has just begun something, if he means you, or if you have nothing in your hands. */
const NOTICES = 5;
const IDLE: ReadonlySet<string> = new Set(['chain', 'waits', 'out']);
const OPEN = 0.6;
/** Seconds until somebody's car goes, if they are in it by then: as long as it takes to put everybody where they were. */
const GOES = 3;

const unpacked = async (text: string): Promise<Kept> => {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json() as Promise<Kept>;
};

export class Theatre {
  readonly tape: Tape;
  /** Off, and you walk about in it yourself. */
  walks = true;
  /** What it gave up waiting for. */
  readonly missed: string[] = [];
  readonly #shop: Shop;
  readonly #cast: Cast;
  #next = 0;
  /** Seconds since the last thing was done, and until the next one was. */
  #since = 0;
  #at = 0;
  #spot = 'chain';
  #heard = { who: '', ago: Infinity };

  constructor(tape: Tape, shop: Shop, cast: Cast) {
    [this.tape, this.#shop, this.#cast] = [tape, shop, cast];
  }

  get over(): boolean {
    return this.#next >= this.tape.done.length;
  }

  /** To the nth time a scene of this name begins. */
  async goes(id: string, nth = 0): Promise<void> {
    const mark = this.tape.scenes.filter((one) => one.id === id)[nth];
    if (mark === undefined) throw new Error(`There is no scene "${id}" on this tape, only ${[...new Set(this.tape.scenes.map((one) => one.id))].join(', ')}`);
    const { game, story, told, troupe, spot, bay } = await unpacked(mark.kept);
    const [x, z, look] = this.#place(spot);
    const shop = this.#shop;
    shop.open(game);
    const { state } = shop.game;
    const cast = { told, story, troupe, held: [], before: null };
    shop.stand({ title: false, x, z, ...turnTo(new Vector3(x, 1.6, z), new Vector3(...look)), shutter: state.days.stage === 'open' ? 1 : 0, parts: { cast } });
    this.#parks(state, bay, troupe);
    [this.#next, this.#at, this.#since, this.#spot] = [mark.next, mark.at, 0, spot];
  }

  /** Whoever has paid and isn't here any more has taken his car with him. Whoever is, is about to. */
  #parks({ days, jobs }: GameState, bay: CarId | null, { people }: TroupeNow): void {
    const { cars, day } = this.#shop;
    if (bay !== null) cars.put(bay, 'bay');
    const free = ['apron', 'kerb', 'wall'] as const;
    let i = 0;
    for (const { car, who, stage, how, job } of days.callers) {
      if (stage === 'expected' || stage === 'gone' || how === 'foot' || car === bay || cars.get(car) !== null || i === free.length) continue;
      const done = job !== null && jobs.find(({ id }) => id === job)?.stage === 'done';
      if (done && people[who] === undefined) continue;
      if (done && cars.bay === null) cars.put(car, 'bay');
      else cars.put(car, free[i++]!);
      if (done) day.kept = { ...day.kept, leaving: [...day.kept.leaving, { car, how, left: GOES }] };
    }
  }

  /** Before the shop moves. */
  step(dt: number): void {
    this.#since += dt;
    for (let next = this.tape.done[this.#next]; next !== undefined; next = this.tape.done[this.#next]) {
      if (this.#since < next.at - this.#at) break;
      const late = this.#since - (next.at - this.#at);
      if (!this.#may(next)) {
        if (late < PATIENCE) break;
        this.missed.push(`${next.at.toFixed(1)} ${JSON.stringify(next)}`);
      } else this.#does(next);
      [this.#at, this.#since] = [next.at, 0];
      this.#next++;
    }
    if (this.walks) this.#moves(dt);
  }

  /** Whether the shop is as far as they were when they did it. */
  #may(done: Done): boolean {
    if (!('command' in done)) return true;
    const { game: { state }, cars } = this.#shop;
    const { command } = done;
    if ('car' in command) return cars.bay?.id === command.car && cars.bay.rolls.going === null;
    if ('job' in command) return state.jobs.some(({ id }) => id === command.job) && !this.#cast.director.busy;
    return !this.#cast.director.busy;
  }

  #does(done: Done): void {
    const { game, chain, cars } = this.#shop;
    if ('spot' in done) this.#spot = done.spot;
    else if ('you' in done) {
      if (done.you.type === 'you.pulls') chain.once();
      // Whoever goes out goes out: that is seen by itself.
      else if (done.you.type !== 'you.leaves' && done.you.type !== 'you.returns') this.#cast.does(done.you);
    } else if (done.command.type === 'day.end') chain.set(0);
    else {
      if ('by' in done.command && done.command.by === 'you' && cars.bay !== null) for (const door of ['bonnet', 'stay']) cars.bay.view.open(door, 1);
      try {
        game.dispatch(done.command);
      } catch (error) {
        this.missed.push(`${done.at.toFixed(1)} ${done.command.type}: ${(error as Error).message}`);
      }
    }
  }

  #place(spot: string): (typeof SPOTS)[string] {
    return SPOTS[spot] ?? SPOTS['front']!;
  }

  /** Whoever has begun something just now. */
  #stirs(): PersonId | null {
    const { troupe, director: { story } } = this.#cast;
    let [who, since]: [PersonId | null, number] = [null, story.now - NOTICES];
    for (const [name, { plays: { now: { asked } } }] of troupe.all) {
      if (asked === null || asked.since < since || !(IDLE.has(this.#spot) || asked.at === 'you' || asked.looks === 'you')) continue;
      [who, since] = [name, asked.since];
    }
    return who;
  }

  /** One walks there, and looks at whoever speaks. */
  #moves(dt: number): void {
    const { chain, player: { rig } } = this.#shop;
    const { body } = rig.walker;
    let [x, z, look] = this.#place(this.#spot);
    // Nobody goes out through a shutter.
    if (this.#spot === 'out' && chain.goal < OPEN) [x, z, look] = this.#place('chain');
    const [dx, dz] = [x - body.x, z - body.z];
    const far = Math.hypot(dx, dz);
    if (far > 0.05) {
      const step = Math.min(far, WALKS * dt) / far;
      Object.assign(body, { x: body.x + dx * step, z: body.z + dz * step, vx: 0, vz: 0 });
    }
    const speaks = this.#cast.speaker ?? this.#stirs();
    this.#heard = speaks === null ? { ...this.#heard, ago: this.#heard.ago + dt } : { who: speaks, ago: 0 };
    const { troupe, room } = this.#cast;
    const spoken = this.#heard.ago < LISTENS ? troupe.face(this.#heard.who) : null;
    // Nobody stares at a wall because there is somebody behind it.
    const face = spoken !== null && room.sees(spoken) ? spoken : null;
    const { yaw, pitch } = turnTo(rig.eye, face ?? new Vector3(...look));
    const by = 1 - Math.exp(-TURNS * dt);
    rig.look.yaw += Math.atan2(Math.sin(yaw - rig.look.yaw), Math.cos(yaw - rig.look.yaw)) * by;
    rig.look.pitch += (pitch - rig.look.pitch) * by;
  }
}

function turnTo(from: Vector3, to: Vector3): { yaw: number; pitch: number } {
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}
