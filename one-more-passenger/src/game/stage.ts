import { Container, type Mesh, type TextureSource } from 'pixi.js';
import type { Game } from '../core/index.ts';
import type { GameApp } from '../engine/app.ts';
import { approach } from '../engine/spring.ts';
import { BusRig } from '../render/busrig.ts';
import { FxLayer, PrintFilter, Shake, TimeWarp, WORDS } from '../render/fx/index.ts';
import { printShop } from '../render/ink.ts';
import { PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import type { InteriorState } from '../render/interior/index.ts';
import { dusk, LANE, noon, SceneView, seaside, TRIP_SECONDS, type SceneState } from '../render/scene.ts';
import { CRAM, SHOUT, STREAK } from '../core/data/text.ts';
import { DOUGH_SHOUT } from '../core/data/text2.ts';
import { INSIDE_SHOUT } from '../core/data/text3.ts';
import { CITY_SHOUT } from '../core/data/text4.ts';
import { Camera, type Frame, JOINT, SCALE } from './camera.ts';
import type { Crowd } from './crowd.ts';
import { Dough } from './dough.ts';
import { Faces } from './faces.ts';
import { FLOOR } from './shape.ts';

export interface Spot {
  x: number;
  y: number;
}

/** What a bus can stand in: the street, or one of the rooms inside another bus. */
export interface Ground {
  readonly camera: { x: number; y: number; zoom: number };
  readonly actors: Container;
  readonly trip: { busX: number; pitch: number; speed: number };
  readonly distance: number;
  readonly crossing?: number | null;
  stopX(place: number): number;
  pop(): void;
  pay(): void;
  burst(x: number): void;
  update(dt: number, s: SceneState & InteriorState): void;
}

export interface StageOpts {
  /** It begins in Act II. */
  soft?: boolean;
  seed?: number;
  /** 0 = in the street, 1 = in the bus there … And then the stage of the street: shake, print and slow motion are one for all. */
  level?: number;
  home?: Stage;
}

const O = { x: 0, y: 0 };

/** Every word that may be stamped on the picture, with its style. */
const words = (): typeof WORDS => {
  const out: Record<string, (typeof WORDS)[string]> = { ...WORDS };
  const like = [WORDS['TIGHT!']!, WORDS['SARDINES!']!, WORDS['ONE PERSON!']!];
  ([1, 2, 3] as const).forEach((g) => CRAM[g].forEach((w) => (out[w] ??= like[g - 1]!)));
  out[SHOUT.saved] ??= like[1]!;
  out[SHOUT.hundred] ??= like[2]!;
  out[DOUGH_SHOUT.gives] ??= like[2]!;
  out[DOUGH_SHOUT.twoThousand] ??= like[2]!;
  out[INSIDE_SHOUT.fiftyThousand] ??= like[2]!;
  out[INSIDE_SHOUT.window] ??= like[2]!;
  out[INSIDE_SHOUT.inTime] ??= like[1]!;
  out[INSIDE_SHOUT.folded] ??= like[0]!;
  out[CITY_SHOUT.city] ??= like[2]!;
  out[CITY_SHOUT.swallowed] ??= like[2]!;
  out[CITY_SHOUT.emptied] ??= like[1]!;
  out[CITY_SHOUT.jam] ??= like[0]!;
  CITY_SHOUT.laps.forEach((w, i) => (out[w] ??= { color: [SUNFLOWER, PINK, TURQUOISE, SUNFLOWER][i]!, size: 104 + 4 * i, plate: 'none' }));
  STREAK.forEach((w, i) => (out[w] ??= { color: [TURQUOISE, SUNFLOWER, PINK, TOMATO, PAPER][i % 5]!, size: 96 + 6 * i, plate: 'none' }));
  return out;
};

/**
 * The floors throw the same confetti as the street, from the same sheet of pictures. To paint it a second time would take a
 * second on a slow machine, in the middle of the game: so what the new layer orders is never painted.
 */
function another(fx: FxLayer, seed: number): FxLayer {
  const { made } = printShop.apart(() => new FxLayer({ seed, words: words() }));
  const inks = (l: FxLayer): Mesh[] => [...l.scene.children, ...l.over.children].filter((c) => (c as Mesh).shader?.resources?.['uAtlas']) as Mesh[];
  const sheet = inks(fx)[0]!.shader!.resources['uAtlas'] as TextureSource;
  for (const ink of inks(made)) {
    const { resources } = ink.shader!;
    const blank = (resources['uAtlas'] as TextureSource).resource as HTMLCanvasElement;
    resources['uAtlas'] = sheet;
    blank.width = blank.height = 1;
  }
  return made;
}

/**
 * The place: street, bus, people, effects, and the way from one room to another. Three of them: the squeeze engine's room (street y = 0,
 * joint x = 0), the lane of the street, and the screen (design units, where pointer, hand and signs are).
 *
 * In Act II people, hands and effects are larger than the bus is, by `k`: a belly for thousands fills the picture, and still everybody at
 * its door has a face. Then the room and the lane are both measured with people, and only `real` and the camera know the street itself.
 */
export class Stage<G extends Ground = SceneView> {
  readonly level: number;
  readonly rig: BusRig;
  readonly fx: FxLayer;
  readonly camera = new Camera();
  readonly shake: Shake;
  readonly warp: TimeWarp;
  readonly print: PrintFilter;
  /** Things in the hand's plane: they shake with the scene, but the camera does not touch them. */
  readonly front = new Container({ label: 'front' });
  private readonly faces: Faces;
  /** The belly of Act II and everybody in it. */
  readonly dough: Dough;
  /** Whatever stands on the lane and is as large as people are: bus, queue, effects, actors. Units of the lane. */
  readonly room = new Container({ label: 'room' });
  /** In the room of the squeeze engine, with the scale of the lane. */
  private readonly box = new Container({ label: 'bus' });
  /** The strain as it is shown: it follows within a frame or two, or the metal would jitter. */
  shown = 0;
  /** 0..1: how much it rains. */
  gloom = 0;
  /** What the road does to the bus: a push for everybody in it, forwards, and a pitch. See `ride.ts`. */
  readonly push = { lean: 0, tilt: 0 };
  /** The ride has something right before the eye: poles and bushes stay away. */
  crowded = false;
  /** The bus is not at its stop: so far down the road, in units of the room, and the picture stays at the stop. null = it goes by the rules. */
  absent: number | null = null;
  /** How good this moment is to let go, 0..1, as it is shown. */
  glow = 0;
  /** Where another breath than that of the bus decides somebody else says how good it is; null = nobody does. */
  light: number | null = null;
  /** Bunches of balloons that pull the body up. */
  lift = 0;
  /** How far the seams have split: see `finale.ts`. */
  rip = 0;
  /** What the crowd, the cat and the headlights look at, in the room of the engine; null = nothing in particular. */
  pointer: Spot = { x: -900, y: -420 };
  /** Whoever dives bends the camera a little before the world is drawn; and then the whole picture is somewhere else on the screen, and has another size. */
  bend: ((aim: { x: number; y: number; zoom: number }) => void) | null = null;
  readonly lens = { x: 0, y: 0, k: 1 };
  /** What the rooms want to know beside what the street does: the bus around them. */
  readonly around: Partial<InteriorState & SceneState> = {};
  /**
   * Act IV: the bus is a town by now, and what stands at its door should fill the picture all the same. So the bus has a framing of its own:
   * `z` pixels for each of its units, its joint at `x` of the screen; the street behind it keeps its own, and moves only a little. null = one for both.
   */
  own: { street: Frame; z: number; x: number } | null = null;
  /** By how much the bus is larger than the street says, and how far beside its place there it is: from `own`. */
  private times = 1;
  private aside = 0;
  /** The stretch of the skirt that no sign stands in front of: 0 = at the cab … 1 = at the door. */
  readonly motto = { from: 0, to: 1 };
  private speed = 0;
  private distance = 0;
  /** Kept from the last frame, for whoever asks where something is. */
  private readonly shadows: { x: number; y: number; rx: number; ry: number }[] = [];
  /** Shadows of whatever else stands in the street, in its units. */
  readonly casts: { x: number; y: number; rx: number; ry: number }[] = [];

  constructor(
    readonly app: GameApp,
    readonly crowd: Crowd,
    motto: string,
    /** The street, or the room. */
    readonly street: G,
    { soft = false, seed = 7, level = 0, home }: StageOpts = {},
  ) {
    this.level = level;
    this.shake = home?.shake ?? new Shake();
    this.warp = home?.warp ?? new TimeWarp();
    this.print = home?.print ?? new PrintFilter();
    this.rig = new BusRig({ world: crowd.world, corners: crowd.body.spec.corners, motto, max: 200 });
    crowd.rig = this.rig;
    this.faces = new Faces(crowd);
    this.fx = home ? another(home.fx, seed) : new FxLayer({ seed, words: words() });
    this.box.scale.set(SCALE);
    this.box.position.set(JOINT, LANE);
    this.box.addChild(this.rig.view, crowd.walkers.people.view);
    this.dough = new Dough(this.rig, crowd);
    this.dough.lane = ({ x, y }) => this.onBus(x / this.dough.k, y / this.dough.k);
    this.dough.see = (p) => {
      const l = this.dough.lane(p);
      return this.toScreen(l.x, l.y);
    };
    if (soft) this.dough.prepare();
    this.room.pivot.set(JOINT, LANE);
    this.room.position.set(JOINT, LANE);
    this.room.addChild(this.box, this.fx.scene);
    this.street.actors.addChild(this.room);
    this.fx.onShake = (t) => this.shake.add(t);
    this.fx.lift = (x, y) => this.toScreen(x, y);
    this.fx.visible = app.visible;
    if (!home) this.print.attach(app.stage, app.visible);
  }

  // ------------------------------------------------------------------------------------------------------------------ places

  /** How many times larger people are than they were. */
  get k(): number {
    return this.dough.k * this.times;
  }
  /** Units of the screen for each unit of the lane; `still` in the quiet framing. */
  get zoom(): number {
    return this.camera.now.zoom * this.k;
  }
  get still(): number {
    return this.camera.base.zoom * this.k;
  }
  /** From the lane as people measure it to that of the street. */
  real(x: number, y = LANE): Spot {
    return { x: JOINT + this.aside + (x - JOINT) * this.k, y: LANE + (y - LANE) * this.k };
  }
  private toSight(x: number, y: number, c: { x: number; y: number; zoom: number }): Spot {
    const { k, aside } = this;
    return { x: 960 + (JOINT + aside + (x - JOINT) * k - c.x) * c.zoom, y: 540 + (LANE + (y - LANE) * k - c.y) * c.zoom };
  }
  private fromSight(x: number, y: number, c: { x: number; y: number; zoom: number }): Spot {
    const { k, aside } = this;
    return { x: JOINT + ((x - 960) / c.zoom + c.x - JOINT - aside) / k, y: LANE + ((y - 540) / c.zoom + c.y - LANE) / k };
  }
  /** Lane of the street to the screen. */
  toScreen(x: number, y: number): Spot {
    const { lens } = this;
    const s = this.toSight(x, y, this.camera.now);
    return { x: s.x * lens.k + lens.x, y: s.y * lens.k + lens.y };
  }
  /** And to the picture of this world, wherever that is on the screen: for windows in it. */
  toPicture(x: number, y: number): Spot {
    return this.toSight(x, y, this.camera.now);
  }
  /** Room of the squeeze engine to the lane, with the rocking of the bus. */
  lane(x: number, y: number): Spot {
    const { soft } = this.rig;
    if (soft) soft.inside(x, y, O);
    const o = soft ? this.rig.toView(O.x, O.y) : this.rig.toView(x, y);
    return { x: (o.x + this.rig.x) * SCALE + JOINT, y: o.y * SCALE + LANE };
  }
  /** Room to screen, with the rocking of the bus. */
  see(x: number, y: number): Spot {
    const l = this.lane(x, y);
    return this.toScreen(l.x, l.y);
  }
  /** A place on the bus itself, as `BusView.spot` tells it, on the lane; it rocks, too. */
  onBus(x: number, y: number): Spot {
    const o = this.rig.toView(x, y);
    return { x: (o.x + this.rig.x) * SCALE + JOINT, y: o.y * SCALE + LANE };
  }
  /** The same for things that stand in the street. */
  seeStreet(x: number, y: number): Spot {
    return this.toScreen(x * SCALE + JOINT, y * SCALE + LANE);
  }
  /** Screen to room, for the pointer. */
  toRoom(x: number, y: number): Spot {
    const l = this.fromScreen(x, y);
    return { x: (l.x - JOINT) / SCALE, y: (l.y - LANE) / SCALE };
  }
  /** Room to lane, for things that stand in the street. */
  toLane({ x, y }: Spot): Spot {
    return { x: x * SCALE + JOINT, y: y * SCALE + LANE };
  }
  /** Screen to lane, for effects at something that is only known there. */
  laneOf(x: number, y: number): [number, number] {
    const l = this.fromScreen(x, y);
    return [l.x, l.y];
  }
  /** Units of the screen for each unit of the room. */
  get scale(): number {
    return SCALE * this.zoom;
  }
  /** Where the quiet framing shows a place of the room: for signs, which must not jump. */
  private quiet(x: number, y: number): Spot {
    return this.toSight(x * SCALE + JOINT, y * SCALE + LANE, this.camera.base);
  }
  /** A place of the screen in the quiet framing, for what is painted in the scene itself: in the lane. */
  base(x: number, y: number): Spot {
    return this.fromSight(x, y, this.camera.base);
  }
  /** Room of a place on the screen in the quiet framing. */
  baseRoom(x: number): number {
    return (this.base(x, 0).x - JOINT) / SCALE;
  }
  /** For the layout of the signs: where the door and the wheels are while the bus stands. */
  places(): { door: { x: number; y: number; width: number; height: number }; wheels: { rear: number; front: number } } {
    const { body } = this.crowd;
    const top = this.quiet(body.rear - 170, FLOOR - 290);
    const foot = this.quiet(body.rear + 30, Math.max(FLOOR, body.spec.openings[0]!.a.y) + 30);
    // In pieces the bus has no wheels to speak of; the signs stay where they were.
    if (this.crowd.game.bus.phase !== 'burst') {
      this.wheels.rear = this.quiet(this.rig.bus.spot('wheel.rear').x, 0).x;
      this.wheels.front = this.quiet(this.rig.bus.spot('wheel.front').x, 0).x;
    }
    return { door: { x: top.x, y: top.y, width: foot.x - top.x, height: foot.y - top.y }, wheels: this.wheels };
  }
  private readonly wheels = { rear: 740, front: 1462 };

  /** Another game: which act is it? Before the crowd is built. */
  open(this: Stage, game: Game): void {
    const { dough, street } = this;
    const soft = game.belly !== null;
    this.shift = 0;
    if (soft) dough.open();
    else dough.release();
    street.show(game.city ? dusk : soft ? seaside : noon);
  }
  /** And after that. */
  begin(game: Game): void {
    if (this.dough.on) this.dough.settle(game);
    this.frame();
    this.camera.cut();
    this.rig.reshape(this.crowd.body.spec.corners);
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  /** Once a frame, before everything that asks where something is. `dt` is already slowed down by the warp. */
  update(dt: number, game: Game, o: { rough: number; attention: Spot | null; plate: string }): void {
    const { bus } = game;
    const { street, rig, crowd, camera } = this;
    const { fill } = game.live();
    const { phase, air } = game.breath;
    const board = bus.phase === 'board';
    const scream = bus.scream;

    // The ride.
    const ride = bus.phase === 'ride' && this.absent === null ? Math.min(1, bus.since / TRIP_SECONDS) : 0;
    const door = crowd.opening('door')!;
    const at = scream !== null ? this.lane(door.cx, door.cy) : null;
    const wide = bus.phase === 'burst' ? -5.5 : ride > 0 ? -2.5 * Math.sin(Math.PI * ride) : 0;
    const { dough } = this;
    dough.grow(dt);
    this.frame();
    const { k } = this;
    camera.k = k;
    camera.least = dough.on ? 0.33 : 0.6;
    camera.long = dough.on ? 1330 : 1400;
    // Those among the luggage are taller than the luggage; the necks of the belly are part of its height.
    const [long, tall] = dough.on ? [dough.long, dough.tall] : [crowd.body.w, crowd.body.h + (game.state.parts['roof-rack'] ? 172 : 0)];
    camera.update(dt, long, tall, scream !== null ? 3.2 : wide, at);
    this.bend?.(camera.now);
    Object.assign(street.camera, camera.now);
    const eye = this.pointer;
    street.update(dt, {
      place: this.stop(bus.place), drive: ride, breath: Math.acos(-air) / (2 * Math.PI), strain: this.shown, gloom: this.gloom, clear: this.crowded,
      lookAt: this.real(eye.x * SCALE + JOINT, eye.y * SCALE + LANE), shadows: this.shade(), tail: dough.on ? dough.tail * SCALE : 0, ...this.around,
    });
    const { trip } = street;
    const run = street.distance - this.distance;
    this.distance = street.distance;
    const slide = Math.abs(run) < 2000 ? run / SCALE / k : 0;
    this.fx.scroll(-slide * SCALE);
    const push = dt > 0 ? (trip.speed - this.speed) / dt : 0;
    this.speed = trip.speed;
    crowd.world.lean = Math.max(-1700, Math.min(1300, -900 * push)) + this.push.lean;

    // The body on its springs.
    const strain = board ? Math.min(1, game.strain()) : 0;
    this.shown = approach(this.shown, board ? strain : bus.phase === 'pull' ? this.shown * 0.97 : bus.phase === 'burst' ? 0 : 0.18 * Math.min(1, fill), board ? 0.045 : 0.16, dt);
    const x = Math.min(1.1, fill);
    const wind = bus.phase === 'burst' ? 0 : 1;
    rig.sag.target = dough.on ? 6 * Math.min(1, x) : wind * (34 * Math.pow(x, 1.3) - 3.5 * air * Math.min(1, x * 1.5) - 13 * this.lift);
    rig.tilt.target = (dough.on ? 0 : -0.02 * Math.min(1, x)) + trip.pitch * 1.5 + this.push.tilt + 0.008 * this.lift * Math.sin(street.distance * 0.004 + 6.283 * phase);
    rig.sway.target = o.rough;
    if (scream !== null) {
      rig.sway.value += Math.sin(scream * 190) * 2.4;
      rig.sag.value += Math.sin(scream * 230) * 1.6;
    }
    crowd.world.container!.inflate = 1.5 * (bus.phase === 'burst' ? 0 : Math.pow(x, 2.2) * (1 + 0.16 * air) + 0.3 * (board ? this.shown * this.shown : 0));
    this.glow = !board ? 0 : this.light !== null ? this.light : beat(phase, game.state.options.window) * (0.45 + 0.55 * Math.min(1, fill * 2));

    // Everybody.
    this.faces.update(dt, game, this);
    const riding = trip.speed > 0.05;
    rig.x = trip.busX / SCALE / k + (this.absent ?? 0);
    // On the way into another act the road leads itself, and the next stop is already told as reached when the bus gets there.
    rig.streetBox.x = street.crossing != null ? street.stopX(this.stop(bus.place)) / SCALE / k : bus.phase === 'ride' && this.absent === null ? street.stopX(this.stop(bus.place + 1)) / SCALE / k : 0;
    const order = riding ? 0 : rig.view.children.length - 1;
    if (rig.view.getChildIndex(rig.streetBox) !== order) rig.view.setChildIndex(rig.streetBox, order);
    const { parts } = game.state;
    const guest = crowd.guest;
    if (dough.on) dough.update(dt, game, { strain: this.shown, glow: this.glow, plate: o.plate, distance: street.distance / SCALE / this.times, push, pointer: eye });
    rig.seenFrom = this.toRoom(this.app.visible.x - 20, 0).x;
    rig.update({
      strain: this.shown,
      state: bus.phase === 'burst' && !game.city ? 'burst' : board ? 'idle' : bus.phase === 'ride' || bus.phase === 'pull' ? 'driving' : 'idle',
      since: bus.phase === 'burst' && !game.city ? bus.since : undefined,
      plate: o.plate,
      patches: bus.patches,
      distance: street.distance / SCALE / k,
      motto: this.motto,
      rack: { at: parts['hatch'] ? 0.72 : 0.5, size: parts['roof-rack'] ? 1 : 0.6 },
      benches: !parts['benches'],
      heat: heatOf(bus.sore),
      glow: this.glow,
      rip: this.rip,
      lookAt: guest && board && this.shown > 0.2 ? { x: guest.bean.x, y: guest.bean.y } : o.attention,
    }, crowd.riders(), dt);
    dough.follow();
    const seen = this.app.visible;
    const [l, r] = [this.toRoom(seen.x, 0).x, this.toRoom(seen.x + seen.width, 0).x];
    crowd.walkers.update(dt, slide, l, r);
  }

  /** Where the room stands in the street, and how large. */
  private frame(): void {
    const { own, camera, room } = this;
    camera.own = own?.street ?? null;
    this.times = own ? own.z / (SCALE * own.street.zoom) : 1;
    this.aside = camera.aside = own ? (own.x - 960) / own.street.zoom + own.street.x - JOINT : 0;
    room.scale.set(this.k);
    room.x = JOINT + this.aside;
  }

  /** Between two acts the road has a stop more than the rules: see `leap`. */
  shift = 0;
  stop(place: number): number {
    return place + this.shift;
  }

  /** After everybody has said what flies where. `real` = the time of the clock, without hit-stop. */
  finish(dt: number, real: number): void {
    const { app, fx, shake, print } = this;
    const v = app.visible;
    const a = this.fromScreen(v.x, v.y);
    const b = this.fromScreen(v.x + v.width, v.y + v.height);
    fx.sceneVisible = { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
    fx.visible = v;
    fx.update(dt);
    // One picture, one shake.
    if (this.level > 0) return;
    shake.update(real);
    shake.apply(app.scene);
    shake.apply(this.front);
    print.update(v, app.scale);
  }
  /** Somebody else has the picture: only the print goes on, and the shake runs out. */
  rest(real: number): void {
    const { app, shake, print } = this;
    shake.update(real);
    shake.apply(app.scene);
    print.update(app.visible, app.scale);
  }
  private fromScreen(x: number, y: number): Spot {
    const { lens } = this;
    return this.fromSight((x - lens.x) / lens.k, (y - lens.y) / lens.k, this.camera.now);
  }

  private shade(): typeof this.shadows {
    const { shadows, crowd, rig, k, dough } = this;
    const w = dough.on ? dough.long : crowd.body.w;
    shadows.length = 0;
    const [wide, at] = [SCALE * this.times, JOINT + this.aside];
    shadows.push({ x: at + rig.x * k * SCALE + ((471 - w) / 2 - 20) * wide, y: LANE + 6, rx: ((w + 471) / 2) * wide * 0.94, ry: 24 * Math.sqrt(k) });
    shadows.push(...this.casts);
    const off = rig.streetBox.x;
    for (const p of crowd.people.values()) {
      if (shadows.length >= 8) break;
      if (p.role !== 'queue' || p === crowd.guest) continue;
      shadows.push({ x: at + (p.bean.x + off) * SCALE * k, y: LANE + 7, rx: p.bean.a * 1.25 * k, ry: 12 * k });
    }
    return shadows;
  }
}

function heatOf(sore: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k in sore) out[k] = Math.min(1, sore[k]! * 0.9);
  return out;
}

/** The two beats of the exhale, as light on the lips: on at once, fading while a hand can still make it. */
export function beat(phase: number, wide = 1): number {
  const flash = (at: number, long: number): number => {
    const d = phase - at;
    if (d < -0.02) return 0;
    if (d < 0) return 1 + d / 0.02;
    return Math.max(0, 1 - d / (long * wide));
  };
  return Math.max(flash(6 / 9, 0.17), flash(8 / 9, 0.1));
}
