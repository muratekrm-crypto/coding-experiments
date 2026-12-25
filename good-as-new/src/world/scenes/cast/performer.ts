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
import { between, yawOf } from '../../people/puppet-moves.ts';
import { chance } from '../../people/puppet-rig.ts';
import { eyesOf, freshEyes, looksAt } from './eyes.ts';
import type { EyesNow } from './eyes.ts';
import { GOES_ITSELF, HOLDS, ITSELF, ON_FEET, aim, isFirst, movementOf } from './movement.ts';
import { REACH } from './reach.ts';
import type { Room } from './room.ts';
import { standAt, towards } from './spots.ts';
import { begins, pieces } from './speech.ts';
import type { SaysNow } from './speech.ts';

type Asked = Pick<Intent, 'does' | 'at' | 'with' | 'looks' | 'since'>;
/** The seat behind it. */
const WHEEL = 'car.seat';
type Stage = 'ends' | 'goes' | 'does' | 'rests';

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
  goal: { at: readonly [number, number, number]; yaw: number; seat: string | null } | null;
  /** Where you were when he set out to come to you. */
  you: readonly [number, number] | null;
  eyes: EyesNow;
  /** He sits at the wheel, and goes wherever that goes. */
  rides: boolean;
  /** Seconds for which whom he means has been behind him. */
  behind: number;
  says: SaysNow | null;
  /** How often he has drawn from his luck. */
  luck: number;
}

/** Seconds that somebody gets to come to an end with a gesture, and with anything at all. */
const ENDS = 1.3;
const MOST = 14;
/** On the way for longer than that, he isn't on the way any more. */
const WAY = 26;
const TRIES = 3;
/** From the street to between the posts, with two breathers. */
const PUSHES = 34;
/** Metres and degrees within which one is there already. */
const THERE = 0.34;
const TURNED = 42;
/** You have gone somewhere else, and he comes along. */
const FOLLOWS = 1.35;
/** So far round nobody turns his head for long. */
const NECK = 62;
/** At the height of a face, so that whoever goes there doesn't look at his shoes. */
const FACE = 1.35;

export class Performer {
  readonly who: PersonId;
  readonly person: Person;
  now: PerformerNow = { asked: null, from: null, stage: 'rests', time: 0, tries: 0, did: false, goal: null, you: null, eyes: freshEyes(), rides: false, behind: 0, says: null, luck: 0 };
  readonly #room: Room;
  #luck: () => number;
  readonly #seed: number;

