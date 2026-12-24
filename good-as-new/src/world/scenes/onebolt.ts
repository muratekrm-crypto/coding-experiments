/**
 * The one-bolt build: a quiet morning, an old man on a stool, and a car that squeals. It puts the
 * corner, the car, the hands and the ears together, and lets the rules say what happens. There is no
 * script in here and nothing that knows what would be right.
 *
 *     const scene = await OneBolt.build({ stage, input, controls, sound, foley, base, arrived });
 *     scene.begin(0);                                  // another car, with another slackness
 *     loop: scene.frame(dt); scene.step(dt); scene.view(dt);
 */
import { Mesh, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Foley } from '../../audio/foley.ts';
import type { AudioGraph } from '../../audio/graph.ts';
import { Machine } from '../../audio/machine.ts';
import { Surroundings, placeOf } from '../../audio/room.ts';
import { Street } from '../../audio/street.ts';
import { DOCK, Hands } from '../../hands/hands.ts';
import { CarMachine } from '../../hands/machine.ts';
import { loadModel } from '../../hands/model.ts';
import type { Model } from '../../hands/model.ts';
import type { Input } from '../../input/input.ts';
import type { ControlSettings } from '../../input/settings.ts';
import { loadGame, runFor, signals } from '../../sim/index.ts';
import type { Game, GameEvent, Signals } from '../../sim/index.ts';
import { aimAt } from '../camera/docks.ts';
import { Player } from '../camera/player.ts';
import { SABRI, buildSet } from '../corner/set.ts';
import type { CornerSet } from '../corner/set.ts';
import { Lint } from '../looks/motion/lint.ts';
import { GLOWS } from '../render/craft.ts';
import { DAYLIGHT } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import type { Opening } from '../render/place.ts';
import type { Stage } from '../render/stage.ts';
import { Cab } from './onebolt/cab.ts';
import { Cabin } from './onebolt/cabin.ts';
import type { Switch } from './onebolt/cab.ts';
import { CAR, contentFor, newGame } from './onebolt/car.ts';
import { Listener } from './onebolt/listener.ts';
import { BLOCKS, DOCKS, FLOOR, MAN, START, WINDOW, meant } from './onebolt/places.ts';
import { Running } from './onebolt/running.ts';
import { Sabri } from './onebolt/sabri.ts';
import { facing } from './onebolt/facing.ts';
import { Wary, beWary } from './onebolt/wary.ts';
import { Water } from './onebolt/water.ts';

type P3 = readonly [number, number, number];

const LAMP_AT = [0.552, 0.65, -1.842] as const;
const TAIL_AT = [0.67, 0.67, 1.9] as const;
/** What the packs of the hands are called. */
const PACKS = ['keklik_bay', 'keklik_body', 'hand_first', 'keklik_first'] as const;
/** Seconds somebody may stand about before he shows them what to do, and before he does it once more. */
const HINTS = [4.6, 20] as const;
const MORNING: Daylight = DAYLIGHT.morning;
/** Haze of a metre of air above the yard, nearly twenty times what this morning has elsewhere. */
const MIST = { value: 0.09 };

export interface SceneKit {
  readonly stage: Stage;
  readonly input: Input;
  readonly controls: ControlSettings;
  readonly sound: AudioGraph;
  readonly foley: Foley;
  /** Where the folder `assets` is. */
  readonly base: string;
  /** Told a share from 0 to 1 while things arrive. */
  arrived(share: number): void;
}

/** What the view keeps of itself in a save. */
interface Place {
  nth: number;
  dock: string | null;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

/** `bolt.turned alt_arm 0.94` */
function inShort(event: GameEvent): string {
  const { type, bolt, slot, on, turn, to } = event as GameEvent & { bolt?: string; slot?: string; on?: string; turn?: number; to?: number };
  return [type, bolt ?? slot ?? on, (turn ?? to)?.toFixed(2)].filter((word) => word !== undefined).join(' ');
}

export class OneBolt {
  readonly player: Player;
  readonly hands: Hands;
  readonly sabri: Sabri;
  readonly ear = new Listener();
  readonly machine: CarMachine;
  /** The how manieth car this is. */
  nth = 0;
  /** What the rules gave off in the last frame. */
  signals: Signals;
  /** Something has been finished, so it is worth a save. */
  done: () => void = () => {};
  /** Something for the diary. */
  note: (text: string) => void = () => {};

