/**
 * The people of No. 14. The director says who does what, the rules say what has happened, and here both
 * get bodies, voices and cars to come in. One part of the shop like any other (docs/app.md); how it is
 * put together and how to write for it stands in docs/cast.md.
 *
 *     const cast = await Cast.join(shop, { shows: (caption) => ui.subtitles.say(caption) });
 *     cast.hear(event); cast.step(dt); cast.view(dt);       // as `PARTS` does it
 *     cast.director, cast.troupe                            // for whoever wants to look
 *
 * It is fetched soon, never first: nobody is seen before the shutter is a hand's width up.
 */
import { Vector3 } from 'three';
import { Speaker } from '../../audio/voice.ts';
import { slice } from '../../content/story/index.ts';
import type { StoryEvent, YouEvent } from '../../content/story/index.ts';
import { aboutOf, called } from '../../content/words/index.ts';
import type { Told } from '../../content/words/index.ts';
import { loadGame } from '../../sim/index.ts';
import type { CarId, GameEvent, GameState, PersonId, Signals } from '../../sim/index.ts';
import { Director, commandOf } from '../../story/index.ts';
import { furred } from '../looks/motion/fibres.ts';
import { Person } from '../people/act.ts';
import { carSolid } from '../people/walk.ts';
import { maker } from '../people/clips/things.ts';
import type { Mould } from '../render/model.ts';
import type { Shop } from './shop.ts';
import type { Part } from './shop/parts.ts';
import { LiveRoom } from './cast/live.ts';
import { Outline } from './cast/outline.ts';
import { bodyOf } from './cast/passing.ts';
import { looksOf, voiceOf } from './cast/people.ts';
import { Troupe } from './cast/troupe.ts';
import type { Actress, TroupeNow } from './cast/troupe.ts';
import { Yours } from './cast/yours.ts';
import type { YoursNow } from './cast/yours.ts';

/** What stands on a strip of paper, and the name on its label. */
export interface Subtitle {
  readonly who: PersonId;
  readonly name: string;
  readonly text: string;
  readonly seconds: number;
}

export interface CastKit {
  shows(subtitle: Subtitle): void;
  /** The curtain. */
  over?(): void;
  /** Told once a frame: where faces are on the screen, pixels of the page. Nothing lies on them. */
  avoid?(faces: readonly { left: number; top: number; right: number; bottom: number }[]): void;
}

/** Everybody of the first morning, fetched before anybody asks for them. */
const FIRST: readonly PersonId[] = ['sabri', 'hayri', 'fikret'];
/** Metres under the street. */
const DEEP = -60;
const MOVED = 0.06;
/** An engine that turns, revolutions a minute. */
const RUNS = 60;
/** What an ear makes of it, for whoever stands beside it. */
const NOISES = { none: 'quiet', wait: 'quiet', quiet: 'quiet', eased: 'quiet', limps: 'chirps', chirps: 'chirps', squeals: 'screams', whines: 'screams' } as const;
/** Seconds from one chirp to the next, as an owner winces. */
const CHIRPS = 1.7;
/** Before anybody has come it stands there already, behind the shutter. */
const APRON = [-0.2, 7.7] as const;
/** Metres across which one speaks to somebody: a car may stand between you. */
const SPEAKS = 4.5;
/** Seconds that a car waits for whoever is still walking to it. */
const WAITS = 0.8;
/** Half as wide as a face with its hat, metres. */
const FACE = 0.17;

export interface KeptCast {
  readonly told: Told;
  readonly story: string;
  readonly troupe: TroupeNow;
  readonly yours: YoursNow;
  readonly held: readonly (readonly [CarId, StoryEvent])[];
  /** The rules as they were before the first shutter went up, until somebody has said that it is up. */
  readonly before: string | null;
}

interface Here {
  readonly at: Vector3;
  readonly head: Vector3;
  readonly outline: Outline;
  readonly takeDown: () => void;
}