  constructor(who: PersonId, person: Person, room: Room, seed: number) {
    [this.who, this.person, this.#room, this.#seed] = [who, person, room, seed];
    this.#luck = this.#from(0);
    // What he does by himself the director knows better.
    person.waits(false);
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
    return (stage !== 'ends' && stage !== 'goes') || goal === null || Math.hypot(goal.at[0] - this.at.x, goal.at[2] - this.at.z) < 2.2;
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

  /** Something new to do. */
  asks(asked: Asked): void {
    const { now, person } = this;
    const { asked: was, goal } = now;
    now.asked = asked;
    [now.did, now.tries] = [false, 0];
    now.goal = null;
    now.from = was?.at ?? null;
    const { like } = ACTS[asked.does];
    if (like === 'talks' && was !== null && was.at === asked.at) {
      now.goal = goal;
      return;
    }
    if (isFirst(asked.does) && !person.puppet.moves.sits) {
      this.#does();
      return;
    }
    if (like === 'stands' && was?.at === asked.at && now.stage === 'goes') {
      now.goal = goal;
      return;
    }
    if (!person.busy) this.#goes();
    else {
      person.ends();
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
    const { at, yaw, seat } = this.#stand(asked);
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
      this.#arrives();
      return;
    }
    now.tries++;
    person.do('goes', { at: [at.x, FACE, at.z], yaw });
    this.#stage('goes');
  }

  #does(): void {
    const { does, at, with: thing, looks } = this.now.asked!;
    // What is done before the way is done where that begins.
    const movement = movementOf(does, isFirst(does) && !this.now.did ? this.now.from ?? at : at, thing, looks);
    if (movement?.clip === 'gets_in') this.now.rides = false;
    if (movement !== null && !(movement.clip === 'sits' && this.person.puppet.moves.sits)) this.person.do(movement.clip, movement.args);
    this.#stage('does');
  }

  // ---- Time

  /** `speaker`: whoever has the word, if it isn't him. */
  pass(dt: number, speaker: PersonId | null): void {
    const { now, person } = this;
    now.time += dt;
    if (now.rides) {
      const seat = this.#room.seat(WHEEL);
      if (seat !== null && person.seat !== null && seat.at.distanceToSquared(person.seat.at) > 1e-8) person.seatAt(seat);
    }
    switch (now.stage) {
      case 'ends':
        if (person.busy && now.time < ENDS) break;
        this.#goes();
        break;
      case 'goes':
        if (now.you !== null && now.time > 1 && Math.hypot(this.#room.you.x - now.you[0], this.#room.you.z - now.you[1]) > FOLLOWS) this.#goes();
        else if (!person.busy && person.still) this.#got();
        else if (now.time > WAY) this.#arrives();
        break;
      case 'does':
        if (!person.busy) this.#done();
        else if (!HOLDS.has(ACTS[now.asked!.does].like) && now.time > ACTS[now.asked!.does].takes * 2 + MOST) person.ends();
        break;
      case 'rests':
        this.#rests(dt, speaker);
    }
    const { asked } = now;
    const about = asked === null ? null : asked.looks;
    const looks = looksAt(now.eyes, dt, { about, speaker, speaks: now.says !== null && !now.says.done, looks: eyesOf(this.who), luck: this.#luck });
    person.look(looks === null ? null : aim(looks));
    person.pass(dt);
  }

  /** He is where this piece of the way went to. In or out of a car is only a piece of it. */
  #got(): void {
    const { now, person } = this;
    if (now.rides && now.goal?.seat !== WHEEL) this.#goes();
    else if (now.goal?.seat === WHEEL && !now.rides) {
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
    if (ACTS[now.asked!.does].like === 'gets_in') now.rides = true;
    if (!isFirst(now.asked!.does) || now.did) return;
    now.did = true;
    this.#goes();
  }

  /** Nobody talks over his shoulder for long. */
  #rests(dt: number, speaker: PersonId | null): void {
    const { now, person } = this;
    const { moves } = person.puppet;
    const { asked } = now;
    if (asked === null || moves.sits || person.busy || !person.still || REACH[asked.at]?.fixed === true) return;
    const means = speaker ?? (asked.looks === 'you' || (now.says !== null && !now.says.done) ? 'you' : null);
    const to = means === null ? null : means === 'you' ? this.#room.you : this.#room.where(means);
    if (to === null || to === undefined) {
      now.behind = 0;
      return;
    }
    const off = Math.abs(between(moves.yaw, yawOf(to.clone().sub(moves.root).setY(0))));
    now.behind = off > NECK ? now.behind + dt : 0;
    if (now.behind < 0.75) return;
    now.behind = 0;
    person.do('goes', { at: [moves.root.x, FACE, moves.root.z], yaw: towards(moves.root, to, moves.yaw) });
  }

  // ---- What he says

  /** A new sentence. True as soon as he may open his mouth: once he is there, or if it is loud enough to be heard from anywhere. */
  readies(speech: NonNullable<Intent['says']>, waited: number): boolean {
    if (this.now.says?.since === speech.since) return true;
    // A noise is done with the whole body, and that has to be there.
    const there = speech.bubbles.some((text) => pieces(text).some(({ noise }) => noise !== null)) ? !['ends', 'goes'].includes(this.now.stage) : this.arrived;
    if (!there && speech.mood !== 'loud' && waited < WAY) return false;
    this.now.says = begins(speech);
    return true;
  }

  // ---- Saving

  save(): { now: PerformerNow; person: PersonNow } {
    return { now: structuredClone(this.now), person: this.person.save() };
  }

  load({ now, person }: { now: PerformerNow; person: PersonNow }): void {
    this.person.load(person);
    this.now = structuredClone(now);
    this.#luck = this.#from(now.luck);
    this.now.luck = now.luck;
    // A voice can't begin in the middle of a word: he says this piece once more.
    if (this.now.says !== null && !this.now.says.done) Object.assign(this.now.says, { piece: 0, left: 0, winds: false, bubble: this.now.says.bubble });
  }
}

export type { Asked };
export type AskedFor = { does: ActId; at: SpotId };
