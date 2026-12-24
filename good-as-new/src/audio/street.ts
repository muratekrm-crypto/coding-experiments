/**
 * The street in front of the shop: no recording and no loop, but some twenty neighbours with habits.
 *
 *   const street = new Street(sound, room);      // `room` is the `Surroundings` of room.ts
 *   street.tick(dt);                             // every frame, after `room.tick`
 *   if (street.praying) radio.level(0.2);        // a call to prayer is in the air, and radios go down
 *   street.startle();                            // something banged: sparrows off, dogs on
 *   street.toot(at);                             // whoever drives off there says thank you with the horn
 *
 * Each neighbour is a habit in `street-habits.ts`: a generator that does something, says for how
 * many seconds it then has other things to do, and looks at the clock, the calendar and the sky
 * before it goes on. What they need to be heard is a mouth, and there are only a few of those. Who
 * gets none lets it be, as people do when others are already making a noise.
 */
import { FAR_OUTPUTS } from './dsp/air-far.ts';
import type { FarParams } from './dsp/air-far.ts';
import type { Cry, Song } from './dsp/air-throat.ts';
import { Rand } from './dsp/core.ts';
import type { Score } from './dsp/hit-events.ts';
import type { Phrase } from './dsp/hit.ts';
import type { AudioGraph, Spot, VoiceHandle } from './graph.ts';
import type { Around, Surroundings } from './room.ts';
import { horn } from './street-cries.ts';
import { HABITS } from './street-habits.ts';
import type { Habit, HabitId, Town } from './street-habits.ts';

/**
 * Along a street with walls on both sides a sound carries further than in the open field for which
 * the graph lets it fade.
 */
const CARRIES = 2.6;
/** Sounds from so many places at once. More would be a wall, and cost more than the car. */
const MOUTHS = 6;
/** Seconds between two looks at where a mouth is and how it can be heard. */
const LOOK = 0.05;
/** A thing is told again for so long, because the graph keeps only the latest message of a frame. */
const REPEAT = 0.12;
/** Seconds after its last sound in which nobody else gets a mouth: the echo has to come home first. */
const REST = 1.1;

/**
 * A horn as old as the car: how loud it is at its bumper and how much of it the walls give back. It has
 * to be heard over the engine that takes it away, from behind a shutter.
 */
const THANKS = { level: 2, loud: 5, bright: 7000, echo: 0.55 } as const;
/** Beside the neighbours, somebody who was in the shop a minute ago. */
export type Who = HabitId | 'customer';

/** One of those who can be heard at the same time. */
export class Mouth {
  spot: Spot = [0, 0, 0];
  /** Beside what the way here takes: how loud and bright it leaves its own door. */
  loud = 1;
  bright = 12000;
  echo = 0.3;
  /** When it is free again. */
  until = -Infinity;
  owner: Who | null = null;
  readonly #voice: VoiceHandle<'far'>;
  readonly #ids: { next: number };
  #phrases: { it: Phrase; born: number }[] = [];
  #songs: { it: Song; born: number }[] = [];
  #now = 0;
  #placed = false;
  #runs = false;

  constructor(voice: VoiceHandle<'far'>, ids: { next: number }) {
    this.#voice = voice;
    this.#ids = ids;
  }

  hit({ bodies, blows }: Score): void {
    this.#phrases = this.#phrases.filter(({ born }) => this.#now - born < REPEAT);
    this.#phrases.push({ it: { id: ++this.#ids.next, bodies, blows }, born: this.#now });
    this.#voice.set({ phrases: this.#phrases.map(({ it }) => it) });
  }

  sing(cries: readonly Cry[]): void {
    this.#songs = this.#songs.filter(({ born }) => this.#now - born < REPEAT);
    this.#songs.push({ it: { id: ++this.#ids.next, cries }, born: this.#now });
    this.#voice.set({ songs: this.#songs.map(({ it }) => it) });
  }

  run(machine: Pick<FarParams, 'machine' | 'speed' | 'load'>): void {
    this.#runs = true;
    this.#voice.set({ ...machine, on: true });
  }

