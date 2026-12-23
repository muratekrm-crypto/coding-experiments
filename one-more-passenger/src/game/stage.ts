import { Container } from 'pixi.js';
import type { Game } from '../core/index.ts';
import type { GameApp } from '../engine/app.ts';
import { approach } from '../engine/spring.ts';
import { BusRig } from '../render/busrig.ts';
import { FxLayer, PrintFilter, Shake, TimeWarp, WORDS } from '../render/fx/index.ts';
import { PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { LANE, SceneView, TRIP_SECONDS } from '../render/scene.ts';
import { CRAM, SHOUT, STREAK } from '../core/data/text.ts';
import { Camera, JOINT, SCALE } from './camera.ts';
import type { Crowd } from './crowd.ts';
import { Faces } from './faces.ts';
import { FLOOR } from './shape.ts';

export interface Spot {
  x: number;
  y: number;
}

/** Every word that may be stamped on the picture, with its style. */
const words = (): typeof WORDS => {
  const out: Record<string, (typeof WORDS)[string]> = { ...WORDS };
  const like = [WORDS['TIGHT!']!, WORDS['SARDINES!']!, WORDS['ONE PERSON!']!];
  ([1, 2, 3] as const).forEach((g) => CRAM[g].forEach((w) => (out[w] ??= like[g - 1]!)));
  out[SHOUT.saved] ??= like[1]!;
  out[SHOUT.hundred] ??= like[2]!;
  STREAK.forEach((w, i) => (out[w] ??= { color: [TURQUOISE, SUNFLOWER, PINK, TOMATO, PAPER][i % 5]!, size: 96 + 6 * i, plate: 'none' }));
  return out;
};

/**
 * The place: street, bus, people, effects, and the way from one room to another. Three of them: the squeeze engine's room (street y = 0,
 * joint x = 0), the lane of the street, and the screen (design units, where pointer, hand and signs are).
 */
export class Stage {
  readonly street: SceneView;
  readonly rig: BusRig;
  readonly fx: FxLayer;
  readonly camera = new Camera();
  readonly shake = new Shake();
  readonly warp = new TimeWarp();
  readonly print = new PrintFilter();
  /** Things in the hand's plane: they shake with the scene, but the camera does not touch them. */
  readonly front = new Container({ label: 'front' });
  private readonly faces: Faces;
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
  /** How good this moment is to let go, 0..1, as it is shown. */
  glow = 0;
  /** Bunches of balloons that pull the body up. */
  lift = 0;
  /** How far the seams have split: see `finale.ts`. */
  rip = 0;
  /** What the crowd, the cat and the headlights look at, in the room of the engine; null = nothing in particular. */
  pointer: Spot = { x: -900, y: -420 };
  /** The stretch of the skirt that no sign stands in front of: 0 = at the cab … 1 = at the door. */
  readonly motto = { from: 0, to: 1 };
  private speed = 0;
  private distance = 0;
  /** Kept from the last frame, for whoever asks where something is. */
  private readonly shadows: { x: number; y: number; rx: number; ry: number }[] = [];

  constructor(
    readonly app: GameApp,
    readonly crowd: Crowd,
    motto: string,
    seed = 7,
  ) {
    this.street = new SceneView(app, { seed });
    this.rig = new BusRig({ world: crowd.world, corners: crowd.body.spec.corners, motto, max: 200 });
    crowd.rig = this.rig;
    this.faces = new Faces(crowd);
    this.fx = new FxLayer({ seed, words: words() });
    this.box.scale.set(SCALE);
    this.box.position.set(JOINT, LANE);
    this.box.addChild(this.rig.view, crowd.walkers.people.view);
    this.street.actors.addChild(this.box, this.fx.scene);
    app.scene.addChild(this.street.view);
    this.fx.onShake = (t) => this.shake.add(t);
    this.fx.lift = (x, y) => this.toScreen(x, y);
    this.fx.visible = app.visible;
    this.print.attach(app.stage, app.visible);
  }

  // ------------------------------------------------------------------------------------------------------------------ places

  /** Lane of the street to the screen. */
  toScreen(x: number, y: number): Spot {
    const c = this.camera.now;
    return { x: 960 + (x - c.x) * c.zoom, y: 540 + (y - c.y) * c.zoom };
  }
  /** Room of the squeeze engine to the lane, with the rocking of the bus. */
  lane(x: number, y: number): Spot {
    const o = this.rig.toView(x, y);
    return { x: (o.x + this.rig.x) * SCALE + JOINT, y: o.y * SCALE + LANE };
  }
  /** Room to screen, with the rocking of the bus. */
  see(x: number, y: number): Spot {
    const l = this.lane(x, y);
    return this.toScreen(l.x, l.y);
  }
  /** The same for things that stand in the street. */
  seeStreet(x: number, y: number): Spot {
    return this.toScreen(x * SCALE + JOINT, y * SCALE + LANE);
  }
  /** Screen to room, for the pointer. */
  toRoom(x: number, y: number): Spot {
    const c = this.camera.now;
    return { x: ((x - 960) / c.zoom + c.x - JOINT) / SCALE, y: ((y - 540) / c.zoom + c.y - LANE) / SCALE };
  }
  /** Room to lane, for things that stand in the street. */
  toLane({ x, y }: Spot): Spot {
    return { x: x * SCALE + JOINT, y: y * SCALE + LANE };
  }
  /** Units of the screen for each unit of the room. */
  get scale(): number {
    return SCALE * this.camera.now.zoom;
  }
  /** Where the quiet framing shows a place of the room: for signs, which must not jump. */
  private quiet(x: number, y: number): Spot {
    const c = this.camera.base;
    return { x: 960 + (x * SCALE + JOINT - c.x) * c.zoom, y: 540 + (y * SCALE + LANE - c.y) * c.zoom };
  }
  /** A place of the screen in the quiet framing, for what is painted in the scene itself: in the lane. */
  base(x: number, y: number): Spot {
    const c = this.camera.base;
    return { x: (x - 960) / c.zoom + c.x, y: (y - 540) / c.zoom + c.y };
  }
  /** Room of a place on the screen in the quiet framing. */
  baseRoom(x: number): number {
    return (this.base(x, 0).x - JOINT) / SCALE;
  }
  /** For the layout of the signs: where the door and the wheels are while the bus stands. */
  places(): { door: { x: number; y: number; width: number; height: number }; wheels: { rear: number; front: number } } {
    const { body } = this.crowd;
    const top = this.quiet(body.rear - 170, FLOOR - 290);
    const foot = this.quiet(body.rear + 30, FLOOR + 30);
    // In pieces the bus has no wheels to speak of; the signs stay where they were.
    if (this.crowd.game.bus.phase !== 'burst') {
      this.wheels.rear = this.quiet(this.rig.bus.spot('wheel.rear').x, 0).x;
      this.wheels.front = this.quiet(this.rig.bus.spot('wheel.front').x, 0).x;
    }
    return { door: { x: top.x, y: top.y, width: foot.x - top.x, height: foot.y - top.y }, wheels: this.wheels };
  }
  private readonly wheels = { rear: 740, front: 1462 };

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
    const ride = bus.phase === 'ride' ? Math.min(1, bus.since / TRIP_SECONDS) : 0;
    const door = crowd.opening('door')!;
    const at = scream !== null ? this.lane(door.cx, door.cy) : null;
    const wide = bus.phase === 'burst' ? -5.5 : bus.phase === 'ride' ? -2.5 * Math.sin(Math.PI * ride) : 0;
    // Those among the luggage are taller than the luggage.
    camera.update(dt, crowd.body.w, crowd.body.h + (game.state.parts['roof-rack'] ? 172 : 0), scream !== null ? 3.2 : wide, at);
    Object.assign(street.camera, camera.now);
    const eye = this.pointer;
    street.update(dt, {
      place: bus.place, drive: ride, breath: Math.acos(-air) / (2 * Math.PI), strain: this.shown, gloom: this.gloom, clear: this.crowded,
      lookAt: { x: eye.x * SCALE + JOINT, y: eye.y * SCALE + LANE }, shadows: this.shade(),
    });
    const { trip } = street;
    const run = street.distance - this.distance;
    this.distance = street.distance;
    const slide = Math.abs(run) < 2000 ? run / SCALE : 0;
    this.fx.scroll(-slide * SCALE);
    const push = dt > 0 ? (trip.speed - this.speed) / dt : 0;
    this.speed = trip.speed;
    crowd.world.lean = Math.max(-1700, Math.min(1300, -900 * push)) + this.push.lean;

    // The body on its springs.
    const strain = board ? Math.min(1, game.strain()) : 0;
    this.shown = approach(this.shown, board ? strain : bus.phase === 'pull' ? this.shown * 0.97 : bus.phase === 'burst' ? 0 : 0.18 * Math.min(1, fill), board ? 0.045 : 0.16, dt);
    const x = Math.min(1.1, fill);
    const wind = bus.phase === 'burst' ? 0 : 1;
    rig.sag.target = wind * (34 * Math.pow(x, 1.3) - 3.5 * air * Math.min(1, x * 1.5) - 13 * this.lift);
    rig.tilt.target = -0.02 * Math.min(1, x) + trip.pitch * 1.5 + this.push.tilt + 0.008 * this.lift * Math.sin(street.distance * 0.004 + 6.283 * phase);
    rig.sway.target = o.rough;
    if (scream !== null) {
      rig.sway.value += Math.sin(scream * 190) * 2.4;
      rig.sag.value += Math.sin(scream * 230) * 1.6;
    }
    crowd.world.container!.inflate = 1.5 * (bus.phase === 'burst' ? 0 : Math.pow(x, 2.2) * (1 + 0.16 * air) + 0.3 * (board ? this.shown * this.shown : 0));
    this.glow = board ? beat(phase, game.state.options.window) * (0.45 + 0.55 * Math.min(1, fill * 2)) : 0;

    // Everybody.
    this.faces.update(dt, game, this);
    const riding = trip.speed > 0.05;
    rig.x = trip.busX / SCALE;
    rig.street.view.x = bus.phase === 'ride' ? street.stopX(bus.place + 1) / SCALE : 0;
    const order = riding ? 0 : rig.view.children.length - 1;
    if (rig.view.getChildIndex(rig.street.view) !== order) rig.view.setChildIndex(rig.street.view, order);
    const { parts } = game.state;
    const guest = crowd.guest;
    rig.update({
      strain: this.shown,
      state: bus.phase === 'burst' ? 'burst' : board ? 'idle' : bus.phase === 'ride' || bus.phase === 'pull' ? 'driving' : 'idle',
      since: bus.phase === 'burst' ? bus.since : undefined,
      plate: o.plate,
      patches: bus.patches,
      distance: street.distance / SCALE,
      motto: this.motto,
      rack: { at: parts['hatch'] ? 0.72 : 0.5, size: parts['roof-rack'] ? 1 : 0.6 },
      benches: !parts['benches'],
      heat: heatOf(bus.sore),
      glow: this.glow,
      rip: this.rip,
      lookAt: guest && board && this.shown > 0.2 ? { x: guest.bean.x, y: guest.bean.y } : o.attention,
    }, crowd.riders(), dt);
    const seen = this.app.visible;
    const [l, r] = [this.toRoom(seen.x, 0).x, this.toRoom(seen.x + seen.width, 0).x];
    crowd.walkers.update(dt, slide, l, r);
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
    shake.update(real);
    shake.apply(app.scene);
    shake.apply(this.front);
    print.update(v, app.scale);
  }
  private fromScreen(x: number, y: number): Spot {
    const c = this.camera.now;
    return { x: (x - 960) / c.zoom + c.x, y: (y - 540) / c.zoom + c.y };
  }

  private shade(): typeof this.shadows {
    const { shadows, crowd, rig } = this;
    const { w } = crowd.body;
    shadows.length = 0;
    shadows.push({ x: JOINT + (rig.x + (471 - w) / 2 - 20) * SCALE, y: LANE + 6, rx: ((w + 471) / 2) * SCALE * 0.94, ry: 24 });
    const off = rig.street.view.x;
    for (const p of crowd.people.values()) {
      if (shadows.length >= 8) break;
      if (p.role !== 'queue' || p === crowd.guest) continue;
      shadows.push({ x: JOINT + (p.bean.x + off) * SCALE, y: LANE + 7, rx: p.bean.a * 1.25, ry: 12 });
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