export class Cast implements Part {
  director!: Director;
  readonly troupe: Troupe;
  readonly room: LiveRoom;
  readonly #shop: Shop;
  readonly #kit: CastKit;
  readonly #yours: Yours;
  readonly #moulds = new Map<string, Mould | null>();
  readonly #made = new Map<PersonId, Actress & { voice: Speaker }>();
  readonly #here = new Map<PersonId, Here>();
  readonly #props: ReturnType<typeof maker>;
  #told: Told = {};
  #heard: StoryEvent[] = [];
  /** Whoever has turned into the street and doesn't stand yet: nobody has seen who it is. */
  readonly #held = new Map<CarId, StoryEvent>();
  /** The first morning: the day has begun, and nobody in here knows it yet. */
  #before: { text: string; state: GameState } | null = null;
  #pending: TroupeNow | null = null;
  /** Whoever hangs under the street, and for how many pictures yet. */
  #rehearsed: PersonId[] = [];
  #pictures = 2;
  #chirp = 0;

  static async join(shop: Shop, kit: CastKit): Promise<Cast> {
    const cast = new Cast(shop, kit, await LiveRoom.open(shop));
    await Promise.all([...new Set(FIRST.map((who) => looksOf(who).pack))].map((pack) => cast.#fetch(pack)));
    cast.#rehearses();
    cast.stand(undefined);
    return cast;
  }

  private constructor(shop: Shop, kit: CastKit, room: LiveRoom) {
    [this.#shop, this.#kit, this.room] = [shop, kit, room];
    this.#props = maker(shop.stage.materials);
    this.#yours = new Yours(shop);
    this.troupe = new Troupe({
      room, makes: (who) => this.#makes(who), goes: (who) => this.#gone(who),
      shows: ({ who, text, seconds }) => kit.shows({ who, text, seconds, name: this.#called(who) }),
      din: () => Math.max(shop.air.pumping ? 0.5 : 0, this.director.facts.scream ? 1 : this.director.facts.loud ? 0.7 : this.director.facts.engine ? 0.3 : 0),
    });
    shop.cars.isBefore = (id) => {
      const lane = room.lane(id);
      return lane !== null && this.troupe.before(lane);
    };
    room.faces = (who) => this.troupe.face(who);
    room.rides = (who) => this.troupe.all.get(who)?.plays.now.rides === true;
    room.told = (who, what, much) => this.#does(who, what, much);
    // From now on people greet each other themselves.
    shop.day.greets = false;
  }

  // ---- Who there is

  async #fetch(pack: string): Promise<void> {
    if (this.#moulds.has(pack)) return;
    this.#moulds.set(pack, null);
    this.#moulds.set(pack, await this.#shop.models.load(pack));
  }

  #makes(who: PersonId): Actress | null {
    const { pack, ...looks } = looksOf(who);
    const mould = this.#moulds.get(pack) ?? null;
    if (mould === null) {
      void this.#fetch(pack);
      return null;
    }
    const made = this.#made.get(who) ?? this.#makeUp(who, mould, looks);
    this.#shop.stage.join(made.person.puppet);
    this.#shows(who, made.person);
    return made;
  }

  #makeUp(who: PersonId, mould: Mould, looks: Omit<ReturnType<typeof looksOf>, 'pack'>): Actress & { voice: Speaker } {
    const { room } = this;
    const own = room.for(who);
    const person: Person = new Person(mould, {
      ...looks, who, props: this.#props, fuzz: furred,
      around: {
        ways: room.ways, you: () => room.you.clone(), where: (name) => own.where(name), seat: (name) => own.seat(name),
        tell: (what, much) => room.tell(who, what, much, this.troupe.face(who) ?? person.puppet.position),
      },
    });
    const voice = new Speaker(this.#shop.sound, voiceOf(who));
    const made = { person, mouth: voice, voice };
    this.#made.set(who, made);
    return made;
  }

  /** Whoever comes first is drawn once under the street. Otherwise the graphics card meets them in the middle of a step. */
  #rehearses(): void {
    for (const who of FIRST) {
      const { pack, ...looks } = looksOf(who);
      const { person: { puppet } } = this.#makeUp(who, this.#moulds.get(pack)!, looks);
      puppet.position.y = DEEP;
      puppet.traverse((part) => part.frustumCulled = false);
      this.#shop.stage.join(puppet);
      this.#rehearsed.push(who);
    }
  }

  /** They have been drawn. Whoever has come on in the meantime stays. */
  #rested(): void {
    for (const who of this.#rehearsed) {
      const { person: { puppet } } = this.#made.get(who)!;
      puppet.traverse((part) => part.frustumCulled = true);
      if (!this.troupe.all.has(who)) puppet.removeFromParent();
    }
    this.#rehearsed = [];
  }

  /** Can be walked into, looked at and spoken to. */
  #shows(who: PersonId, person: Person): void {
    const [at, head, outline] = [new Vector3(Infinity, 0, 0), new Vector3(), new Outline()];
    const takeDown = this.#shop.things.add({ name: who, box: outline.box, on: outline.on, reach: SPEAKS, use: () => this.does({ type: 'you.asks', who }), ready: () => !person.puppet.moves.sits || this.troupe.all.get(who)?.plays.now.rides !== true });
    this.#here.set(who, { at, head, outline, takeDown });
  }

  #gone(who: PersonId): void {
    this.#here.get(who)?.takeDown();
    this.#here.delete(who);
    this.#shop.ground.gate(`person ${who}`, null);
    const made = this.#made.get(who);
    if (made === undefined) return;
    made.voice.hush();
    made.person.drop();
    made.person.puppet.removeFromParent();
  }

