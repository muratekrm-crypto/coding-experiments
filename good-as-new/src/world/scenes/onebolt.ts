/**
 * The one-bolt build: a quiet morning, an old man on a stool, and a car that squeals. It puts the
 * corner, the car, the hands and the ears together, and lets the rules say what happens. There is no
 * script in here and nothing that knows what would be right.
 *
 *     const scene = await OneBolt.build({ stage, input, controls, sound, foley, base, arrived });
 *     scene.begin(1, scene.hour);                      // another car, with another plate and another trouble
 *     loop: scene.frame(dt); scene.step(dt); scene.view(dt);
 *     scene.swing(true); scene.shut;                   // the bonnet is down, so somebody may want the car back
 *     scene.leave(); loop: scene.away(dt);             // it is driven away, and one hears how
 */
import { Mesh, Object3D, Vector2, Vector3 } from 'three';
import type { Ray } from 'three';
import { Machine } from '../../audio/machine.ts';
import { Surroundings, placeOf } from '../../audio/room.ts';
import { Street } from '../../audio/street.ts';
import type { Scene, SceneKit } from '../../app/scene.ts';
import { DOCK, Hands } from '../../hands/hands.ts';
import { CarMachine } from '../../hands/machine.ts';
import { loadModel } from '../../hands/model.ts';
import type { Model } from '../../hands/model.ts';
import { loadGame, runFor, signals } from '../../sim/index.ts';
import type { Game, GameEvent, Signals } from '../../sim/index.ts';
import { aimAt } from '../camera/docks.ts';
import type { Dock } from '../camera/docks.ts';
import { Player } from '../camera/player.ts';
import type { How } from '../fx/paper.ts';
import { SABRI, buildSet } from '../corner/set.ts';
import type { CornerSet } from '../corner/set.ts';
import { Lint } from '../looks/motion/lint.ts';
import { GLOWS } from '../render/craft.ts';
import { DAYLIGHT, mixDaylight } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import type { Slots } from '../render/palette.ts';
import type { Opening } from '../render/place.ts';
import { Cab } from './onebolt/cab.ts';
import { Cabin } from './onebolt/cabin.ts';
import type { Switch } from './onebolt/cab.ts';
import { Switching } from './onebolt/switching.ts';
import { CAR, callerOf, contentFor, frontOf, insideOf, minutesTo, newGame, sameOne } from './onebolt/car.ts';
import type { Caller, Hour } from './onebolt/car.ts';
import { Clearing } from './onebolt/clearing.ts';
import { Leaving } from './onebolt/leaving.ts';
import type { Farewell } from './onebolt/leaving.ts';
import { inTheTin, readBook, thanked, worth } from './onebolt/ledger.ts';
import type { Entry } from './onebolt/ledger.ts';
import { Lifting, Lowering } from './onebolt/bonnet.ts';
import { LID_NODES, Lid } from './onebolt/lid.ts';
import { Listener } from './onebolt/listener.ts';
import type { Verdict } from './onebolt/listener.ts';
import { MAN, NOSE, START, WINDOW, WORLDS, meant, onEdge, onLid } from './onebolt/places.ts';
import type { Meant, Sheet } from './onebolt/places.ts';
import { PLATE_NODES, Plates } from './onebolt/plates.ts';
import { BenchRadio } from './onebolt/radio.ts';
import { Running } from './onebolt/running.ts';
import { Sabri } from './onebolt/sabri.ts';
import type { Answer } from './onebolt/sabri.ts';
import { facing } from './onebolt/facing.ts';
import { Wary, beWary } from './onebolt/wary.ts';
import { Water } from './onebolt/water.ts';

type P3 = readonly [number, number, number];

const LAMP_AT = [0.552, 0.65, -1.842] as const;
const TAIL_AT = [0.67, 0.67, 1.9] as const;
/** What the packs of the hands are called. */
const PACKS = ['keklik_bay', 'keklik_body', 'hands', 'hand_first', 'keklik_first', 'plates'] as const;
/** Front edge of the bonnet when it is down, and where the stay hooks into it. */
const LATCH = [0, 0.93, -1.86] as const;
const STAY = [0.6, 0.95, -1.4] as const;
/** Seconds somebody may stand about before he shows them what to do, and before he does it once more. */
const HINTS = [4.6, 20] as const;
/**
 * How a car stands that somebody has worked on and has heard run since. `well`: there is nothing left
 * to be heard. `nearly`: only while it starts, or a nut isn't tight. `badly`: it still complains.
 */
