/**
 * Everybody who is here. Every beat the director says who does what, and here somebody is found for
 * each of them, comes in through the street if they weren't there, does it, says it, and goes out through
 * the street again. Knows neither a renderer nor the shop, only the `Room` it plays in.
 */
import { Vector3 } from 'three';
import { ACTS } from '../../../content/story/acts.ts';
import { SPOTS } from '../../../content/story/places.ts';
import { FRONTS, PLOTS } from '../../../content/places/street.ts';
import type { Plot } from '../../../content/places/street.ts';
import type { NoiseKind } from '../../../sim/car/signals.ts';
import type { PersonId } from '../../../sim/index.ts';
import type { Intent, Speech, Story } from '../../../story/index.ts';
import type { Facts } from '../../../content/story/types.ts';
import type { Person } from '../../people/act.ts';
import { yawOf } from '../../people/puppet-moves.ts';
import { stillAt, stillSays } from './patience.ts';
import { Performer } from './performer.ts';
import type { PerformerNow } from './performer.ts';
import type { PersonNow } from '../../people/act.ts';
import { seedOf } from './people.ts';
import { before } from './lanes.ts';
import type { Lane } from './lanes.ts';
import type { Room } from './room.ts';
import { goesOn } from './speech.ts';
import type { Caption, Mouth } from './speech.ts';

/** What the troupe needs of a director: `Director` is one. */
export interface Directs {
  readonly people: readonly Intent[];
  readonly story: Story;
  readonly facts: Pick<Facts, 'open' | 'number'>;
}

/** Somebody with a voice, made for this part. */
export interface Actress {
  readonly person: Person;
  readonly mouth: Mouth | null;
}

export interface Company {
  readonly room: Room;
  /** Null until they have been fetched: they come as soon as they are there. */
  makes(who: PersonId): Actress | null;
  /** They have gone, and nobody can see them any more. */
  goes(who: PersonId): void;
  shows(caption: Caption): void;
  /** 0 a quiet shop, 1 beside a compressor. */
  din(): number;
}

export interface TroupeNow {
  readonly people: Readonly<Record<string, { now: PerformerNow; person: PersonNow; leaves: boolean }>>;
}

/** Not people, although they do things: light, the street, a cat. */
const NOBODY: ReadonlySet<string> = new Set(['shop', 'street', 'cat', 'gap', 'rain', 'tow']);
const FIRST: readonly Intent[] = [
  { who: 'sabri', does: 'sabri.sits', at: 'stool', with: null, looks: 'nothing', says: null, since: -1 },
  { who: 'hayri', does: 'hayri.shoes', at: 'outside', with: null, looks: 'floor', says: null, since: -1 },
];
/** Where people come from: the first of these that you can't see. The street goes on to the left, to the arch. */
const FROM: readonly (readonly [number, number])[] = [[-5.6, 9.4], [6.4, 9.4], [-9, 9.7], [-14, 9.9], [-20, 10], [-30, 10]];
/** Seconds after the first light, or after a load, in which whoever is said to be here has been here before. */
const DAWN = 3;
/** Inside the doors of the others in the street, metres. Whoever has one comes out of it and goes back in. */
const INSIDE = 1.1;
const DOORS = new Map(Object.values(PLOTS as Readonly<Record<string, Plot>>).flatMap(({ who, door, side }): [PersonId, Vector3][] =>
  (who === undefined || door === undefined || side === 'ours' ? [] : [[who, new Vector3((door[0] + door[1]) / 2, 0, FRONTS.theirs + INSIDE)]])));
/** Near enough to it that nobody sees where he went. */
const AT_DOOR = 0.5;
/** Half a car, metres: whatever lies within that and doesn't lie on the floor lies on it. */
const ON_IT = [0.9, 2.1] as const;
/** How far a beat is ahead of the clock that is told to wait. */
const HOLD = 0.35;

interface One extends Actress {
  readonly plays: Performer;
  /** The director has let them go, and they are on their way. */
  leaves: boolean;
}

/** What one does with a car that rolls. */
const WITH_IT: ReadonlySet<string> = new Set(['pushes', 'gets_in', 'gets_out']);

export class Troupe {
  readonly all = new Map<PersonId, One>();
  /** Whoever sits at a wheel although nobody has said a word about them yet, or any more. */
  readonly drives = new Set<PersonId>();
  readonly #company: Company;
  /** Seconds since the shop has been open. */
  #open = Infinity;
  /** Seconds that a sentence has been waiting for whoever says it. */
  #waited = 0;
  #speech = -1;

  constructor(company: Company) {
    this.#company = company;
  }

