/**
 * No. 14, a street, a car and you: the stage of the game. One game with every rule there is, one owner
 * for the cars, one for the day, and the room they are all in. Nothing in here knows what would be
 * right to do. What one can see and do beyond that hangs in `shop/parts.ts`.
 *
 *     const scene = await Shop.build(kit, content);
 *     scene.begin(0); scene.stand(undefined);          // the day behind the title
 *     scene.greet();                                   // the shutter is down, and one stands behind it
 *     loop: scene.frame(dt); scene.step(dt); scene.view(dt);
 */
import { Vector3 } from 'three';
import type { Ray } from 'three';
import { Surroundings, placeOf } from '../../audio/room.ts';
import { Street } from '../../audio/street.ts';
import type { AudioGraph } from '../../audio/graph.ts';
import type { Foley } from '../../audio/foley.ts';
import type { Scene, SceneKit, Whereabouts } from '../../app/scene.ts';
import { MARKS, SHOP } from '../../content/places/shop.ts';
import type { MarkId } from '../../content/places/shop.ts';
import { STEP, createGame, dateOf, loadGame, skyOf } from '../../sim/index.ts';
import type { Content, Game, GameEvent } from '../../sim/index.ts';
import { Player } from '../camera/player.ts';
import type { How } from '../fx/paper.ts';
import type { Daylight } from '../render/daylight.ts';
import { Models } from '../render/model.ts';
import type { Stage } from '../render/stage.ts';
import { Chain, UP } from '../shop/chain.ts';
import { Ground } from '../shop/ground.ts';
import type { Subtitles } from '../../ui/papers/subtitles.ts';
import type { Papers } from './shop/visit/papers.ts';
import type { Gate } from '../shop/ground.ts';
import { isDark, lightAt } from '../shop/hours.ts';
import type { Weather } from '../shop/hours.ts';
import { Outside, STREET_PACK } from '../shop/outside.ts';
import { LAMP_NAMES, Room } from '../shop/room.ts';
import type { LampName } from '../shop/room.ts';
import { swingsOf } from '../shop/swings.ts';
import type { Swing } from '../shop/swings.ts';
import { Things, boxOf } from '../shop/things.ts';
import type { Thing } from '../shop/things.ts';
import { Cars, NOBODY } from './shop/cars.ts';
import type { KeptCars } from './shop/cars.ts';
import { inBay } from './shop/traffic.ts';
import { coming, Day } from './shop/day.ts';
import type { KeptDay } from './shop/day.ts';
import { Hands } from './shop/hands.ts';
import type { KeptHands } from './shop/hands.ts';
import { HourShown, forecast } from './shop/hour.ts';
import { PARTS } from './shop/parts.ts';
import type { Part } from './shop/parts.ts';

/** What is played in it. */
export interface Play {
  readonly content: Content;
  /** By the side door: the day has begun, and the first car stands in the bay, with its bonnet up if one likes. */
  readonly visit: { readonly up: boolean } | null;
  /** A number for another game. */
  seed(): number;
}

/** Where one stands behind the title: under the half open paper one sees the sun on the floor, and the street. */
const TITLE = { x: -0.5, z: -3.7, yaw: 2.86, pitch: 0.05 } as const;
/** And at the beginning: with the chain in sight, and not in the way of whoever comes. */
const BEGINS = { x: 1.55, z: 2.7, yaw: 2.95, pitch: -0.02 } as const;
/** Or before the car, if one has come for that. */
const BEFORE = { x: -0.3, z: -3.05, yaw: 3.06, pitch: -0.36 } as const;
/** Minutes the sun moves before anything is lit anew, and seconds between two times that is done. */
const SUN = { minutes: 1.5, every: 0.12 } as const;
/** Up to here a head passes under the shutter. */
const HEAD = 1.72;
/** Metres of one's steps. */
const STRIDE = 0.72;
const CLOSED: Gate = {
  solids: [{ kind: 'box', at: [(SHOP.door.from + SHOP.door.to) / 2, 5.13], size: [SHOP.door.to - SHOP.door.from, 0.27], from: 0, to: 3 }],
  blocks: [{ at: [(SHOP.door.from + SHOP.door.to) / 2, 1.5, 5.13], size: [SHOP.door.to - SHOP.door.from, 3, 0.27] }],
};
/** What comes from where one hears it. */
const CORNERS = { compressor: [-2.27, 0.4, -1.35], stove: [-1.45, 0.6, -6.6] } as const;