  readonly #kit: SceneKit;
  readonly #set: CornerSet;
  readonly #cab: Cab;
  readonly #cabin: Cabin;
  readonly #water: Water;
  readonly #running: Running;
  readonly #lint: Lint;
  readonly #voice: Machine;
  readonly #room: Surroundings;
  readonly #street: Street;
  readonly #lamps: { readonly head: (much: number) => void; readonly tail: (much: number) => void };
  #walked = 0;
  #foot = 0;
  /** Where one stood a moment ago, and whether Sabri has already said something about a loose bolt. */
  #stood: string | null = null;
  #coughed = false;
  /** Somebody has done something here, and it doesn't matter what. */
  #touched = false;
  /** Where everything stood that has to do with the belt, as one number, and how much of what the hands did he has seen. */
  #stands = NaN;
  #seen = 0;
  /** Seconds without a step towards the car, how near one has been, and how often he may still help. */
  #lost = { hints: 0, far: Infinity, time: 0 };

  static async build(kit: SceneKit): Promise<OneBolt> {
    const { stage, base, arrived } = kit;
    const shares = { set: 0, packs: 0, look: 0 };
    const tell = () => arrived(shares.set * 0.45 + shares.packs * 0.35 + shares.look * 0.2);
    let here = 0;
    const [set, [bay, body, hand, first]] = await Promise.all([
      buildSet(stage, { arrived: (share) => { shares.set = share; tell(); } }),
      Promise.all(PACKS.map((name) => loadModel(`${base}assets/packs/${name}.wasm`).then((model) => {
        shares.packs = ++here / PACKS.length;
        tell();
        return model;
      }))),
      stage.load().then(() => { shares.look = 1; tell(); }),
    ]);
    return new OneBolt(kit, set, { bay: bay!, body: body!, hand: hand! }, first!);
  }

  private constructor(kit: SceneKit, set: CornerSet, packs: ConstructorParameters<typeof Hands>[0]['packs'], first: Model) {
    const { stage, input, controls, sound, foley } = kit;
    this.#kit = kit;
    this.#set = set;
    // The yard has the mist for itself, and none of it hangs in the room: the other side of the street isn't done yet.
    for (const name of ['yard', 'street']) (set.still.get(name)!.material.uniforms as Record<string, { value: unknown }>).uAirDensity = MIST;
    set.light(MORNING);
    this.#lint = new Lint(stage, stage.room.opening as Opening, 90);
    this.#lint.light = stage.light;

    this.machine = new CarMachine(newGame(0), CAR);
    this.signals = signals(this.#run);
    const { yaw, pitch } = aimAt(START.at, START.to);
    this.player = new Player({
      input, settings: controls, camera: stage.camera,
      world: { floor: FLOOR, docks: DOCKS, blocks: BLOCKS, start: { x: START.at[0], z: START.at[2], yaw, pitch } },
      aim: meant,
      onAct: (ray) => this.#act(ray),
    });
    // The driver got out and left the door open, with the window wound down. That is how one gets at the key.
    this.hands = new Hands({
      stage, packs, player: this.player, foley, machine: this.machine,
      leave: new Set(['glass_fl', 'cabin']), shut: ['door:fr', 'door:rl', 'door:rr', 'door:boot'],
    });
    this.#running = new Running(this.hands.bay, this.hands.belting.belt, packs.bay);
    stage.shades.add({ object: this.hands.bay.dish, at: [0, 0.6 - this.hands.bay.dish.position.y, 0.05 - this.hands.bay.dish.position.z], half: [0.36, 0, 1.44], radius: 0.46, strength: 0.96 });
    this.#cab = new Cab(stage);
    this.#cabin = new Cabin(stage, first);
    this.#water = new Water(stage, this.hands, this.player, foley, {
      wet: () => {
        this.game.dispatch({ type: 'car.splash', car: CAR, by: 'you', region: 'belt', amount: 0.4 });
        this.done();
      },
    });
    this.#lamps = { head: this.#bulbs(LAMP_AT, -1, 'glow_warm', 0.082), tail: this.#bulbs(TAIL_AT, 1, 'glow_red', 0.03) };
    this.sabri = new Sabri(set.sabri, set.tea, sound);
    beWary(this.hands, this.player, () => this.signals.rpm > 60, () => this.sabri.tut());