  /** The eyes of somebody, for whoever looks at them. */
  face(who: string): Vector3 | null {
    const one = this.all.get(who as PersonId);
    if (one === undefined) return null;
    const { rig, moves } = one.person.puppet;
    return rig.joint('head').at.clone().applyAxisAngle(UP, moves.yaw / DEG).add(moves.root);
  }

  /** Is somebody before a car that is about to set off? Whoever sits in it or pushes it is where he belongs. */
  before(lane: Lane): boolean {
    return [...this.all.values()].some(({ person, plays }) => !plays.now.rides && !person.puppet.moves.sits && !person.doing.some((clip) => WITH_IT.has(clip)) && before(lane, person.puppet.moves.root));
  }

  /** Where the face of somebody is turned to. */
  facing(who: string): Vector3 | null {
    const one = this.all.get(who as PersonId);
    if (one === undefined) return null;
    const { rig, moves } = one.person.puppet;
    return new Vector3(0, 0, -1).applyQuaternion(rig.joint('head').world).applyAxisAngle(UP, moves.yaw / DEG);
  }

  /** Before the director counts on: whoever isn't done holds the clock. */
  holds({ story }: Directs): void {
    for (const [who, { plays }] of this.all) if (plays.still) stillAt(story, who, HOLD);
    const speech = story.mouth.now;
    if (speech === null || speech.how === 'does') return;
    const one = this.all.get(speech.who);
    if (one === undefined) return;
    const { says } = one.plays.now;
    if (says === null || says.since !== speech.since || !says.done) stillSays(story, HOLD);
  }

  pass(dt: number, { people, story, facts }: Directs): void {
    const here = new Set<PersonId>();
    this.#open = facts.open ? this.#open + dt : 0;
    const all = facts.open ? people : [...people, ...this.#early(people, facts.number)];
    for (const intent of all) {
      if (NOBODY.has(intent.who)) continue;
      here.add(intent.who);
      const one = this.all.get(intent.who) ?? this.#comes(intent);
      if (one === null) continue;
      one.leaves = false;
      if (one.plays.now.asked?.since !== intent.since || one.plays.now.asked.does !== intent.does || one.plays.now.asked.at !== intent.at) {
        const { does, at, with: thing, looks, since } = intent;
        // Whoever has been put there is at it already.
        one.plays.asks({ does, at, with: thing, looks, since });
      }
    }
    for (const who of this.drives) {
      here.add(who);
      if (!this.all.has(who)) this.#joins(who)?.plays.boards();
    }
    const speaker = this.#speaks(story, dt);
    for (const [who, one] of [...this.all]) {
      if (!here.has(who) && !one.leaves) {
        one.leaves = true;
        if (one.plays.now.asked?.at !== 'away' && !one.plays.now.rides && !this.#boards(one)) one.plays.asks({ does: 'any.leaves', at: 'away', with: null, looks: null, since: story.now }, DOORS.get(who));
      }
      one.plays.pass(dt, speaker === who ? null : speaker, this.#stirs(who));
      if (one.mouth !== null) {
        const { x, y, z } = this.face(who)!;
        one.mouth.move([x, y, z]);
        one.mouth.update(dt);
      }
      this.#clears(one);
      const { rides, asked } = one.plays.now;
      const { room } = this.#company;
      if (!one.leaves && asked?.at !== 'away') continue;
      const door = DOORS.get(who);
      const { at, now: { stage } } = one.plays;
      if (rides ? room.car(who) === null : at.z > 6 && (!room.sees(at) || (door !== undefined && (stage === 'rests' || door.distanceTo(at) < AT_DOOR)))) this.#leaves(who);
    }
  }

  /** A glass on a wing doesn't stay in the air when the car goes: whoever put it there has taken it away. */
  #clears({ person: { things } }: One): void {
    const [wide, long] = ON_IT;
    for (const car of this.#company.room.rolling()) {
      for (const [thing, at] of [...things.lying()]) {
        const { x, y, z } = new Vector3(...at).applyMatrix4(car.clone().invert());
        if (y > 0.4 && Math.abs(x) < wide && Math.abs(z) < long) things.hide(thing);
      }
    }
  }

  /** Somebody else who walks through the shop, as long as one sees him. */
  #stirs(who: PersonId): PersonId | null {
    for (const [other, { person: { puppet }, plays }] of this.all) if (other !== who && !puppet.still && !plays.now.rides && this.#company.room.sees(plays.at)) return other;
    return null;
  }

  /**
   * Before a shutter goes up nobody is anybody yet. But the old man has been sitting there all along, and on the
   * first morning somebody has been standing outside since eight. Nobody sees him sit down who has just gone home.
   */
  #early(people: readonly Intent[], number: number): Intent[] {
    const { room } = this.#company;
    return FIRST.filter(({ who, at }) => {
      if (people.some((one) => one.who === who && one.at !== 'away')) return false;
      if (number === 0) return true;
      if (who !== 'sabri') return false;
      if (this.all.has(who)) return this.all.get(who)!.plays.now.asked?.at === 'stool';
      const [x, , z] = SPOTS[at].at;
      return (x - room.you.x) * room.ahead.x + (z - room.you.z) * room.ahead.z < 0;
    });
  }

  /** He is on his way into his car, and the last word about him was that he drives off. */
  #boards({ plays: { now } }: One): boolean {
    return now.asked !== null && (now.asked.at === 'seat' || ACTS[now.asked.does].like === 'gets_in');
  }