/** What the view keeps of itself in a save. */
interface Place extends Whereabouts {
  readonly pitch: number;
  /** Up in the loft. */
  readonly above: boolean;
  /** Nobody has begun yet. */
  readonly title: boolean;
  readonly shutter: number;
  /** What stands open. */
  readonly open: readonly string[];
  /** Lamps that somebody has switched the other way than the hour would. */
  readonly lamps: readonly LampName[];
  readonly cars: KeptCars;
  readonly day: KeptDay;
  readonly hands: Partial<KeptHands>;
  readonly parts: Readonly<Record<string, unknown>>;
}

export class Shop implements Scene {
  readonly player: Player;
  readonly stage: Stage;
  readonly sound: AudioGraph;
  readonly foley: Foley;
  /** What somebody says, on paper. */
  readonly subtitles: Subtitles;
  /** What is laid before you when there is something to say. */
  readonly papers: Papers;
  readonly models: Models;
  readonly room: Room;
  readonly ground: Ground;
  readonly things = new Things();
  readonly chain: Chain;
  readonly cars: Cars;
  readonly day: Day;
  /** On the car in the bay. */
  hands!: Hands;
  readonly hour = new HourShown();
  /** What the air and the street sound like. `air.arrive(spot)` says how something outside is heard. */
  readonly air: Surroundings;
  readonly street: Street;
  readonly nth = 0;
  /** There is nothing else to do as long as the shutter is down, and later it is a spanner. */
  get pull(): 'waits' | 'pulls' | null {
    if (this.chain.held) return 'pulls';
    if (this.room.shutter.gap < HEAD && this.under === 'chain') return 'waits';
    return this.hands.pull;
  }

  /** Behind the title it has long been open. */
  get fresh(): boolean {
    return !this.#title;
  }

  game: Game;
  /** What falls from the sky. Whoever builds weather changes it, and the light follows. */
  weather: Weather = { look: 'sun', much: 0 };
  light: Daylight;
  sounds: How = { when: 'near', larger: false };
  /** Asked before anything is used that lies under a click, by its name or null: a hand may be pointing. True if that was all. */
  meant: (name: string | null, ray: Ray) => boolean = () => false;
  /** Two slaps on the roof, once somebody is there who can say something about it. */
  slaps: (() => void) | null = null;
  done: () => void = () => {};
  note: (text: string) => void = () => {};

  readonly #play: Play;
  readonly #swings: readonly Swing[];
  readonly #parts = new Map<string, Part>();
  /** Whatever comes when it is there. Nobody waits for it, but a script that wants to see it. */
  readonly soon: Promise<void>[] = [];
  /** What a save knew of parts that are still on their way. */
  #kept: Readonly<Record<string, unknown>> = {};
  /** Whoever has come by the side door. */
  #visitor: KeptCars | null = null;
  #outside: Outside | null = null;
  #title = true;
  #bright = 1;
  #lit = { minute: NaN, weather: this.weather, bright: 1, ago: 0 };
  #shut: boolean | null = null;
  #walked = 0;
  #foot = 0;
  #stopped = false;