export type Stand = 'well' | 'nearly' | 'badly';
/** What he says to that with a hand, and seconds in sight of him before he does: at first, and then again. */
const SAYS: Readonly<Record<Stand, { readonly hand: Answer; readonly after: readonly number[] }>> = {
  well: { hand: 'shut', after: [1.2, 24, 40] }, nearly: { hand: 'nearly', after: [1.2, 30] }, badly: { hand: 'not', after: [1.6, 40] },
};
/** So tight a nut has to be for him to call it done. */
const DONE = 0.6;
/** Whoever pulls the bonnet down by so many pixels has pulled it down. */
const PULLS = 45;
const DOWN = new Vector2(0, 1);
/**
 * The light of an hour. While one works the sun climbs and goes round, so no two cars stand in the same
 * one. By half past eleven, when nobody comes any more, it is a third of the way to noon.
 */
const lightAt = (minute: number): Daylight =>
  mixDaylight(DAYLIGHT.morning, DAYLIGHT.noon, 0.32 * Math.min(1, Math.max(0, (minute - 490) / 200)));
/** Haze of a metre of air above the yard, twice what this morning has elsewhere. */
const MIST = { value: 0.01 };

/** What the view keeps of itself in a save. */
interface Place {
  nth: number;
  /** How often this one has been back already, and all that has left so far. */
  again: number;
  book: readonly Entry[];
  /** The bonnet is down, and how the engine sounded since anything was moved. */
  shut: boolean;
  heard: Verdict | null;
  /** The station that is on. */
  radio: number | null;
  dock: string | null;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

const HEARD: ReadonlySet<Verdict> = new Set(['quiet', 'chirps', 'squeals', 'whines', 'eased']);

/** `bolt.turned alt_arm 0.94` */
function inShort(event: GameEvent): string {
  const { type, bolt, slot, on, turn, to } = event as GameEvent & { bolt?: string; slot?: string; on?: string; turn?: number; to?: number };
  return [type, bolt ?? slot ?? on, (turn ?? to)?.toFixed(2)].filter((word) => word !== undefined).join(' ');
}

export class OneBolt implements Scene {
  readonly player: Player;
  readonly hands: Hands;
  readonly sabri: Sabri;
  readonly ear = new Listener();
  readonly machine: CarMachine;
  readonly lid: Lid;
  readonly radio: BenchRadio;
  /** The how manieth car this is, and how often it has been back because of what was to be heard of it. */
  nth = 0;
  again = 0;
  /** Everything that has left so far. */
  book: readonly Entry[] = [];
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
  readonly #clearing: Clearing;
  readonly #plates: Plates;
  /** Colours of whatever isn't painted anew for each car. */
  readonly #slots: Slots;
  /** Somebody has a hand on the bonnet, and waits until nothing lies in its way. */
  #falls = false;
  /** Somebody is on their way to its front, to lift it. */
  #rises = false;
  /** How it stands, for how long and for how long in his sight, how often he has said so since, and seconds the bonnet has been at rest. */
  #ripe = { how: null as Stand | null, time: 0, seen: 0, signs: 0, still: 0 };
  /** How it sounded since something was moved last. */
  #heard: Verdict | null = null;
  /** The car on its way, while the shutter is down. */
  #leaving: Leaving | null = null;
  #walked = 0;
  #foot = 0;
  /** Where one stood a moment ago, and whether Sabri has already said something about a loose bolt. */
  #stood: string | null = null;
  #coughed = false;
  /** Has pulled at the alternator while one of its two bolts still held it. */
  #stuck = false;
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
    const [set, [bay, body, own, things, first, plates]] = await Promise.all([
      buildSet(stage, { arrived: (share) => { shares.set = share; tell(); } }),
      Promise.all(PACKS.map((name) => loadModel(`${base}assets/packs/${name}.wasm`).then((model) => {
        shares.packs = ++here / PACKS.length;
        tell();
        return model;
      }))),
      stage.load().then(() => { shares.look = 1; tell(); }),
    ]);
    return new OneBolt(kit, set, { bay: bay!, body: body!, hands: own!, things: things! }, first!, plates!);
  }