  #joins(who: PersonId): One | null {
    const made = this.#company.makes(who);
    if (made === null) return null;
    const { room } = this.#company;
    const one: One = { ...made, plays: new Performer(who, made.person, room.for(who), seedOf(who)), leaves: false };
    this.all.set(who, one);
    made.person.speaks(made.mouth);
    room.ways.meets(made.person, () => (one.plays.now.rides ? null : made.person.puppet.position));
    return one;
  }

  #comes(intent: Intent): One | null {
    // Whoever is out there is no one until they come back.
    if (SPOTS[intent.at].away === true) return null;
    const one = this.#joins(intent.who);
    if (one === null) return null;
    const { plays, person } = one;
    const { room } = this.#company;
    const { does, at, with: thing, looks, since } = intent;
    // Behind a shutter anybody may have been standing for as long as he likes, and so may whoever isn't said to come.
    if (this.#open < DAWN && ACTS[does].comes !== true) plays.puts({ does, at, with: thing, looks, since });
    else if (ACTS[does].like === 'gets_out' && room.for(intent.who).seat('car.seat') !== null) plays.boards();
    else {
      const [x, z] = FROM.find(([px, pz]) => !room.sees(new Vector3(px, 1.2, pz))) ?? FROM.at(-1)!;
      const from = DOORS.get(intent.who)?.clone() ?? new Vector3(x, 0, z);
      const [tx, , tz] = SPOTS[at].at;
      person.place(from, yawOf(new Vector3(tx, 0, tz).sub(from)));
    }
    return one;
  }

  #leaves(who: PersonId): void {
    const one = this.all.get(who)!;
    this.#company.room.ways.forget(one.person);
    this.all.delete(who);
    this.#company.goes(who);
  }

  /** Goes on with what is being said. Returns who has the word. */
  #speaks(story: Story, dt: number): PersonId | null {
    const speech = story.mouth.now;
    if (speech === null) {
      this.#speech = -1;
      return null;
    }
    if (speech.since !== this.#speech) [this.#speech, this.#waited] = [speech.since, 0];
    this.#waited += dt;
    const one = this.all.get(speech.who);
    if (one === undefined || speech.how === 'does') return null;
    const { plays, mouth } = one;
    if (!plays.readies(speech, this.#waited)) return null;
    const says = plays.now.says!;
    const goes = goesOn(says, speech, {
      mouth, din: this.#company.din(), shows: (caption) => this.#company.shows(caption), noise: (kind) => this.#noise(one, kind),
    }, dt);
    if (!goes) stillSays(story, 0);
    return says.done ? null : speech.who;
  }

  #noise({ person, plays }: One, kind: NoiseKind): void {
    // If he is at it already, that is the one.
    if (person.doing.includes('noise')) return;
    person.do('noise', { how: kind });
    if (plays.now.stage === 'rests') plays.now.stage = 'does';
  }

  // ---- Saving

  save(): TroupeNow {
    return { people: Object.fromEntries([...this.all].map(([who, { plays, leaves }]) => [who, { ...plays.save(), leaves }])) };
  }

  /** Everybody as they were. Whoever hasn't been fetched yet isn't here yet: call it once they are. */
  load({ people }: TroupeNow): void {
    this.#open = 0;
    for (const who of [...this.all.keys()]) this.#leaves(who);
    const here = Object.entries(people).flatMap(([who, kept]) => {
      const one = this.#joins(who as PersonId);
      return one === null ? [] : [{ one, kept }];
    });
    // They look at each other, so everybody has to be somewhere before anybody turns his head.
    for (const { one, kept: { person: { at, yaw } } } of here) one.person.place(new Vector3(...at), yaw);
    for (const { one, kept } of here) {
      one.leaves = kept.leaves;
      one.plays.load(kept);
    }
  }
}

const UP = new Vector3(0, 1, 0);
const DEG = 180 / Math.PI;
export type { Speech };