  #called(who: PersonId): string {
    const { game, weather: { look } } = this.#shop;
    return called(who, aboutOf(game.state, { who, job: null }, game.content.people ?? {}, look === 'fog' ? 'grey' : look), this.#told);
  }

  /** Who is here and what he is at, for scripts. */
  get told(): object {
    const { story, facts } = this.director;
    return {
      story: { now: story.now, scenes: story.runs.map(({ id, step }) => `${id}: ${step}`), due: story.dues.map(({ id }) => id), facts },
      people: [...this.troupe.all].map(([who, { person, plays: { now } }]) => ({
        who, act: now.asked?.does ?? null, at: now.asked?.at ?? null, stage: now.stage, doing: person.doing, rides: now.rides,
        where: person.puppet.moves.root.toArray().map((v) => Math.round(v * 100) / 100), yaw: Math.round(person.puppet.moves.yaw), triangles: person.puppet.triangles,
      })),
    };
  }

  /** Whoever is saying something just now. */
  get speaker(): PersonId | null {
    const { now } = this.director.story.mouth;
    return now === null || !this.troupe.all.has(now.who) ? null : now.who;
  }

  /** Something you have done that nobody here can see by themselves: a tray that you take, a no. */
  does(event: YouEvent): void {
    this.#yours.does(event);
  }

  /** Whoever sits at the wheel of a car. */
  wheel(car: CarId): PersonId | null {
    return [...this.troupe.all.keys()].find((one) => this.room.rides(one) && this.room.of(one)?.id === car) ?? null;
  }

  /** A sign to whoever sits at the wheel of a car: the key. False if nobody does. Nobody has said yet with which face it is done. */
  asks(car: CarId, wish: 'start' | 'stop'): boolean {
    const who = this.wheel(car);
    if (who !== null) this.#does(who, 'key', wish === 'start' ? 1 : 0);
    return who !== null;
  }

  // ---- What a director may see of the rules