  halt(): void {
    if (this.#runs) this.#voice.set({ on: false });
    this.#runs = false;
  }

  roll(open: number): void {
    this.#voice.set({ shutter: open });
  }

  take(owner: Who, now: number, seconds: number): void {
    this.owner = owner;
    this.until = now + seconds;
    this.#placed = false;
  }

  /** Where it is now and what of it arrives. */
  look(now: number, room: Surroundings): void {
    this.#now = now;
    if (now > this.until) this.halt();
    if (now > this.until + REST) {
      this.owner = null;
      return;
    }
    const { spot, loud, bright } = room.arrive(this.spot);
    this.#voice.move(FAR_OUTPUTS[0], spot, this.#placed ? LOOK * 1.5 : 0);
    this.#placed = true;
    const snow = room.now.snow;
    this.#voice.set({ loud: CARRIES * loud * this.loud * room.calm, bright: 1 / (1 / bright + 1 / this.bright), echo: this.echo * (1 - 0.8 * snow) });
  }

  stop(): void {
    this.#voice.stop();
  }
}

export interface StreetOptions {
  seed?: number;
  /** What happened out there, for tools and tests. */
  heard?: (who: Who, what: string, at: Spot) => void;
}

export class Street {
  readonly #room: Surroundings;
  readonly #mouths: readonly Mouth[];
  readonly #people: { id: HabitId; life: Generator<number, void, void>; wait: number }[];
  readonly #heard: StreetOptions['heard'];
  readonly #town: Town;
  #now = 0;
  #look = 0;
  #prayer = -Infinity;

  constructor(graph: AudioGraph, room: Surroundings, { seed = 1, heard }: StreetOptions = {}) {
    this.#room = room;
    this.#heard = heard;
    // Counts on through all mouths. A voice only asks that it rises.
    const ids = { next: 0 };
    this.#mouths = Array.from({ length: MOUTHS }, () => new Mouth(graph.voice('far', { spots: { [FAR_OUTPUTS[0]]: [0, 2, 12] } }), ids));
    const street = this;
    this.#town = {
      get now() { return street.#now; },
      get around() { return room.now as Readonly<Around>; },
      get wet() { return room.wet; },
      get praying() { return street.praying; },
      news: { tea: -Infinity, stranger: -Infinity, bang: -Infinity, answer: -Infinity },
      take: (id, seconds, how) => street.#take(id, seconds, how),
      say: (id, what, at) => street.#heard?.(id, what, at),
      pray: (seconds) => {
        street.#prayer = Math.max(street.#prayer, street.#now + seconds);
      },
    };
    this.#people = (Object.entries(HABITS) as [HabitId, Habit][]).map(([id, habit], k) => ({
      id, life: habit(this.#town, new Rand((seed + 1) * 7919 + k * 104729)), wait: 0,
    }));
  }

  /** Somewhere in the town they are calling to prayer. */
  get praying(): boolean {
    return this.#now < this.#prayer;
  }

  /** Something banged in or in front of the shop: the birds are gone and the dogs want to know. */
  startle(): void {
    this.#town.news.bang = this.#now;
  }

  /**
   * Two short ones on the horn, from somebody who drives off and is content. That is heard in any case:
   * if everybody has something to say just then, whoever is nearly done with it stops.
   */
  toot(at: Spot): void {
    const { cries, seconds } = horn(new Rand(Math.round(this.#now * 100) + 11), true, 2);
    const how = { at, ...THANKS };
    let mouth = this.#take('customer', seconds, how);
    if (mouth === null) {
      const done = this.#mouths.reduce((a, b) => (b.until < a.until ? b : a));
      done.halt();
      done.owner = null;
      mouth = this.#take('customer', seconds, how);
    }
    mouth?.sing(cries.map((cry) => ({ ...cry, level: cry.level * THANKS.level })));
    this.#heard?.('customer', 'toots', at);
  }

  tick(dt: number): void {
    // After a pause of the game nobody catches up on what they missed.
    const seconds = Math.min(0.25, Math.max(0, dt));
    this.#now += seconds;
    for (const one of this.#people) {
      one.wait -= seconds;
      if (one.wait > 0) continue;
      const { value, done } = one.life.next();
      one.wait = done ? Infinity : value;
    }
    this.#look -= seconds;
    if (this.#look > 0) return;
    this.#look = LOOK;
    for (const mouth of this.#mouths) mouth.look(this.#now, this.#room);
  }

  /** Ends all of it for good. */
  stop(): void {
    for (const mouth of this.#mouths) mouth.stop();
  }

  #take(id: Who, seconds: number, { at, loud = 1, bright = 12000, echo = 0.3 }: Parameters<Town['take']>[2]): Mouth | null {
    // Its own mouth again, if it still has one: that is how somebody goes on.
    const mouth = this.#mouths.find(({ owner }) => owner === id) ?? this.#mouths.find(({ owner }) => owner === null);
    if (!mouth) return null;
    const fresh = mouth.owner !== id;
    Object.assign(mouth, { spot: at, loud, bright, echo });
    if (fresh) mouth.take(id, this.#now, seconds);
    else mouth.until = Math.max(mouth.until, this.#now + seconds);
    mouth.look(this.#now, this.#room);
    return mouth;
  }
}