    this.#voice = new Machine(sound, this.#run, { character: 'saloon' });
    this.#voice.stand([0, 0, 0]);
    this.#room = new Surroundings(sound, { foley, corners: { compressor: [-2.27, 0.4, -1.35], stove: [2.3, 0.7, 4.42] } });
    this.#room.set({ hour: 7.6, day: 2, month: 9, celsius: 17, wind: 0.1, shutter: 0.7 });
    this.#street = new Street(sound, this.#room, { seed: 3 });
  }

  get game(): Game {
    return this.machine.game;
  }

  get #car() {
    return this.game.state.cars[CAR]!;
  }

  get #run() {
    return runFor(this.#car, this.game.content);
  }

  /** The engine turns, by itself or with help. */
  get turns(): boolean {
    return this.signals.rpm > 20;
  }

  /** Two lamps, left and right: the whole glass fills with light when there is current, and is only glass when there is none. */
  #bulbs([x, y, z]: P3, way: -1 | 1, colour: 'glow_warm' | 'glow_red', r: number): (much: number) => void {
    const { stage } = this.#kit;
    const material = stage.materials.set();
    const both = [-1, 1].map((side) => {
      const bulb = facing([[0, r * 0.22], [r * 0.6, r * 0.16], [r, 0]], { segments: 28 }).at(0, 0, 0, 0, way === 1 ? 0 : 180).at(side * x, y, z).of('resin', colour, 0, GLOWS);
      const mesh = new Mesh(bulb.geometry(), material);
      stage.join(mesh, { casts: false });
      return mesh;
    });
    const shine = (much: number): void => {
      material.glow = much;
      for (const mesh of both) mesh.visible = much > 0.01;
    };
    shine(0);
    return shine;
  }

  // ---- What can be meant ------------------------------------------------------------------------

  /** What is under the cursor that a click does something with. */
  get under(): 'lean' | 'hand' | Switch | null {
    const { player, hands } = this;
    const ray = player.pointer.ray();
    if (player.rig.dock === null) {
      const aim = meant(ray);
      return aim === null ? null : aim.lean === false ? 'hand' : 'lean';
    }
    if (player.rig.dock.id === WINDOW.id) return this.#cab.under(ray);
    if (player.rig.dock.id !== DOCK.id) return null;
    return this.#water.under(ray) || hands.ways.under(ray) !== null || hands.belting.meant({ ray }) !== null ? 'hand' : null;
  }

  #act(ray: Ray): void {
    const { dock } = this.player.rig;
    if (dock?.id === WINDOW.id) {
      const what = this.#cab.under(ray);
      if (what !== null) this.use(what);
    } else if (dock?.id === DOCK.id) this.#touch(ray);
    else if (meant(ray)?.lean === false) {
      this.#lost.time = 0;
      this.sabri.asked(!this.#touched);
    }
  }

  /** Nothing in the bay takes a press in silence. */
  #touch(ray: Ray): void {
    const { hands } = this;
    const found = hands.under(ray);
    if (!found.turns || !this.turns) return hands.touch(found);
    hands.work.start(new Wary(hands, () => found.at.clone()));
    this.sabri.tut();
  }

  use(what: Switch): void {
    this.#touched = true;
    const { controls, running, wheel } = this.#car.live;
    const { foley } = this.#kit;
    const at = this.#cab.point(what).toArray();
    if (what === 'lights') {
      foley.light.switch(at);
      this.game.dispatch({ type: 'car.controls', car: CAR, by: 'you', set: { lights: !controls.lights } });
    } else {
      foley.knock('steel', 0.18, at);
      const on = running || wheel.wish === 'start' || controls.key !== 'off';
      this.game.dispatch({ type: 'car.wish', car: CAR, by: 'you', wish: on ? 'stop' : 'start' });
    }
    this.note(`${what} used`);
    this.done();
  }

  // ---- Another car, or an old one -----------------------------------------------------------------

  begin(nth: number): void {
    this.nth = nth;
    this.note(`car ${nth}`);
    this.#become(newGame(nth));
    this.sabri.forget();
  }

  #become(game: Game): void {
    this.machine.game = game;
    this.machine.said.length = 0;
    this.signals = signals(this.#run);
    this.#touched = this.#car.log.some(({ by }) => by === 'you');
    this.#stands = NaN;
    this.hands.recall();
  }

  save(): string {
    this.hands.belting.letGo();
    return this.game.save();
  }

  /** Throws when it can't be read, and then everything is as it was. */
  open(state: string): void {
    const game = loadGame(contentFor(this.nth), state);
    if (game.state.cars[CAR] === undefined) throw new Error('This save has no car in it');
    this.#become(game);
    this.sabri.forget();
  }

  glance(): { day: number; minute: number; money: number } {
    const { day, minute } = this.game.state.clock;
    return { day, minute: Math.floor(minute), money: 0 };
  }

  place(): Place {
    const { rig } = this.player;
    const { x, z } = rig.walker.body;
    return { nth: this.nth, dock: rig.dock?.id ?? null, x, z, yaw: rig.look.yaw, pitch: rig.look.pitch };
  }

  /** Puts the player where a save says, or at the beginning. */
  stand(kept: unknown): void {
    const { yaw, pitch } = aimAt(START.at, START.to);
    const first: Place = { nth: this.nth, dock: null, x: START.at[0], z: START.at[2], yaw, pitch };
    const given = (typeof kept === 'object' && kept !== null ? kept : {}) as Partial<Place>;
    const of = (name: 'nth' | 'x' | 'z' | 'yaw' | 'pitch') => (Number.isFinite(given[name]) ? given[name] as number : first[name]);
    this.nth = of('nth');
    const { player, player: { rig } } = this;
    player.leave();
    rig.walker.put(of('x'), of('z'));
    Object.assign(rig.look, { yaw: of('yaw'), pitch: of('pitch') });
    if (typeof given.dock === 'string') player.goTo(given.dock);
    // Whoever comes back is there, and doesn't have to walk.
    for (let i = 0; i < 40; i++) rig.step(0.1);
    rig.apply(this.#kit.stage.camera);
    this.#kit.stage.blink();
  }

  // ---- Every frame ------------------------------------------------------------------------------------

  frame(dt: number): void {
    this.player.frame(dt);
    this.hands.frame(dt);
    this.#water.frame(dt);
  }

  /** Sabri looks up at whoever has pushed up the shutter. */
  greet(): void {
    this.sabri.greet();
    // Whoever is here for the second car has turned a key before.
    this.#lost = { hints: this.nth === 0 ? HINTS.length : 0, far: Infinity, time: 0 };
  }

  /** The morning before anybody has come: he drinks his tea, and dust hangs in the light. */
  idle(dt: number): void {
    this.signals = signals(this.#run);
    this.sabri.step(dt, this.ear, this.signals);
    this.#lint.pass(dt);
    this.#air(dt);
  }

  /** The room and the street, as they sound from where one stands. */
  #air(dt: number): void {
    this.#room.set({ engine: Math.min(1, (this.signals.rpm / 1000) * 0.5) });
    this.#room.tick(dt, this.player.rig.eye.toArray());
    this.#street.tick(dt);
  }

  step(dt: number): void {
    const { foley } = this.#kit;
    this.game.tick(dt);
    const now = this.signals = signals(this.#run);
    this.ear.hear(dt, now);
    this.#running.step(dt, now);
    const { controls } = this.#car.live;
    this.#cab.step(dt, controls, now);
    this.#cabin.step(dt, controls.key !== 'off', now);
    this.hands.step(dt);
    this.#water.step(dt, this.#car.grime['belt']?.wet ?? 0, Math.min(1, now.rpm / 900));
    if (this.machine.said.length > 0) {
      for (const event of this.machine.said) this.note(inShort(event));
      this.machine.said.length = 0;
      this.done();
    }
    this.game.drain();
    this.#watches();
    this.sabri.step(dt, this.ear, now);
    this.#lint.pass(dt);
    this.#forgets();
    this.#dawdles(dt);

    this.#lamps.head(now.lamps.head * 9);
    this.#lamps.tail(now.lamps.head * 3);

    const { rig } = this.player;
    const eye = rig.eye.toArray();
    const { walked } = rig.walker;
    if (walked - this.#walked > 0.7) {
      this.#walked = walked;
      this.#foot = 1 - this.#foot;
      foley.step('concrete', 0.4, [eye[0] + (this.#foot - 0.5) * 0.2, 0.05, eye[2]]);
    }
    this.#air(dt);
    this.#voice.hear(now, eye, { hood: 1 });
  }

  /** What an old man sees of what goes on over there: that something was moved, and that a thread is about to go or has gone. */
  #watches(): void {
    const { machine, hands: { work: { notes } } } = this;
    const [belt, alternator] = [machine.part('belt'), machine.part('alternator')];
    const stands = [Number(belt.fitted), Number(alternator.fitted), alternator.adjust, machine.bolt('alt_arm').turn, machine.bolt('alt_pivot').turn].reduce((sum, one) => sum * 7 + one, 0);
    if (Math.abs(stands - this.#stands) > 1e-6) this.ear.touch();
    this.#stands = stands;
    for (; this.#seen < notes.length; this.#seen++) {
      const { what } = notes[this.#seen]!;
      this.#touched = true;
      if (what === 'last') this.sabri.tut(true);
      else if (what === 'strip') this.sabri.wince();
    }
  }

  /** Whoever walks away from one tight and one loose bolt hears an old man clear his throat. */
  #forgets(): void {
    const stood = this.player.rig.dock?.id ?? null;
    const left = this.#stood === DOCK.id && stood !== DOCK.id;
    this.#stood = stood;
    if (!left) return;
    const [one, other] = ['alt_arm', 'alt_pivot'].map((id) => this.machine.bolt(id).turn) as [number, number];
    const forgotten = Math.max(one, other) > 0.6 && Math.min(one, other) < 0.5;
    if (forgotten && !this.#coughed) this.sabri.cough();
    this.#coughed = forgotten;
  }

  /** Whoever stands about is shown with a hand what one does with a car. Whoever has once leant in finds the rest. */
  #dawdles(dt: number): void {
    const lost = this.#lost;
    if (lost.hints === 0) return;
    const { rig } = this.player;
    if (rig.dock !== null) {
      if (rig.dock.id !== MAN.id) lost.hints = 0;
      return;
    }
    const far = Math.hypot(rig.eye.x, rig.eye.z - WINDOW.at[2]);
    if (far < lost.far - 0.25) Object.assign(lost, { far, time: 0 });
    lost.time += dt;
    if (lost.time < HINTS[HINTS.length - lost.hints]! || this.sabri.mood !== 'calm') return;
    lost.hints--;
    lost.time = 0;
    this.sabri.show();
  }

  readonly #ahead = new Vector3();

  /** `bent`: from 0 to 1, how far somebody bends down to look in under the shutter. */
  view(dt: number, bent = 0): void {
    const { stage, sound } = this.#kit;
    const { rig } = this.player;
    const { camera, lens } = stage;
    if (bent > 0.001) {
      rig.apply(camera);
      camera.position.y -= 0.42 * bent;
      camera.rotateX(0.2 * bent);
      camera.updateMatrixWorld();
    }
    sound.listen(rig.eye.toArray(), camera.getWorldDirection(this.#ahead).toArray());
    sound.place(placeOf(rig.eye.toArray()));
    const { dock } = rig;
    const lean = dock === null ? 0 : 0.35;
    lens.lean += (lean - lens.lean) * (1 - Math.exp(-dt / 0.18));
    if (lens.lean < 0.002) lens.lean = 0;
    if (dock !== null) lens.focus += (new Vector3(...dock.to).distanceTo(rig.eye) - lens.focus) * (1 - Math.exp(-dt / 0.12));
    const fine = stage.quality !== 'low';
    this.#set.refine();
    this.sabri.refine(camera, fine);
  }

  /** How bright the player wants it, 1 as it was lit. */
  set brightness(much: number) {
    const { inside, outside } = MORNING.exposure;
    this.#set.light({ ...MORNING, exposure: { inside: inside * much, outside: outside * much } });
  }

  /** For good: another one is about to be built. */
  stop(): void {
    for (const one of [this.#voice, this.#room, this.#street, this.sabri]) one.stop();
    this.#kit.foley.stop();
  }

  /** Where something is that a script may point at. */
  point(name: string): Vector3 | null {
    if (name === 'key' || name === 'lights') return this.#cab.point(name);
    if (name === 'front') return new Vector3(0, 0.75, -1.9);
    if (name === 'window') return new Vector3(-0.8, 1.1, 0.1);
    if (name === 'water') return this.#water.object.position.clone();
    if (name === 'sabri') return new Vector3(...SABRI.at).setY(0.95);
    return this.hands.point(name);
  }
}