  static async build(kit: SceneKit, play: Play): Promise<Shop> {
    const { stage, arrived } = kit;
    const models = new Models(stage.materials, stage.book);
    let here = 0;
    const share = <T>(much: number, what: Promise<T>): Promise<T> => what.then((it) => {
      arrived(here += much);
      return it;
    });
    const [room] = await Promise.all([share(0.4, Room.load(stage, models)), share(0.1, stage.load())]);
    const shop = new Shop(kit, models, room, play);
    await share(0.2, shop.cars.load());
    shop.hands = await share(0.15, Hands.load(shop, kit.base));
    await share(0.15, shop.#fill());
    shop.begin();
    shop.#rehearse();
    return shop;
  }

  private constructor(kit: SceneKit, models: Models, room: Room, play: Play) {
    const { stage, input, controls, sound, foley, subtitles, papers } = kit;
    [this.stage, this.sound, this.foley, this.models, this.room, this.subtitles, this.papers] = [stage, sound, foley, models, room, subtitles, papers];
    this.#play = play;
    this.light = stage.light;
    this.game = createGame(play.content, 1);
    this.hour.set(this.game.state.clock);

    this.ground = new Ground([room.building, room.things, room.small].map(({ mould }) => mould));
    this.player = new Player({
      input, settings: controls, camera: stage.camera,
      world: { floor: this.ground.plans[0], docks: [], start: BEGINS },
      aim: () => null,
      onAct: (ray) => this.#uses(this.things.under(ray), ray),
    });
    this.chain = new Chain(room, foley);
    this.#swings = swingsOf([room.building, room.things, room.small]);
    this.#hang();

    const game = (): Game => this.game;
    this.cars = new Cars({
      stage, models, sound, ground: this.ground, regions: room.regions, game, gap: () => room.shutter.gap,
      feet: () => {
        const { body: { x, z }, feet } = this.player.rig.walker;
        return { x, z, y: feet };
      },
    });
    this.day = new Day({ cars: this.cars, game, open: () => room.open });
    this.cars.onStands = (id, spot) => {
      this.note(`${id} stands: ${spot}`);
      this.day.stands(id, spot);
      this.done();
    };
    this.cars.onGone = (id) => {
      this.note(`${id} is gone`);
      this.done();
    };
    this.cars.onWaits = (id) => {
      const { x, z } = this.cars.get(id)!.pose;
      this.street.toot([x, 0.6, z]);
    };
    this.air = new Surroundings(sound, { foley, corners: CORNERS });
    this.street = new Street(sound, this.air, { seed: 3 });
    stage.shadows.focus(new Vector3(0, 1, 3.5), 11, 40);
  }

  /** Everything one can use with a click that the packs know of. */
  #hang(): void {
    const { room, things, chain, foley } = this;
    const { gestures } = this.player;
    const links = boxOf(room.building.find('shutter-chain'));
    links.expandByVector(new Vector3(0.05, 0, 0.05));
    things.add({ name: 'chain', box: links, use: () => chain.once() });
    chain.listen(gestures, ({ ray }) => this.things.under(ray)?.name === 'chain');
    for (const name of LAMP_NAMES) {
      const node = room.find(name);
      const box = boxOf(node);
      things.add({ name, box, reach: 3.2, use: () => {
        foley.light.switch(node.getWorldPosition(new Vector3()).toArray());
        room.switch(name);
        this.done();
      } });
    }
    for (const swing of this.#swings) {
      things.add({ name: swing.name, box: swing.box, use: () => {
        swing.use(foley);
        this.done();
      } });
    }
  }

  /** The rest of the world: the street, and whatever hangs in `PARTS`. */
  async #fill(): Promise<void> {
    const { stage, room, models, ground, cars } = this;
    const street = await models.load(STREET_PACK);
    this.#outside = await Outside.build(stage, room.regions, street);
    ground.add(street);
    // It comes on the second day at the earliest. Until it is there, what it would bring is pushed.
    void cars.loadTruck();
    for (const [name, make] of Object.entries(PARTS)) {
      const part = make(this);
      if (part instanceof Promise) this.soon.push(part.then((one) => this.#join(name, one)));
      else this.#join(name, part);
    }
  }

  /**
   * Whatever is done for the first time takes many times as long. So before anybody sees it, whoever comes today
   * has stood in the bay for a moment and hands have been laid on their car, in a game that nobody plays. And
   * they have thought about it on their way here and on their way home: nothing takes the rules longer.
   */
  #rehearse(): void {
    const { game, cars, hands, player: { rig } } = this;
    const { town } = game.content;
    this.game = createGame(game.content, 1);
    for (const id of coming(game)) {
      const known = town!.cars[id];
      if (known === undefined) continue;
      const { model, owner, colour, plate, odo } = known;
      this.game.dispatch({ type: 'car.arrive', car: { id, model, owner, colour, plate, odo } });
      cars.put(id, 'bay');
      for (let i = 0; i < 3; i++) {
        hands.frame(STEP);
        hands.step(STEP);
        this.game.tick(STEP);
        cars.show(STEP, rig.eye.toArray(), this.game.drain());
        hands.show();
      }
      hands.forget();
      cars.kept = NOBODY;
      this.game.dispatch({ type: 'job.open', car: id });
      this.game.dispatch({ type: 'job.hand', job: this.game.state.jobs.at(-1)!.id, say: 'free' });
    }
    this.game = game;
    hands.forget();
  }