  private constructor(kit: SceneKit, set: CornerSet, packs: ConstructorParameters<typeof Hands>[0]['packs'], first: Model, plates: Model) {
    const { stage, input, controls, sound, foley } = kit;
    this.#kit = kit;
    this.#set = set;
    // The yard has the mist for itself, and none of it hangs in the room: the fronts across are simple ones.
    for (const name of ['yard', 'street']) (set.still.get(name)!.material.uniforms as Record<string, { value: unknown }>).uAirDensity = MIST;
    this.#lint = new Lint(stage, stage.room.opening as Opening, 90);

    this.machine = new CarMachine(newGame(0), CAR);
    this.signals = signals(this.#run);
    const { yaw, pitch } = aimAt(START.at, START.to);
    this.player = new Player({
      input, settings: controls, camera: stage.camera,
      world: { ...WORLDS.open, start: { x: START.at[0], z: START.at[2], yaw, pitch } },
      aim: (ray) => this.#means(ray),
      onAct: (ray) => this.#act(ray),
    });
    // The driver got out and left the door open, with the window wound down. That is how one gets at the key.
    const leave = new Set(['glass_fl', 'cabin', ...PLATE_NODES]);
    this.hands = new Hands({
      stage, packs, player: this.player, foley, machine: this.machine,
      leave, shut: ['door:fr', 'door:rl', 'door:rr', 'door:boot'], apart: LID_NODES,
    });
    const { bay } = this.hands;
    this.lid = new Lid(stage, packs.body, bay.paint, {
      latch: () => foley.bonnet.latch(LATCH), lift: (speed) => foley.bonnet.lift(speed, LATCH),
      stay: () => foley.bonnet.stay(STAY), drop: (height) => foley.bonnet.drop(height, LATCH),
    }, leave);
    this.#plates = new Plates(stage, plates, packs.body, packs.bay, this.caller);
    this.#slots = { ...packs.bay.pack.slots, ...packs.body.pack.slots };
    this.#running = new Running(bay, this.hands.belting.belt, packs.bay);
    // What the car keeps away from the floor under it.
    const under = new Object3D();
    stage.scene.add(under);
    stage.shades.add({ object: under, at: [0, 0.6, 0.05], half: [0.36, 0, 1.44], radius: 0.46, strength: 0.96 });
    this.#cab = new Cab(stage);
    this.#cabin = new Cabin(stage, first);
    this.#water = new Water(stage, this.hands, this.player, foley, {
      wet: () => {
        this.game.dispatch({ type: 'car.splash', car: CAR, by: 'you', region: 'belt', amount: 0.4 });
        this.done();
      },
    });
    this.#clearing = new Clearing({ dish: bay.dish, bottle: this.#water.object, cloth: bay.cloth });
    this.#dress();
    this.#lamps = { head: this.#bulbs(LAMP_AT, -1, 'glow_warm', 0.082), tail: this.#bulbs(TAIL_AT, 1, 'glow_red', 0.03) };
    this.sabri = new Sabri(set.sabri, set.tea, sound);
    this.radio = new BenchRadio(stage, set.at('radio'), sound, foley);
    this.#handles();
    beWary(this.hands, this.player, () => this.signals.rpm > 60, () => this.sabri.tut(true));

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
  get under(): 'lean' | 'hand' | 'drop' | 'lift' | Switch | null {
    const { player, hands } = this;
    const ray = player.pointer.ray();
    const dock = player.rig.dock?.id;
    if (dock === WINDOW.id) return this.#cab.under(ray);
    if (dock !== DOCK.id) {
      const aim = this.#means(ray);
      if (aim?.what === 'bonnet') return this.lid.shut ? 'lift' : 'drop';
      return aim === null ? null : aim.lean === false ? 'hand' : 'lean';
    }
    return this.#water.under(ray) || hands.ways.under(ray) !== null || hands.belting.meant({ ray }) !== null || hands.wipes(ray) ? 'hand' : null;
  }

