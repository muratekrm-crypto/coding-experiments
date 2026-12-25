/**
 * One of the cast. The director says what he does; he does it as people do things: first he comes to an
 * end with what he is at, then he goes there, then he does it, and then he is somebody who has done it
 * and stands there. Only a fright doesn't wait its turn.
 */
import { Vector3 } from 'three';
import { ACTS } from '../../../content/story/acts.ts';
import type { ActId } from '../../../content/story/acts.ts';
import type { SpotId } from '../../../content/story/places.ts';
import type { Intent } from '../../../story/index.ts';
import type { PersonId } from '../../../sim/index.ts';
import type { Person, PersonNow } from '../../people/act.ts';
import { ahead, between, yawOf } from '../../people/puppet-moves.ts';
import { chance } from '../../people/puppet-rig.ts';
import { eyesOf, freshEyes, looksAt } from './eyes.ts';
import type { EyesNow } from './eyes.ts';
import { ROLLS } from '../../people/clips/actor.ts';
import { CARRIED } from '../../people/clips/basics.ts';
import { SIDES } from '../../people/puppet-rig.ts';
import type { ThingName } from '../../people/clips/things.ts';
import { GOES_ITSELF, HOLDS, HOMES, ITSELF, ON_FEET, TO_YOU, aim, finds, isFirst, movementOf, thingOf } from './movement.ts';
import type { Movement } from './movement.ts';
import { REACH } from './reach.ts';
import type { Room } from './room.ts';
import { YOUR_WAY, inYourWay, onYourWay } from './passing.ts';
import { NOSE, standAt, towards } from './spots.ts';
import { begins, pieces } from './speech.ts';
import type { SaysNow } from './speech.ts';

type Asked = Pick<Intent, 'does' | 'at' | 'with' | 'looks' | 'since'>;
/** The seat behind it. */
const WHEEL = 'car.seat';
/** `gets`: takes what he needs along. */
type Stage = 'ends' | 'gets' | 'goes' | 'does' | 'rests';

/** Plain JSON, and with `Person.save()` all there is to know of him. */
export interface PerformerNow {
  asked: Asked | null;
  /** Where he was asked to be before that. */
  from: SpotId | null;
  stage: Stage;
  /** Seconds in this stage. */
  time: number;
  /** How often he has set out for there. */
  tries: number;
  /** It has been done already, before he went there: a fright doesn't wait. */
  did: boolean;
  /** What still has to be done before what he was asked for is done: a hat comes off, a glass finds a place. */
  next: Movement[];
  goal: { at: readonly [number, number, number]; yaw: number; seat: string | null } | null;
  /** Where you were when he set out to come to you. */
  you: readonly [number, number] | null;
  eyes: EyesNow;
  /** He sits at the wheel, and goes wherever that goes. */
  rides: boolean;
  /** Behind it he is away. */
  door: readonly [number, number, number] | null;
  /** Where he was when he last got on, and how long ago that is. */
  got: { at: readonly [number, number]; ago: number };
  /** He has stopped before a car that is about to pass. */
  halts: boolean;
  /** You come, and this is where he is out of your way. */
  aside: readonly [number, number] | null;
  /** Seconds for which whom he means has been behind him, somebody has stood on his toes, and he has stood where he only made room. */
  behind: number;
  close: number;
  off: number;
  says: SaysNow | null;
  /** How often he has drawn from his luck. */
  luck: number;
}