  /** Something new is there, sooner or later. */
  #join(name: string, part: Part): void {
    if (this.#stopped) return part.stop?.();
    this.#parts.set(name, part);
    part.lit?.(this.light);
    part.stand?.(this.#kept[name]);
  }

  part(name: string): Part | undefined {
    return this.#parts.get(name);
  }

  // ---- What can be pointed at

  /** Whatever one can click on, by its name. */
  use(name: string): void {
    const thing = this.things.get(name);
    if (thing === undefined) throw new Error(`There is no "${name}" to use, only ${this.things.names.join(', ')}`);
    this.#uses(thing, this.player.pointer.ray());
  }

  #uses(thing: Thing | null, ray: Ray): void {
    if (!this.meant(thing?.name ?? null, ray)) thing?.use(ray);
  }

  /** Opened by the side door: one car, and nobody who tells a story about it. */
  get alone(): boolean {
    return this.#play.visit !== null;
  }

  get lamps(): readonly LampName[] {
    return LAMP_NAMES;
  }

  get under(): string | null {
    return this.things.under(this.player.pointer.ray())?.name ?? null;
  }

  /** Where something is that a script may point at. */
  point(name: string): Vector3 | null {
    return this.hands.point(name) ?? this.things.middle(name) ?? (name in MARKS ? new Vector3(...MARKS[name as MarkId].at) : null);
  }

  // ---- Beginnings and saves

  begin(): void {
    const { content, seed, visit } = this.#play;
    this.#become(createGame(content, seed()));
    this.#title = true;
    if (visit !== null) this.#visit(visit.up);
    this.cars.expect(coming(this.game));
  }