  /** What a click there would be for. While the bonnet is moving nothing is for anything. */
  #means(ray: Ray): Meant | null {
    return this.lid.moves || this.#falls || this.#rises ? null : meant(ray, this.#sheet);
  }

  get #sheet(): Sheet {
    if (this.lid.shut) return 'shut';
    return this.#been && this.#together ? 'done' : 'lean';
  }

  /**
   * The open bonnet can also be pulled down: by its front edge at any time, and anywhere once somebody has
   * been under it. A click on it goes on meaning what it means, and whoever drags sideways looks round.
   */
  #handles(): void {
    const { gestures } = this.player;
    const grabs = (ray: Ray): boolean => !this.lid.shut && (this.#been || onEdge(ray)) && this.#means(ray) !== null && meant(ray, 'done')?.what === 'bonnet';
    gestures.on('click', {
      grab: ({ mode, ray }) => (mode === 'look' && grabs(ray) ? { within: 0.7 } : null),
      end: ({ press }) => {
        const aim = this.#means(press.ray);
        if (aim !== null && aim.lean !== false && this.player.lean(aim)) return;
        this.#act(press.ray);
      },
    });
    let pulled = false;
    gestures.on('pull', {
      grab: ({ mode, ray }) => (mode === 'look' && grabs(ray) ? { at: onLid(ray)!, towards: DOWN } : null),
      begin: () => { pulled = false; },
      move: ({ offset }) => {
        if (pulled || offset.y < PULLS) return;
        pulled = true;
        if (this.#together) this.swing(true);
        else this.sabri.tut();
      },
    });
  }

  #act(ray: Ray): void {
    const { player } = this;
    const { dock } = player.rig;
    if (dock?.id === WINDOW.id) {
      const what = this.#cab.under(ray);
      if (what !== null) this.#reach(what);
      return;
    }
    if (dock?.id === DOCK.id) return this.#touch(ray);
    const aim = this.#means(ray);
    if (aim === null) return;
    if (aim.what === 'man') {
      this.#lost.time = 0;
      this.sabri.asked(this.#next);
    } else if (aim.what === 'radio') {
      this.radio.press();
      this.note(`radio ${this.radio.onAir?.name ?? 'off'}`);
      this.done();
    } else if (aim.what === 'bonnet') this.swing(!this.lid.shut);
    // From one place to another without a step back in between.
    else if (typeof aim.lean === 'string') player.goTo(aim.lean);
  }

  get fresh(): boolean {
    return this.nth === 0;
  }

  /** The ring sits on a bolt, the button is down, and nothing is pulled; or something is. */
  get pull(): 'waits' | 'pulls' | null {
    const { task, load } = this.hands.work;
    if (task?.phase === 'swing') return 'pulls';
    return task?.phase === 'on' && this.player.gestures.busy && Math.abs(load) < 0.25 ? 'waits' : null;
  }

  // ---- What there is left to do ---------------------------------------------------------------------

  /** Somebody has had a look at the engine of this car, since it came in or was opened again. */
  #been = false;
  #bright = 1;

  /** Somebody has turned or moved something in there, today or before the game was saved. */
  get #worked(): boolean {
    return this.#car.log.some(({ by, act }) => by === 'you' && /^(bolt|part)\./.test(act));
  }

  /** Everything is where it belongs, and nothing in the way of the bonnet but a dish and a cloth. */
  get #together(): boolean {
    return this.machine.part('alternator').fitted && this.machine.part('belt').fitted;
  }

  get #nuts() {
    return (['alt_arm', 'alt_pivot'] as const).map((id) => this.machine.bolt(id));
  }

  /** Both nuts hold the alternator where it is. */
  get #tight(): boolean {
    return this.#nuts.every(({ turn, stripped }) => turn > DONE && !stripped);
  }

  /** One of the two is undone and the other one isn't. */
  get #half(): boolean {
    const [one, other] = this.#nuts.map(({ turn }) => turn) as [number, number];
    return Math.max(one, other) > DONE && Math.min(one, other) < 0.5;
  }

  /** How it stands, or null as long as nobody has done anything or nobody knows what came of it. */
  get #stand(): Stand | null {
    if (!this.#worked || !this.#together || this.#heard === null) return null;
    if (this.#heard === 'squeals' || this.#heard === 'whines') return 'badly';
    return this.#heard !== 'chirps' && this.#tight ? 'well' : 'nearly';
  }

  /** What somebody who asks him with a finger gets to see. */
  get #next(): Answer | null {
    if (this.lid.shut || !this.#together) return null;
    if (this.#half && !this.turns) return 'two';
    const how = this.#stand;
    if (how !== null) return SAYS[how].hand;
    if (this.turns) return null;
    return this.#heard === null ? 'start' : 'not';
  }

  /** The bonnet is down and everybody has had a look at it. */
  get shut(): boolean {
    return this.lid.shut && !this.#rises && this.#ripe.still > 1.4;
  }

  /** How it stands while the bonnet is still open, and for how many seconds somebody has had their head out of there since. */
  get waits(): { readonly how: Stand; readonly long: number } | null {
    const { how, time } = this.#ripe;
    return how === null ? null : { how, long: time };
  }

  /** Shuts the bonnet, or lifts it. */
  swing(down: boolean): void {
    if (this.lid.moves || this.#falls || this.#rises || this.lid.shut === down || (down && !this.#together)) return;
    this.note(down ? 'bonnet shut' : 'bonnet lifted');
    if (down) {
      this.player.change(WORLDS.shut);
      this.hands.belting.letGo();
      this.#falls = true;
    } else this.#rises = true;
    this.player.goTo(NOSE.id);
  }

  /** Close enough to where one leans for an arm to be one's own. */
  #isAt(dock: Dock): boolean {
    const { rig } = this.player;
    return rig.dock?.id === dock.id && (rig.way === null || rig.eye.distanceTo(new Vector3(...dock.at)) < 0.35);
  }

  #swings(dt: number): void {
    const { elsewhere, work } = this.hands;
    const away = this.player.rig.dock?.id !== NOSE.id;
    // Nobody lifts it from where they are not. Whoever walks away again leaves it as it is.
    if (this.#rises && (away || this.#isAt(NOSE))) {
      this.#rises = false;
      if (!away) {
        this.player.change(WORLDS.open);
        this.lid.go(false);
        elsewhere.start(new Lifting(this.lid));
      }
    }
    // As soon as whoever does it stands there, and the hands that were over the engine are out of the picture.
    const ready = !work.out && this.#isAt(NOSE);
    if (this.#falls && this.#clearing.left === Infinity && (ready || away)) {
      this.#clearing.go(true);
      if (ready) for (const side of ['left', 'right'] as const) elsewhere.start(this.#clearing.taking(side));
    }
    // Its stay swings out before it comes down.
    if (this.#falls && this.#clearing.left < 0.3) {
      this.#falls = false;
      this.lid.go(true);
      if (!away) elsewhere.start(new Lowering(this.lid, elsewhere.arms.right.act));
    }
    this.#ripe.still += dt;
    if (!this.lid.step(dt)) return;
    this.#ripe.still = 0;
    this.#kit.stage.touch();
    if (this.lid.shut) this.sabri.judges(this.#stand === 'well');
    else {
      this.#clearing.go(false);
      if (this.player.rig.dock?.id === NOSE.id) this.player.goTo(DOCK.id);
    }
    this.done();
  }

  /** As it was before anybody looked. */
  #lies(shut: boolean): void {
    this.#falls = this.#rises = false;
    this.lid.go(shut, true);
    this.#clearing.go(shut, true);
    this.#ripe = { how: null, time: 0, seen: 0, signs: 0, still: 9 };
    this.player.change(shut ? WORLDS.shut : WORLDS.open);
    this.#kit.stage.touch();
  }

  /** Nothing in the bay takes a press in silence. */
  #touch(ray: Ray): void {
    const { hands } = this;
    const at = this.turns ? hands.whirl(ray) : null;
    if (at === null) return hands.touch(hands.under(ray));
    hands.work.start(new Wary(hands, () => at.clone()));
    this.sabri.tut(true);
  }

  /** A hand that reaches in and does it. */
  #reach(what: Switch): void {
    if (!this.#isAt(WINDOW)) return this.use(what);
    const { elsewhere } = this.hands;
    const { act } = elsewhere.arms.left;
    if (act instanceof Switching && act.again(what)) return;
    elsewhere.start(new Switching(this.#cab, what, () => this.use(what), () => what === 'key' && this.#car.live.controls.key === 'start'));
  }

  use(what: Switch): void {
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

  /** `after`: when the last one left. */
  begin(nth: number, after?: Hour): void {
    [this.nth, this.again] = [nth, 0];
    if (after === undefined) this.book = [];
    this.note(`car ${nth}`);
    this.#comesIn(newGame(nth, after));
  }

  /** The one that has just left, because of what was to be heard of it. `runs`: with the engine running, so that everybody hears it. */
  comesBack(runs: boolean): void {
    const { back } = this.outcome!;
    this.again++;
    this.note(`car ${this.nth} is back`);
    this.#comesIn(this.#leaving!.comeBack(minutesTo(back!, this.hour), runs));
  }

  #comesIn(game: Game): void {
    this.#leaving = null;
    this.outcome = null;
    this.radio.hush(false);
    this.#voice.stand([0, 0, 0]);
    this.player.leave();
    this.#become(game);
    this.#heard = null;
    this.#been = false;
    this.#lies(false);
    this.#dress();
    this.sabri.forget();
  }

  #become(game: Game): void {
    this.machine.game = game;
    this.machine.said.length = 0;
    this.signals = signals(this.#run);
    this.#stands = NaN;
    this.hands.recall();
  }

  /** Whose car it is. */
  get caller(): Caller {
    return callerOf(this.nth);
  }

  get hour(): Hour {
    const { day, minute } = this.game.state.clock;
    return { day, minute };
  }

  /** The light it stands in. */
  #shine(): void {
    const light = lightAt(this.hour.minute);
    const { inside, outside } = light.exposure;
    this.#set.light({ ...light, exposure: { inside: inside * this.#bright, outside: outside * this.#bright } });
    this.#lint.light = light;
  }

  /** Plates, paint and cabin of the car that is in, what hangs from its key, and what somebody has put down on the front of it. */
  #dress(): void {
    const { paint } = this.caller;
    this.#plates.words = this.caller;
    this.#clearing.go(false, true);
    const { bottle, ...laid } = frontOf(this.nth, this.again);
    this.hands.bay.lay(laid);
    this.#water.stand(bottle);
    this.#clearing.lies();
    const slots = { ...this.#slots, paint_a: paint };
    this.hands.bay.paint.slots = slots;
    const { fob, ...inside } = insideOf(this.nth);
    this.#cab.hang(fob);
    this.#cabin.dress(slots, inside);
    this.#shine();
    this.#kit.stage.touch();
  }

  // ---- Off it goes -------------------------------------------------------------------------------------

  /**
   * Somebody gets in and drives it home. What is in the shop stays there until another car comes: this
   * is a second one, made of its state, so that whatever is saved meanwhile is still at its place.
   */
  leave(): void {
    this.hands.belting.letGo();
    this.radio.hush(true);
    this.#leaving = new Leaving(contentFor(this.nth), this.game.save(), {
      carDoor: this.#kit.foley.carDoor, toot: (at) => this.#street.toot([at[0], 0.6, at[2]]),
    });
  }

  /** Somebody pours a second glass and stirs it, so many seconds after he has begun. */
  tea(t: number): void {
    const { tea } = this.#kit.foley;
    const at = [SABRI.at[0] + 0.3, 0.55, SABRI.at[2] - 0.35] as const;
    if (t > 0.6 && t < 3.1) tea.pour(0.28 * Math.min(1, (t - 0.6) * 5, (3.1 - t) * 5), 0.15 + ((t - 0.6) / 2.5) * 0.75, at);
    if (t > 4 && t < 6.4) tea.stir(0.8, at);
  }

  /** What one has heard of the car that is on its way. */
  get parting(): Farewell | null {
    return this.#leaving?.told ?? null;
  }

  /** What comes of it, once one has heard it: money, or the same car again. */
  outcome: { readonly how: Farewell; readonly paid: number; readonly words: string; readonly back: Hour | null } | null = null;

  /** Every frame of that, behind the shutter. `each`: whoever draws it. With `hurry` it is told at once. */
  away(dt: number, each: (going: Leaving['going']) => void, hurry = false): Leaving | null {
    const car = this.#leaving;
    if (car === null) return null;
    if (hurry) car.hurry(() => each(car.going));
    car.step(dt);
    each(car.going);
    if (car.told !== null && this.outcome === null) {
      const [how, { nth, again, hour }] = [car.told, this];
      const spoilt = this.#nuts.some(({ stripped }) => stripped);
      this.outcome = { how, paid: worth(how, again, spoilt), words: thanked(how, nth, again, spoilt), back: car.returns ? sameOne(nth, again, hour) : null };
      this.book = [...this.book, { ...hour, plate: this.caller.plate, how, paid: this.outcome.paid }];
    }
    const eye = this.player.rig.eye.toArray();
    this.#voice.stand(car.at, car.turn);
    this.#voice.hear(car.signals, eye, { hood: 0 });
    this.signals = car.signals;
    this.sabri.step(dt, car.ear, car.signals);
    this.#air(dt);
    return car;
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

  glance(): { day: number; minute: number; money: number | null } {
    const { day, minute } = this.game.state.clock;
    return { day, minute: Math.floor(minute), money: inTheTin(this.book) };
  }

  place(): Place {
    const { rig } = this.player;
    const { x, z } = rig.walker.body;
    const shut = this.lid.shut || this.#falls || (this.lid.moves && this.lid.down);
    return { nth: this.nth, again: this.again, book: this.book, shut, heard: this.#heard, radio: this.radio.station, dock: rig.dock?.id ?? null, x, z, yaw: rig.look.yaw, pitch: rig.look.pitch };
  }

  /** Puts the player where a save says, or at the beginning. */
  stand(kept: unknown): void {
    const { yaw, pitch } = aimAt(START.at, START.to);
    const first: Place = { nth: this.nth, again: this.again, book: this.book, shut: false, heard: null, radio: null, dock: null, x: START.at[0], z: START.at[2], yaw, pitch };
    const given = (typeof kept === 'object' && kept !== null ? kept : {}) as Partial<Place>;
    const of = (name: 'nth' | 'again' | 'x' | 'z' | 'yaw' | 'pitch') => (Number.isFinite(given[name]) ? given[name] as number : kept !== undefined && name === 'again' ? 0 : first[name]);
    [this.nth, this.again] = [of('nth'), of('again')];
    if (kept !== undefined) this.book = readBook(given.book);
    this.#heard = HEARD.has(given.heard as Verdict) ? given.heard as Verdict : null;
    if (kept !== undefined) this.radio.tune(given.radio);
    this.#been = this.#worked;
    this.#dress();
    const { player, player: { rig } } = this;
    player.leave();
    this.#lies(given.shut === true);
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
    this.hands.belting.runs = this.turns;
    this.hands.frame(dt);
    this.#water.frame(dt);
  }

  /** Sabri looks up at whoever has pushed up the shutter. If the last car is back he has a hand on his ear already. */
  greet(): void {
    if (this.again > 0) this.sabri.not();
    else this.sabri.greet();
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
    this.radio.tick(dt);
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
    this.#clearing.step(dt);
    this.hands.step(dt);
    this.#water.step(dt, this.#car.grime['belt']?.wet ?? 0, Math.min(1, now.rpm / 900));
    if (this.machine.said.length > 0) {
      for (const event of this.machine.said) this.note(inShort(event));
      this.machine.said.length = 0;
      this.done();
    }
    this.game.drain();
    this.#watches();
    this.#swings(dt);
    this.sabri.step(dt, this.ear, now);
    this.#lint.pass(dt);
    this.#forgets();
    this.#dawdles(dt);
    this.#mentions(dt);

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
    this.#voice.hear(now, eye, { hood: Math.min(1, this.lid.sheet) });
  }

  /** What an old man sees of what goes on over there: that something was moved, and that a thread is about to go or has gone. */
  #watches(): void {
    const { machine, hands: { work: { notes } } } = this;
    const [belt, alternator] = [machine.part('belt'), machine.part('alternator')];
    const stands = [Number(belt.fitted), Number(alternator.fitted), alternator.adjust, machine.bolt('alt_arm').turn, machine.bolt('alt_pivot').turn].reduce((sum, one) => sum * 7 + one, 0);
    if (Math.abs(stands - this.#stands) > 1e-6) {
      this.ear.touch();
      this.#heard = null;
    }
    this.#stands = stands;
    if (this.ear.runs > 0 && this.ear.verdict !== 'wait') this.#heard = this.ear.verdict;
    for (; this.#seen < notes.length; this.#seen++) {
      const { what } = notes[this.#seen]!;
      if (what === 'last') this.sabri.tut(true);
      else if (what === 'strip') this.sabri.wince();
      else if (what === 'refused') this.#stuck = this.#half;
    }
  }

  /**
   * Whoever walks away from one tight and one loose bolt hears an old man clear his throat. And
   * whoever has pulled in vain at what the tight one holds is shown that there are two.
   */
  #forgets(): void {
    const stood = this.player.rig.dock?.id ?? null;
    if (stood === DOCK.id) this.#been = true;
    const left = this.#stood === DOCK.id && stood !== DOCK.id;
    this.#stood = stood;
    if (!left) return;
    const half = this.#half;
    if (half && this.#stuck) this.sabri.asked('two');
    else if (half && !this.#coughed) this.sabri.cough();
    this.#coughed = half;
    this.#stuck = false;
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

  /** Whoever has worked on it and has heard it run gets to see what he thinks. Nobody can see him with their head in the engine or in the car, so he waits. */
  #mentions(dt: number): void {
    const ripe = this.#ripe;
    const how = this.lid.shut || this.lid.moves || this.#falls ? null : this.#stand;
    if (how !== ripe.how) Object.assign(ripe, { how, time: 0, seen: 0, signs: 0 });
    const dock = this.player.rig.dock?.id;
    if (how === null || dock === DOCK.id) return;
    ripe.time += dt;
    if (dock === WINDOW.id) return;
    ripe.seen += dt;
    const { hand, after } = SAYS[how];
    const due = after.slice(0, ripe.signs + 1).reduce((sum, one) => sum + one, 0);
    if (ripe.signs >= after.length || ripe.seen < due || this.sabri.mood !== 'calm') return;
    ripe.signs++;
    this.sabri.asked(hand);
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
    if (much === this.#bright) return;
    this.#bright = much;
    this.#shine();
  }

  /** There is no paper in it. */
  sounds: How = { when: 'near', larger: false };

  /** The eye doesn't lean in by itself. */
  set calm(on: boolean) {
    this.hands.belting.calm = on;
  }

  /** The browser has let something be heard. */
  wake(): void {
    this.radio.wake();
  }

  /** For good: another one is about to be built. */
  stop(): void {
    for (const one of [this.#voice, this.#room, this.#street, this.sabri, this.radio]) one.stop();
    this.#kit.foley.stop();
  }

  /** Where something is that a script may point at. */
  point(name: string): Vector3 | null {
    if (name === 'key' || name === 'lights') return this.#cab.point(name);
    if (name === 'front') return new Vector3(0, 0.75, -1.9);
    // Where one takes hold of it: a hand's width in from its front edge when it is down, and in the middle when it hangs in the air.
    if (name === 'bonnet') return this.lid.edge.localToWorld(new Vector3(0, 0, this.lid.shut ? 0.09 : 0.45));
    if (name === 'edge') return this.lid.edge.localToWorld(new Vector3(0, 0, 0.05));
    if (name === 'window') return new Vector3(-0.8, 1.1, 0.1);
    if (name === 'water') return this.#water.object.position.clone();
    if (name === 'sabri') return new Vector3(...SABRI.at).setY(0.95);
    if (name === 'radio') return this.radio.at;
    return this.hands.point(name);
  }
}