/** Seconds that somebody gets to come to an end with a gesture, and with anything at all. */
const ENDS = 1.3;
const MOST = 14;
/** On the way, and for so many seconds not a step further: then he isn't on the way any more. And a sentence waits for whoever walks no longer than that. */
const STUCK = 9;
const STEP = 0.2;
const WAY = 16;
/** And for so many more while he is shoulder to shoulder with somebody. */
const PASSES = 3;
const TRIES = 4;
/** And whoever has a secret for you keeps it for so long. */
const BURSTS = 11;
/** From the street to between the posts, with two breathers. */
const PUSHES = 34;
/** Metres and degrees within which one is there already. */
const THERE = 0.34;
const TURNED = 42;
/** Two slaps on a roof, or a word across the shop: they have waited for that. */
const CALLED: ReadonlySet<ActId> = new Set(['any.waits for you', 'any.comes back']);
/** Further than that one doesn't go without what one is asked to have with one. */
const FAR = 1.1;
/** One arm. */
const REACHES = 1.05;
/** What one does to a car that is about to go. */
const LETS_GO: ReadonlySet<ActId> = new Set(['sabri.goodbye', 'sabri.goodbye anyway']);
/** What stays with somebody whatever he does. */
const STAYS: ReadonlySet<ThingName> = new Set(['hat', 'cap', 'tray']);
/** From here one can hold something out to you. */
const MEETS = 1.35;
/** You have gone somewhere else, and he comes along. */
const FOLLOWS = 1.35;
/** So far round nobody turns his head for long. */
const NECK = 62;
/** Seconds that somebody bears a stranger's shoulder, and that he waits until he goes back to where he stood. */
const BEARS = 0.9;
const BACK = 2.4;
/** Metres before a car that comes, and before one that is only about to, at which one gets out of its way. */
const SOON = 14;
const CLOSE = 1.2;
/** Whoever only crosses its way goes on, as long as it is so many metres away. */
const CROSSES = 4;
/** Seconds until he looks again whether there is somewhere to go. */
const AGAIN = 1;
const SOONER = 0.25;
/** What nobody lets go of because you want to get past. */
const BUSY: ReadonlySet<string> = new Set(['pushes', 'gets_in', 'gets_out', 'gets_in_behind', 'gets_out_behind', 'sits', 'gets_up']);
/** Some of it begins with a way to go. He has begun with the thing itself when he is so many metres from there. */
const BEGINS: Readonly<Partial<Record<string, number>>> = { sits: 0.75, gets_in: 0.4 };
/** And metres in front of him that he looks out for one while he walks. */
const NEXT = 0.8;
/** At the height of a face, so that whoever goes there doesn't look at his shoes. */
const FACE = 1.35;

const UP = new Vector3(0, 1, 0);

export class Performer {
  readonly who: PersonId;
  readonly person: Person;
  now: PerformerNow = { asked: null, from: null, stage: 'rests', time: 0, tries: 0, did: false, next: [], goal: null, you: null, eyes: freshEyes(), rides: false, door: null, got: { at: [0, 0], ago: 0 }, halts: false, aside: null, behind: 0, close: 0, off: 0, says: null, luck: 0 };
  readonly #room: Room;
  #looked = 0;
  #luck: () => number;
  readonly #seed: number;