  /** Whoever is still at the wheel hasn't come, and a day that began behind a shutter hasn't begun. */
  get #visible(): GameState {
    if (this.#before !== null) return this.#before.state;
    const { state } = this.#shop.game;
    if (this.#held.size === 0) return state;
    const callers = state.days.callers.map((one) => (this.#held.has(one.car) && one.stage === 'door' ? { ...one, stage: 'expected' as const } : one));
    return { ...state, days: { ...state.days, callers } };
  }

  hear(event: GameEvent): void {
    const { cars, day } = this.#shop;
    const told = event as StoryEvent;
    if (event.type === 'day.arrives' && event.how !== 'foot' && event.how !== 'here') {
      if (this.#before !== null) {
        // He has been out there since eight, and so has his car.
        day.kept = { ...day.kept, coming: day.kept.coming.filter(({ car }) => car !== event.car) };
        cars.put(event.car, 'apron').rolls.waits = false;
        this.room.ways.block('first car', null);
      } else {
        this.#held.set(event.car, told);
        return;
      }
    }
    this.#heard.push(told);
  }

  /** Whoever has come and stands is here now. */
  #arrivals(): void {
    const { cars } = this.#shop;
    for (const [id, event] of this.#held) {
      const car = cars.get(id);
      if (car === null || car.rolls.going !== null) continue;
      this.#held.delete(id);
      this.#heard.push(event);
    }
    this.troupe.drives.clear();
    for (const { car, who, how, stage } of this.#shop.game.state.days.callers) if (this.#held.has(car) && how === 'wheels' && stage !== 'gone' && cars.get(car) !== null) this.troupe.drives.add(who);
    // Nobody's car goes home without them.
    const { leaving } = this.#shop.day.kept;
    if (leaving.length === 0) return;
    this.#shop.day.kept = { ...this.#shop.day.kept, leaving: leaving.map((one) => {
      const who = this.#shop.game.state.days.callers.findLast(({ car }) => car === one.car)?.who;
      const plays = who === undefined ? undefined : this.troupe.all.get(who)?.plays;
      return plays === undefined || plays.now.rides ? one : { ...one, left: Math.max(one.left, WAITS) };
    }) };
  }

  /** The first pull at the chain is the first of the day, and from then on one sees who stands behind it. */
  #dawns(): void {
    const { game, chain } = this.#shop;
    const { number, stage } = game.state.days;
    if (this.#before !== null || number !== 0 || stage !== 'shut' || chain.goal < 0.05) return;
    const text = game.save();
    this.#before = { text, state: loadGame(game.content, text).state };
    game.dispatch({ type: 'day.begin' });
  }