  #become(game: Game): void {
    this.game = game;
    this.hour.set(game.state.clock);
    this.weather = forecast(game.content.plan!, this.hour.day);
  }

  greet(): void {
    this.#title = false;
    this.stand(undefined);
  }

  /** The day is on, and what somebody has come for stands in the bay, also behind the title. */
  #visit(up: boolean): void {
    this.game.dispatch({ type: 'day.begin' });
    for (let i = 0; i < 9; i++) {
      this.game.tick(STEP);
      const came = this.game.drain().find((event): event is Extract<GameEvent, { type: 'day.arrives' }> => event.type === 'day.arrives');
      if (came === undefined) continue;
      this.#visitor = { ...NOBODY, cars: { [came.car]: inBay() }, doors: { [came.car]: up ? ['bonnet', 'stay'] : [] } };
      this.day.stands(came.car, 'bay');
      this.hour.set(this.game.state.clock);
      return;
    }
    throw new Error('Nobody has come');
  }

  save(): string {
    return this.game.save();
  }

  open(state: string): void {
    this.#become(loadGame(this.#play.content, state));
    this.#title = false;
    this.cars.expect(coming(this.game));
  }

  glance(): { day: number; minute: number; money: number | null } {
    const { clock: { minute }, days, money } = this.game.state;
    return { day: Math.max(1, days.number), minute: Math.floor(minute), money };
  }

  place(): Place {
    const { rig } = this.player;
    const { x, z } = rig.walker.body;
    return {
      dock: rig.dock?.id ?? null, x, z, yaw: rig.look.yaw, pitch: rig.look.pitch, above: this.ground.above, title: this.#title,
      shutter: this.chain.goal, open: this.#swings.filter(({ goal }) => goal > 0.5).map(({ name }) => name), lamps: this.room.others,
      cars: this.cars.kept, day: this.day.kept, hands: this.hands.kept,
      parts: { ...this.#kept, ...Object.fromEntries([...this.#parts].flatMap(([name, part]) => (part.keep === undefined ? [] : [[name, part.keep()]]))) },
    };
  }

  /** What a beginning looks like: behind the title a morning that has long begun, and for you one that hasn't. */
  #first(): Place {
    const cars = this.#visitor ?? NOBODY;
    return { dock: null, ...(this.#title ? TITLE : cars === NOBODY ? BEGINS : BEFORE), above: false, title: this.#title, shutter: this.#title || cars !== NOBODY ? UP : 0, open: [], lamps: [], cars, day: { coming: [], leaving: [] }, hands: {}, parts: {} };
  }

  stand(kept: unknown): void {
    const given = typeof kept === 'object' && kept !== null ? kept as Partial<Place> : {};
    const all = { ...this.#first(), ...given };
    this.#title = all.title;
    const { player: { rig }, ground } = this;
    this.player.leave();
    this.chain.set(all.shutter);
    this.#bars();
    for (const swing of this.#swings) swing.set(all.open.includes(swing.name) ? 1 : 0);
    this.room.others = all.lamps;
    this.hands.forget();
    this.cars.kept = all.cars;
    this.day.kept = all.day;
    this.hands.kept = all.hands;
    this.hands.recall();
    this.#kept = all.parts;
    for (const [name, part] of this.#parts) part.stand?.(all.parts[name]);
    ground.put(this.player, all.x, all.z, all.above);
    Object.assign(rig.look, { yaw: all.yaw, pitch: all.pitch });
    if (all.dock !== null) this.player.goTo(all.dock);
    // Whoever comes back is there, and doesn't have to walk.
    for (let i = 0; i < 40; i++) rig.step(0.1);
    rig.apply(this.stage.camera);
    this.#shine();
    this.cars.show(0, rig.eye.toArray(), []);
    this.stage.touch();
    this.stage.blink();
  }

  // ---- Every frame

  frame(dt: number): void {
    this.ground.step(this.player);
    this.player.frame(dt);
    this.hands.frame(dt);
  }

  step(dt: number): void {
    const { game, day, cars } = this;
    this.#moves(dt);
    cars.step(dt);
    this.hands.step(dt);
    game.tick(dt);
    day.step(dt);
    const events = [...this.hands.heard(), ...game.drain()];
    for (const event of events) {
      day.hear(event);
      for (const part of this.#parts.values()) part.hear?.(event);
      if ('by' in event && event.by === 'you') this.done();
      if (event.type !== 'clock.moved') this.note(event.type);
    }
    const { day: before } = this.hour;
    this.hour.step(dt, game.state.clock);
    if (this.hour.day !== before) this.weather = forecast(game.content.plan!, this.hour.day);
    this.#lives(dt, events);
    this.#steps();
  }

  idle(dt: number): void {
    this.#moves(dt);
    this.#lives(dt, []);
  }

  /** What hands have set going goes on without them. */
  #moves(dt: number): void {
    this.chain.step(dt);
    this.#bars();
    for (const swing of this.#swings) swing.step(dt, this.foley);
  }

  /** Nobody walks through a shutter. */
  #bars(): void {
    const shut = this.room.shutter.gap < HEAD;
    if (shut === this.#shut) return;
    this.#shut = shut;
    this.ground.gate('shutter', shut ? CLOSED : null);
  }

  #lives(dt: number, events: readonly GameEvent[]): void {
    const ear = this.player.rig.eye.toArray();
    this.#sun(dt);
    this.cars.show(dt, ear, events);
    this.hands.show();
    for (const part of this.#parts.values()) part.step?.(dt);
    const { state: { clock }, content } = this.game;
    const { month, weekday } = dateOf(content.plan!, clock.day);
    const loud = Math.max(0, ...this.cars.all.map(({ signals: { rpm }, view: { root: { position } } }) => (rpm / 2000) / (1 + position.distanceTo(this.player.rig.eye) / 6)));
    this.air.set({
      hour: this.hour.shown / 60, day: weekday, month, celsius: skyOf(content.plan!, clock.day).day - 8 * Math.abs(this.hour.shown / 60 - 14) / 8,
      rain: this.weather.look === 'rain' ? this.weather.much : 0, snow: this.weather.look === 'snow' ? this.weather.much : 0,
      shutter: this.room.open, tubes: this.room.burns('lamp:tube_1') || this.room.burns('lamp:tube_2') ? 1 : 0, engine: Math.min(1, loud),
      back: this.#swings.find(({ name }) => name === 'door:back')?.share ?? 0,
    });
    this.air.tick(dt, ear);
    this.street.tick(dt);
  }

  #steps(): void {
    const { rig: { eye, walker: { walked, feet } } } = this.player;
    if (walked - this.#walked < STRIDE && walked >= this.#walked) return;
    this.#walked = walked;
    this.#foot = 1 - this.#foot;
    const wood = feet > 0.1 || (eye.z < -5 && !this.ground.above);
    this.foley.step(wood ? 'wood' : 'concrete', 0.4, [eye.x + (this.#foot - 0.5) * 0.2, feet + 0.05, eye.z]);
  }

  // ---- Light

  #sun(dt: number): void {
    const { minute, weather, bright } = this.#lit;
    this.#lit.ago += dt;
    const { shown } = this.hour;
    if (this.#lit.ago < SUN.every || (weather === this.weather && bright === this.#bright && Math.abs(shown - minute) < SUN.minutes)) return;
    this.#shine();
  }

  #shine(): void {
    this.#lit = { minute: this.hour.shown, weather: this.weather, bright: this.#bright, ago: 0 };
    const light = lightAt(this.hour.shown, this.weather);
    const { inside, outside } = light.exposure;
    this.light = { ...light, exposure: { inside: inside * this.#bright, outside: outside * this.#bright } };
    this.room.lit = this.light;
    if (this.#outside !== null) this.#outside.lit = this.light;
    for (const part of this.#parts.values()) part.lit?.(this.light);
  }

  /** Somebody has to have light for what they do in here. */
  get dark(): boolean {
    return isDark(this.light);
  }

  set brightness(much: number) {
    this.#bright = much;
  }

  set calm(_on: boolean) {}

  // ---- The picture

  readonly #ahead = new Vector3();

  view(dt: number, bent: number): void {
    const { stage: { camera, lens }, sound, player: { rig } } = this;
    if (bent > 0.001) {
      rig.apply(camera);
      camera.position.y -= 0.3 * bent;
      camera.rotateX(0.12 * bent);
      camera.updateMatrixWorld();
    }
    const eye = rig.eye.toArray();
    sound.listen(eye, camera.getWorldDirection(this.#ahead).toArray());
    sound.place(placeOf(eye));
    const { dock } = rig;
    lens.lean += ((dock === null ? 0 : 0.35) - lens.lean) * (1 - Math.exp(-dt / 0.18));
    if (lens.lean < 0.002) lens.lean = 0;
    if (dock !== null) lens.focus += (new Vector3(...dock.to).distanceTo(rig.eye) - lens.focus) * (1 - Math.exp(-dt / 0.12));
    for (const part of this.#parts.values()) part.view?.(dt);
    this.room.refine();
    this.#outside?.refine();
  }

  wake(): void {
    for (const part of this.#parts.values()) part.wake?.();
  }

  stop(): void {
    this.#stopped = true;
    for (const one of [this.air, this.street, this.cars]) one.stop();
    for (const part of this.#parts.values()) part.stop?.();
    this.foley.stop();
  }
}