  constructor(who: PersonId, person: Person, room: Room, seed: number) {
    [this.who, this.person, this.#room, this.#seed] = [who, person, room, seed];
    this.#luck = this.#from(0);
    // What he does by himself the director knows better.
    person.waits(false);
    // Out in the street a hat is on a head.
    if (person.things.fits('hat')) {
      person.things.hide('hat');
      person.things.wear('hat');
    }
  }

  #from(drawn: number): () => number {
    const luck = chance(this.#seed + 311);
    for (let i = 0; i < drawn; i++) luck();
    return () => {
      this.now.luck++;
      return luck();
    };
  }

  get at(): Vector3 {
    return this.person.puppet.moves.root;
  }

  /** Whether he has got to where he was sent, or as good as. */
  get arrived(): boolean {
    const { stage, goal } = this.now;
    return stage === 'does' || stage === 'rests' || goal === null || Math.hypot(goal.at[0] - this.at.x, goal.at[2] - this.at.z) < 2.2;
  }

  /** On the way, or in the middle of it: it isn't done yet. */
  get still(): boolean {
    const { stage, asked } = this.now;
    if (stage === 'rests' || asked === null) return false;
    if (ACTS[asked.does].like === 'pushes') return this.now.time < PUSHES && this.#room.car(this.who)?.bay !== true;
    return stage !== 'does' || !HOLDS.has(ACTS[asked.does].like);
  }

  /** There from the beginning: nobody has seen him come. */
  puts(intent: Asked): void {
    const { at, yaw, seat } = this.#stand(intent);
    const place = seat === null ? null : this.#room.seat(seat);
    if (place === null) this.person.place(at, yaw);
    else this.person.placeSeated(place);
    this.now.goal = { at: [at.x, at.y, at.z], yaw, seat };
    const has = thingOf(intent.with);
    if (has !== null && (has === 'hat' || CARRIED[has] !== undefined) && !finds(intent.does)) this.person.things.hold(has, this.person.manner.hand);
  }

  /** At the wheel, from one moment to the next: he has come with the car. */
  boards(): void {
    this.now.rides = true;
    this.person.stands(this.#floor());
    this.person.placeSeated(this.#room.seat(WHEEL)!);
  }

  #floor(): number {
    return this.#room.where('car.foot r')!.y;
  }

  #stand({ does, at, looks }: Asked): ReturnType<typeof standAt> {
    const { like } = ACTS[does];
    const to = looks === null ? null : this.#point(looks);
    // Whoever is there already and means nobody stays as he is.
    const stays = this.now.from === at && to === null && at !== 'you' && REACH[at]?.fixed !== true ? this.person.puppet.moves.yaw : null;
    return standAt(at, { who: this.who, me: this.person, from: this.at, to, stays, sits: like !== 'stands' && (!ON_FEET.has(like) || ITSELF.has(like)) }, this.#room);
  }

  #point(looks: string): Vector3 | null {
    if (looks === 'nothing' || looks === 'floor') return null;
    const name = aim(looks);
    return typeof name === 'string' ? (name === 'you' ? this.#room.you : this.#room.where(name)) : new Vector3(...name as [number, number, number]);
  }

  /** Something new to do. `door`: his own, if he only has to cross the street to be away. */
  asks(asked: Asked, door?: Vector3): void {
    const { now, person } = this;
    this.now.door = door === undefined ? null : [door.x, door.y, door.z];
    const { asked: was, goal } = now;
    now.asked = asked;
    [now.did, now.tries, now.next] = [false, 0, []];
    now.goal = null;
    now.from = was?.at ?? null;
    const { like, how } = ACTS[asked.does];
    if (like === 'talks' && how === undefined && was !== null && was.at === asked.at) {
      now.goal = goal;
      return;
    }
    if (isFirst(asked.does) && !person.puppet.moves.sits) {
      if (!person.still) person.stop();
      this.#does();
      return;
    }
    if (like === 'stands' && was?.at === asked.at && now.stage === 'goes') {
      now.goal = goal;
      return;
    }
    if (!person.busy) this.#goes();
    else {
      // Whatever it is, first he gets out of the way of the car.
      if (!this.#gives_way()) person.ends();
      this.#stage('ends');
    }
  }

  #stage(stage: Stage): void {
    [this.now.stage, this.now.time] = [stage, 0];
  }

  #goes(): void {
    const { person, now } = this;
    const asked = now.asked!;
    const { like } = ACTS[asked.does];
    // Whoever sits in a car gets out of it before he does anything else, and nobody gets out while it rolls.
    const inside = like === 'sits' || like === 'gets_in' || like === 'talks' || like === 'stands';
    // Whoever drives off is in there, whatever the place is called that he drives to.
    if (now.rides && ACTS[asked.does].leaves === true) {
      this.#stage('rests');
      return;
    }
    if (now.rides && !(inside && (asked.at === 'seat' || like === 'gets_in'))) {
      this.#stage('goes');
      if (this.#room.car(this.who)?.rolls === true) return;
      person.do('gets_out');
      now.rides = false;
      return;
    }
    if (like === 'gets_out') now.did = true;
    if (GOES_ITSELF.has(like) && !now.did) {
      this.#does();
      return;
    }
    const { moves } = person.puppet;
    const { door } = now;
    const { at, yaw, seat } = door === null ? this.#stand(asked) : { at: new Vector3(...door), yaw: yawOf(new Vector3(...door).sub(this.at)), seat: null };
    now.goal = { at: [at.x, at.y, at.z], yaw, seat };
    now.you = asked.at === 'you' ? [this.#room.you.x, this.#room.you.z] : null;
    if (seat === WHEEL) {
      if (now.rides) this.#arrives();
      else {
        person.do('gets_in');
        this.#stage('goes');
      }
      return;
    }
    if (seat !== null) {
      if (moves.sits && Math.hypot(at.x - moves.root.x, at.z - moves.root.z) < 0.6) this.#does();
      else {
        person.do('sits', { at: seat });
        this.#stage('goes');
      }
      return;
    }
    const far = Math.hypot(at.x - moves.root.x, at.z - moves.root.z);
    if (!moves.sits && far < THERE && Math.abs(between(moves.yaw, yaw)) < TURNED) {
      // On his way to where he was sent before he comes past here, and here he stays.
      if (!person.still) person.stop();
      this.#arrives();
      return;
    }
    if (now.tries === 0 && this.#packs(far)) return;
    now.tries++;
    person.do('goes', { at: [at.x, FACE, at.z], yaw, ...(asked.at === 'you' && CALLED.has(asked.does) && { how: 'called' }) });
    if (asked.at === 'away' || asked.at === 'outside') person.do('wears');
    this.#stage('goes');
  }

  // ---- What he has with him

  /** Before he sets off: what isn't wanted any more stays here, and what is wanted comes along. True if he has to reach for it first. */
  #packs(far: number): boolean {
    const { now, person: { things }, person } = this;
    const { does, with: named } = now.asked!;
    const wants = thingOf(named);
    now.tries = 1;
    for (const side of SIDES) {
      const has = things.in(side);
      if (has !== null && has !== wants && !STAYS.has(has)) this.#lays(has);
    }
    if (wants === null || CARRIED[wants] === undefined || finds(does) || far < FAR || things.where(wants) !== null) return false;
    const home = HOMES[wants];
    if (home !== undefined && this.#within(this.#room.where(home))) {
      person.do('takes', { with: wants, at: home });
      this.#stage('gets');
      return true;
    }
    things.hold(wants, things.in(person.manner.hand) === null ? person.manner.hand : person.manner.hand === 'r' ? 'l' : 'r');
    return false;
  }

  #within(place: Vector3 | null): boolean {
    return place !== null && Math.hypot(place.x - this.at.x, place.z - this.at.z) < REACHES;
  }

  /** Small things go into a pocket. The rest is put where he stands, and if there is nothing to put it on he keeps it. */
  #lays(thing: ThingName): void {
    const { things } = this.person;
    if (CARRIED[thing] === undefined) {
      things.hide(thing);
      return;
    }
    const { hand } = REACH[this.now.from ?? 'you'] ?? {};
    const place = hand === undefined ? null : this.#room.where(hand);
    if (this.#within(place) && place!.y > 0.3 && place!.y < 1.2) things.leave(thing, place!, this.person.puppet.moves.yaw);
    else if (!this.#room.sees(this.at.clone().setY(1))) things.hide(thing);
  }

  /** What comes before what he was asked for, now that he is there. */
  #prepares(): Movement[] {
    const { now, person: { things }, person } = this;
    const { does, at, with: named } = now.asked!;
    const wants = thingOf(named);
    if (wants === 'hat' && things.where('hat') === 'worn' && things.lent('hat') === null) return [{ clip: 'bares', args: {} }];
    const { hand } = REACH[at] ?? {};
    // Two raps, and it drives off. Nobody lets his tea go along.
    if (LETS_GO.has(does) && things.where('tea') === 'left' && this.#within(things.at('tea'))) return [{ clip: 'takes', args: { with: 'tea', at: 'tea', side: person.manner.hand === 'r' ? 'l' : 'r' } }];
    if (wants !== 'tea' || finds(does) || hand === undefined || !SIDES.includes(things.where('tea') as never)) return [];
    return [{ clip: 'puts', args: { with: 'tea', at: hand } }];
  }

  #does(): void {
    const { does, at, with: thing, looks } = this.now.asked!;
    // What is done before the way is done where that begins.
    const movement = movementOf(does, isFirst(does) && !this.now.did ? this.now.from ?? at : at, thing, looks);
    if (movement?.clip === 'gets_in') this.now.rides = false;
    this.now.next = this.#prepares();
    if (movement !== null && !(movement.clip === 'sits' && this.person.puppet.moves.sits)) this.now.next.push(movement);
    this.#follows();
    this.#stage('does');
  }

  /** One after the other. False if there is nothing left to do. */
  #follows(): boolean {
    const movement = this.now.next.shift();
    if (movement === undefined) return false;
    this.person.do(movement.clip, movement.args);
    return true;
  }

  // ---- Time

  /** `speaker`: whoever has the word, if it isn't him. `stirs`: whoever walks about. */
  pass(dt: number, speaker: PersonId | null, stirs: PersonId | null): void {
    const { now, person } = this;
    now.time += dt;
    if (now.rides) {
      const seat = this.#room.seat(WHEEL);
      if (seat !== null && person.seat !== null && seat.at.distanceToSquared(person.seat.at) > 1e-8) person.seatAt(seat);
    }
    if (this.#lets_you(dt)) now.time -= dt;
    else switch (now.stage) {
      case 'ends':
        if (person.busy && (now.time < ENDS || this.#gives_way())) break;
        this.#goes();
        break;
      case 'gets':
        if (person.busy && now.time < MOST) break;
        this.#goes();
        break;
      case 'goes':
        if (this.#before_car(dt)) break;
        if (now.you !== null && now.time > 1 && Math.hypot(this.#room.you.x - now.you[0], this.#room.you.z - now.you[1]) > FOLLOWS) this.#goes();
        else if (!person.busy && person.still) this.#got();
        else if (this.#meets()) {
          const { x, y, z } = this.at;
          const yaw = yawOf(this.#room.you.clone().sub(this.at).setY(0));
          person.stop();
          [now.goal, now.you] = [{ at: [x, y, z], yaw, seat: null }, null];
          person.do('goes', { at: [x, FACE, z], yaw });
        }
        else if (this.#stuck(dt)) this.#arrives();
        break;
      case 'does':
        if (!person.busy) {
          if (!this.#follows()) this.#done();
        } else if (!HOLDS.has(ACTS[now.asked!.does].like) && now.time > ACTS[now.asked!.does].takes * 2 + MOST) person.ends();
        break;
      case 'rests':
        this.#rests(dt, speaker);
    }
    if (now.aside === null && person.still && !person.puppet.moves.sits && !now.rides && now.stage !== 'goes') this.#makes_room(dt);
    const { asked } = now;
    const speaks = now.says !== null && !now.says.done;
    // Somebody was listening to the engine when you said something. The answer is for you.
    const answers = speaks && asked?.looks === 'engine' && asked.since !== now.says!.since;
    const about = asked === null ? null : answers ? 'you' : asked.looks;
    now.eyes.to = looksAt(now.eyes, dt, { about, own: SIDES.includes(person.things.where('hat') as never) ? 'hat' : null, speaker, stirs, speaks, looks: eyesOf(this.who), luck: this.#luck });
    this.#looks();
    person.pass(dt);
    if (now.rides) person.puppet.carried();
  }

  #looks(): void {
    const { to } = this.now.eyes;
    this.person.look(to == null ? null : aim(to));
  }

  /** Where he goes, a car is about to drive. He goes somewhere else then, or lets it pass first. */
  #before_car(dt: number): boolean {
    const { now, person, who, at } = this;
    const room = this.#room;
    const { yaw, sits } = person.puppet.moves;
    if (sits || now.rides) return false;
    if (person.doing.includes('lets_pass')) return true;
    if (room.rolls(who, at, CROSSES)) return this.#lets_by(dt);
    const { goal, door, tries } = now;
    if (goal !== null && goal.seat === null && door === null && tries < TRIES - 1 && room.rolls(who, new Vector3(...goal.at), SOON)) {
      this.#goes();
      return true;
    }
    const halts = !room.rolls(who, at, SOON) && room.rolls(who, at.clone().add(ahead(yaw, NEXT)), SOON);
    if (halts && !now.halts) {
      person.stop();
      person.do('goes', { at: [at.x, FACE, at.z], yaw });
    }
    if (halts) Object.assign(now.got, { ago: 0 });
    now.halts = halts;
    return halts;
  }

  #stuck(dt: number): boolean {
    const { got } = this.now;
    const { x, z } = this.at;
    if (Math.hypot(x - got.at[0], z - got.at[1]) > STEP || this.now.time < STUCK / 2) this.now.got = { at: [x, z], ago: 0 };
    else got.ago += dt;
    return this.now.got.ago > STUCK;
  }

  /** What he has for you he gives you where he meets you, and not where it was meant to be. */
  #meets(): boolean {
    const { asked, goal } = this.now;
    const { you } = this.#room;
    const { root, yaw, sits } = this.person.puppet.moves;
    if (sits || goal?.seat !== null || !TO_YOU.has(ACTS[asked!.does].like) || Math.hypot(goal.at[0] - root.x, goal.at[2] - root.z) < 0.3) return false;
    const to = you.clone().sub(root).setY(0);
    return to.length() < MEETS && to.length() > NOSE && Math.abs(between(yaw, yawOf(to))) < 50;
  }

  /** He is where this piece of the way went to. In or out of a car is only a piece of it. */
  #got(): void {
    const { now, person } = this;
    if (now.rides && now.goal?.seat !== WHEEL) this.#goes();
    else if (now.goal?.seat === WHEEL && !now.rides && person.puppet.moves.sits) {
      now.rides = true;
      this.#arrives();
    } else if (person.puppet.moves.sits || this.#there()) this.#arrives();
    else this.#goes();
  }

  /** As near as one gets: whoever has walked and stands doesn't set off again for a hand's width. */
  #there(): boolean {
    const { goal, tries } = this.now;
    if (goal === null) return false;
    if (tries >= TRIES) return true;
    return Math.hypot(goal.at[0] - this.at.x, goal.at[2] - this.at.z) < THERE * 1.5;
  }

  #arrives(): void {
    if (this.now.did) this.#stage('rests');
    else this.#does();
  }

  /** It is done. Whoever was frightened first still has to go to where he ought to be. */
  #done(): void {
    const { now } = this;
    this.#stage('rests');
    const { like, how } = ACTS[now.asked!.does];
    if (like === 'gets_in') now.rides = true;
    // Whoever has told you something behind his hand has stepped back from you, and stays there.
    if (like === 'talks' && how !== undefined && now.goal?.seat === null) now.goal = { ...now.goal, at: [this.at.x, this.at.y, this.at.z] };
    if (!isFirst(now.asked!.does) || now.did) return;
    now.did = true;
    this.#goes();
  }

  /** Somebody wants to come through, or stands too close. You are somebody else's business: a scene knows what he does then. */
  #makes_room(dt: number): void {
    const { now, person } = this;
    const { ways } = this.#room;
    const room = ways.makes_room(person, this.at);
    if (room !== null) {
      this.#steps_aside({ at: [room.at.x, FACE, room.at.z], how: (room.for as Person).name });
      now.off = 0;
      return;
    }
    if (this.#lets_by(dt) || person.busy) return;
    now.close = ways.aside(person, this.at) === null ? 0 : now.close + dt;
    if (now.close > BEARS) {
      now.close = 0;
      this.#steps_aside({});
      return;
    }
    const { goal, stage } = now;
    const away = stage === 'rests' && goal !== null && goal.seat === null && Math.hypot(goal.at[0] - this.at.x, goal.at[2] - this.at.z) > THERE * 2 && ways.free(person, new Vector3(...goal.at)) && !this.#room.crossed(this.who, new Vector3(...goal.at)) && !onYourWay(this.#room.you, this.#room.stride, { x: goal.at[0], z: goal.at[2] }, YOUR_WAY);
    now.off = away ? now.off + dt : 0;
    if (now.off < BACK) return;
    [now.off, now.did, now.tries] = [0, true, 1];
    this.#goes();
  }

  /** A car comes, and doesn't stop for him: a step to the side, with his eyes on it. */
  #lets_by(dt: number): boolean {
    const { now, person, who, at } = this;
    const room = this.#room;
    this.#looked = Math.max(0, this.#looked - dt);
    if (this.#looked > 0 || person.doing.some((clip) => clip === 'lets_pass' || clip === 'pushes') || !(room.rolls(who, at, SOON) || room.crossed(who, at, CLOSE))) return false;
    const spot = room.ways.nearest(person, at, (x, z) => !room.crossed(who, new Vector3(x, 0, z)));
    if (spot === null) {
      this.#looked = AGAIN;
      return false;
    }
    this.#steps_aside({ at: [spot.x, FACE, spot.z], how: ROLLS });
    now.off = 0;
    return true;
  }

  /** His hand comes back empty from whatever it was reaching for. He reaches for it again before he goes on with the rest. */
  #steps_aside(args: Movement['args']): void {
    const { now, person } = this;
    if (now.next.length > 0) now.next.unshift(...this.#prepares());
    person.do('lets_pass', args);
  }

  /** He is at something that nobody leaves half done. */
  #tied(): boolean {
    const clip = this.person.doing.find((one) => BUSY.has(one));
    if (clip === undefined) return false;
    const seat = this.now.goal?.at;
    const to = clip === 'gets_in' ? this.#room.where('car.by_door') : seat === undefined ? null : new Vector3(...seat);
    return to === null || Math.hypot(to.x - this.at.x, to.z - this.at.z) < (BEGINS[clip] ?? Infinity);
  }

  /** You are coming, and he is in your way. He goes aside, whatever his hands are doing, and goes on with it there. */
  #lets_you(dt: number): boolean {
    const { now, person, at } = this;
    const { ways, you, stride } = this.#room;
    const { sits } = person.puppet.moves;
    const goes = now.aside !== null && person.doing.includes('gives_way');
    if (!goes) now.aside = null;
    this.#looked = Math.max(0, this.#looked - dt);
    if (sits || now.rides || this.#tied()) return false;
    // You may have turned since, and it is just there that you want to go now.
    const there = goes ? new Vector3(now.aside![0], 0, now.aside![1]) : null;
    if (there === null ? !inYourWay(you, stride, at, this.head) : this.#looked > 0 || !onYourWay(you, stride, there, YOUR_WAY)) return goes;
    if (this.#looked > 0) return goes;
    this.#looked = SOONER;
    // To one side if there is room, however far you go on, and otherwise ahead of you.
    const off = (far: number) => ways.nearest(person, at, (x, z) => !onYourWay(you, stride, { x, z }, far));
    const spot = off(YOUR_WAY * 2) ?? off(YOUR_WAY);
    if (spot === null) return goes;
    // He was on his way to a seat, and has to find another way there afterwards.
    if (person.doing.some((clip) => BUSY.has(clip))) [now.stage, now.time, now.goal] = ['goes', 0, null];
    // Whoever has a hand on something lets go of it.
    if (!goes && !person.loose) person.leaves_it();
    now.aside = [spot.x, spot.z];
    now.tries = Math.min(now.tries, 1);
    now.off = 0;
    person.do('gives_way', { at: [spot.x, FACE, spot.z] });
    return true;
  }

  get head(): Vector3 {
    const { rig, moves } = this.person.puppet;
    return rig.joint('head').at.clone().applyAxisAngle(UP, (moves.yaw * Math.PI) / 180).add(moves.root);
  }

  /** He is in the middle of it. */
  #gives_way(): boolean {
    return this.person.doing.includes('lets_pass') && this.#room.rolls(this.who, this.at, SOON);
  }

  /** By how many degrees he would have to turn to have it before him. */
  #off(to: Vector3): number {
    const { root, yaw } = this.person.puppet.moves;
    return Math.abs(between(yaw, yawOf(to.clone().sub(root).setY(0))));
  }

  /** Nobody talks over his shoulder for long. */
  #rests(dt: number, speaker: PersonId | null): void {
    const { now, person } = this;
    const { moves } = person.puppet;
    const { asked } = now;
    if (asked === null || moves.sits || person.busy || !person.still || REACH[asked.at]?.fixed === true) return;
    const speaks = now.says !== null && !now.says.done;
    const means = speaker ?? (asked.looks === 'you' || speaks ? 'you' : null);
    const to = means === null ? null : means === 'you' ? this.#room.you : this.#room.where(means);
    if (to === null || to === undefined) {
      now.behind = 0;
      return;
    }
    // Whoever says something to you turns to you sooner than whoever only listens.
    now.behind = this.#off(to) > (speaks ? TURNED : NECK) ? now.behind + dt : 0;
    if (now.behind < 0.75) return;
    now.behind = 0;
    person.do('goes', { at: [moves.root.x, FACE, moves.root.z], yaw: towards(moves.root, to, moves.yaw) });
  }

  // ---- What he says

  /** A new sentence. True as soon as he may open his mouth: once he is there, or if it is loud enough to be heard from anywhere. */
  readies(speech: NonNullable<Intent['says']>, waited: number): boolean {
    if (this.now.says?.since === speech.since) return true;
    const { asked, stage } = this.now;
    // What is said behind a hand is said close to you, and a noise is done with the whole body: that has to be there.
    const secret = asked !== null && ACTS[asked.does].like === 'talks' && ACTS[asked.does].how !== undefined;
    // And what is said about a thing that he gives you is said when you see it in his hand.
    const gives = asked !== null && ACTS[asked.does].like === 'hands_over';
    const whole = secret || gives || speech.bubbles.some((text) => pieces(text).some(({ noise }) => noise !== null));
    // He may begin on his last steps, but not with his back to you.
    const backs = stage === 'goes' && this.now.goal?.seat === null && this.#off(this.#room.you) > NECK;
    const there = whole ? stage === 'does' || stage === 'rests' : this.arrived && !backs;
    if (!there && (speech.mood !== 'loud' || secret)) {
      const late = waited - (secret ? BURSTS : WAY);
      // Whoever is just squeezing past somebody gets past first: he would stop there to say it.
      if (late < 0 || (late < PASSES && this.#room.ways.aside(this.person, this.at) !== null)) return false;
    }
    this.now.says = begins(speech);
    return true;
  }

  // ---- Saving

  save(): { now: PerformerNow; person: PersonNow } {
    return { now: structuredClone(this.now), person: this.person.save() };
  }

  load({ now, person }: { now: PerformerNow; person: PersonNow }): void {
    this.now = structuredClone(now);
    // His head is where his eyes are, from the first picture on.
    this.#looks();
    this.person.load(person);
    this.#luck = this.#from(now.luck);
    this.now.luck = now.luck;
    // A voice can't begin in the middle of a word: he says this piece once more.
    if (this.now.says !== null && !this.now.says.done) Object.assign(this.now.says, { piece: 0, left: 0, winds: false, bubble: this.now.says.bubble });
  }
}

export type { Asked };
export type AskedFor = { does: ActId; at: SpotId };