  #does(who: PersonId, what: string, much: number): void {
    const { cars, chain } = this.#shop;
    if (what === 'shutter') {
      const { goal } = chain;
      chain.once();
      this.#yours.others(chain.goal - goal);
    }
    if (what === 'pushes' && much > 0) {
      const car = this.room.of(who);
      if (car !== null && car.spot !== 'bay' && car.rolls.going === null) Object.assign(car.rolls, { waits: true, pushed: true });
    }
    if (what === 'key') {
      const car = this.room.of(who) ?? cars.bay;
      if (car !== null) this.#shop.game.dispatch({ type: 'car.wish', car: car.id, by: 'owner', wish: much > 0 ? 'start' : 'stop' });
    }
  }

  #orders(): void {
    for (const order of this.director.orders()) {
      if (order.what === 'over') this.#kit.over?.();
      else if (order.what === 'open' && this.#before !== null) this.#before = null;
      else {
        const command = commandOf(order, this.#shop.game.state);
        if (command !== null) this.#shop.game.dispatch(command);
      }
    }
  }

  // ---- Every frame

  /** What stands in the bay sounds like this. */
  get #sound(): Signals | null {
    const { bay } = this.#shop.cars;
    return bay !== null && bay.rolls.going === null && bay.signals.rpm > RUNS ? bay.signals : null;
  }

  step(dt: number): void {
    // Behind the title nobody is about yet.
    if (!this.#shop.fresh) return;
    if (this.#pending !== null) this.#recalls();
    const { director, room, troupe } = this;
    room.step(dt);
    this.#dawns();
    this.#arrivals();
    const faces = new Map([...troupe.all.keys()].map((who) => [who, troupe.face(who)!] as const));
    director.hear([...this.#heard.splice(0), ...this.#yours.step(dt, faces)]);
    troupe.holds(director);
    director.tick(dt, this.#sound);
    this.#orders();
    director.drain();
    this.#listens(dt);
    troupe.pass(dt, director);
    this.#stands();
  }

  /** What everybody hears of the car before them. */
  #listens(dt: number): void {
    const { facts } = this.director;
    const noise = NOISES[facts.ear];
    this.#chirp = noise === 'chirps' && facts.engine ? this.#chirp + dt : 0;
    const chirped = this.#chirp > CHIRPS;
    if (chirped) this.#chirp = 0;
    for (const { person: { ears } } of this.troupe.all.values()) {
      ears.engine = facts.engine ? 2 : 0;
      ears.noise = noise;
      if (chirped) ears.chirps++;
    }
  }

  #stands(): void {
    const { ground } = this.#shop;
    for (const [who, { at, head, outline }] of this.#here) {
      const { person, plays } = this.troupe.all.get(who)!;
      const { root } = person.puppet.moves;
      const face = this.troupe.face(who)!;
      outline.follow(root, face);
      // Whoever bends forward is in the way with his head, although his shoes haven't moved.
      if (Math.max(Math.hypot(at.x - root.x, at.z - root.z), Math.hypot(head.x - face.x, head.z - face.z)) < MOVED) continue;
      at.copy(root);
      head.copy(face);
      ground.gate(`person ${who}`, plays.now.rides ? null : { solids: bodyOf(root, face) });
    }
  }

  readonly #p = new Vector3();

  view(): void {
    const { stage } = this.#shop;
    if (this.#rehearsed.length > 0 && this.#pictures-- === 0) this.#rested();
    const { camera, renderer: { domElement: canvas } } = stage;
    const faces = [];
    const tall = canvas.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (const [who, { person }] of this.troupe.all) {
      person.puppet.refine(camera, canvas.height, stage.quality);
      const p = this.#p.copy(this.troupe.face(who)!);
      const far = p.distanceTo(camera.position);
      p.project(camera);
      if (p.z > 1) continue;
      const [x, y, r] = [((p.x + 1) / 2) * canvas.clientWidth, ((1 - p.y) / 2) * canvas.clientHeight, (FACE * tall) / far];
      faces.push({ left: x - r, right: x + r, top: y - r * 1.4, bottom: y + r });
    }
    this.#kit.avoid?.(faces);
  }

  // ---- Saving

  keep(): KeptCast {
    return {
      told: this.#told, story: this.director.save(), troupe: this.#pending ?? this.troupe.save(), yours: this.#yours.now, held: [...this.#held], before: this.#before?.text ?? null,
    };
  }

  stand(kept: unknown): void {
    const { game, chain } = this.#shop;
    const { told = {}, story, troupe = null, yours = null, held = [], before = null } = (kept ?? {}) as Partial<KeptCast>;
    this.#told = structuredClone(told);
    this.#heard = [];
    this.#held.clear();
    for (const [car, event] of held) this.#held.set(car, event);
    this.#before = before === null ? null : { text: before, state: loadGame(game.content, before).state };
    const self = (): GameState => this.#visible;
    this.director = new Director({ get state() { return self(); }, content: game.content }, slice, this.#told, story);
    this.#yours.begins(yours ?? { goal: chain.goal, out: false, crowds: null, job: null });
    this.troupe.load({ people: {} });
    this.#pending = troupe;
    const waits = game.state.days.number === 0 && game.state.days.stage === 'shut';
    this.room.ways.block('first car', waits ? carSolid(...APRON, 0) : null);
    if (story !== undefined) this.director.hear([{ type: 'you.wakes' }]);
  }

  /** Everybody as they were, as soon as all of them have been fetched. */
  #recalls(): void {
    const { people } = this.#pending!;
    const packs = Object.keys(people).map((who) => looksOf(who).pack);
    if (packs.some((pack) => (this.#moulds.get(pack) ?? null) === null)) {
      for (const pack of packs) void this.#fetch(pack);
      return;
    }
    this.room.step(0);
    this.troupe.load(this.#pending!);
    this.#pending = null;
  }

  stop(): void {
    this.troupe.load({ people: {} });
    for (const { person, voice } of this.#made.values()) {
      voice.stop();
      person.dispose();
    }
  }
}
