import { Container } from 'pixi.js';
import type { CityGlance, Game } from '../../core/index.ts';
import { Along, GiantView, type Doorway, type GiantKind, type GiantPose } from '../../render/giants/index.ts';
import { LANE } from '../../render/scene.ts';
import { JOINT, SCALE } from '../camera.ts';
import type { Spot, Stage } from '../stage.ts';
import { FITS, type Shots } from './shots.ts';

/** The wedding of the city is `wedding-hall` in the rules: there was a `wedding` before. */
export const giantOf = (kind: string): GiantKind => (kind === 'wedding-hall' ? 'wedding' : kind) as GiantKind;

/** comes: rolls up from the left. stands: at the door, or half in it. sinks: the last of it goes in. flies: thrown out again. gone: nothing is there. */
type State = 'gone' | 'comes' | 'stands' | 'sinks' | 'flies';

/** Seconds: to roll up; until the last bit has popped through at the latest; and to come down again after a burst. */
const COMES = 0.62;
const SINKS = 0.85;
/** It comes from so far away, in its own units, and hops so often. */
const FROM = 1500;
const HOPS = 3;

/**
 * What is at the door: one building, as large as the picture bears it. It stands in the street until it is in the door, and there it stays, on
 * the road, too, until all of it is in. The next one of the same kind is the same view again; that of the next district is painted on the way.
 */
export class Colossus {
  view: GiantView | null = null;
  /** Painted ahead. */
  private next: GiantView | null = null;
  readonly pose: GiantPose = { x: 0, y: 6, door: 0, press: 0 };
  private readonly way: Doorway = { x: 0, y: 0, angle: 0, half: 100 };
  readonly box = new Container({ label: 'giant at the door' });
  state: State = 'gone';
  /** By night: what the rule of another place has brought along. */
  private along: Along | null = null;
  /** Seconds in it. */
  t = 0;
  index = -1;
  /** Units of the bus for each of its own. */
  scale = 1;
  /** So much more of it is between the lips than has gone in: it is wedged there. */
  stuffed = 0;
  /** Somebody is in a hurry: it comes at once. */
  hurry = false;
  /** Lane units from the bus's place to where it stands: on the road. */
  private left = 0;
  private place = -1;
  /** It has touched the street, so hard. */
  onLand: (force: number) => void = () => {};
  /** The next one is there. */
  onCome: () => void = () => {};

  constructor(private readonly stage: Stage, private readonly shots: Shots) {}

  /** `patient`: nobody sees it yet, so it is painted bit by bit (`paint`). The first frame after that puts it to the door. */
  reset(game: Game, patient = false): void {
    this.clear();
    this.hidden = false;
    this.next?.destroy();
    this.next = null;
    if (!game.night) {
      this.along?.destroy();
      this.along = null;
    } else if (!this.along) {
      this.along = new Along();
      this.box.addChild(this.along.view);
    }
    const giant = game.city?.giant;
    if (!giant) return;
    const kind = giantOf(giant.kind);
    this.place = game.bus.place;
    this.shots.fit = FITS[kind];
    this.hidden = patient;
    if (patient) return void this.prepare(kind, 0);
    this.take(kind, Infinity);
    this.index = giant.index;
    this.to('stands');
    this.fresh = true;
  }
  private fresh = false;
  /** Behind a shutter, and not painted yet: the frames that go on there do not wait for it. */
  private hidden = false;
  private clear(): void {
    this.view?.destroy();
    this.view = null;
    this.state = 'gone';
    this.index = -1;
  }
  private to(state: State): void {
    this.state = state;
    this.t = 0;
  }

  /** Have this one painted, for `ms` now. True = it is there. */
  prepare(kind: GiantKind, ms: number): boolean {
    if (this.view?.kind === kind) return true;
    if (this.next?.kind !== kind) {
      this.next?.destroy();
      this.next = new GiantView(kind, { slices: true });
    }
    return this.next.work(ms);
  }
  /** What has been ordered, for `ms` now. Returns how much of it is there, 0..1. */
  paint(ms: number): number {
    if (this.along && this.along.paint(ms / 2) < 1) return 0.05;
    if (this.next && !this.next.work(ms)) return this.next.painted;
    this.hidden = false;
    return 1;
  }
  get painting(): GiantKind | null {
    return this.next?.kind ?? null;
  }
  /** Be this one, whatever it takes. */
  private take(kind: GiantKind, ms: number): boolean {
    if (this.view?.kind === kind) return true;
    if (!this.prepare(kind, ms)) return false;
    this.view?.destroy();
    this.view = this.next!;
    this.next = null;
    this.box.addChildAt(this.view.view, 0);
    this.shots.fit = FITS[kind];
    this.fresh = true;
    return true;
  }

  get kind(): GiantKind | null {
    return this.view?.kind ?? null;
  }
  /** It can be taken hold of. */
  get there(): boolean {
    return this.view !== null && (this.state === 'stands' || this.state === 'comes');
  }

  // ---------------------------------------------------------------------------------------------------------- what happens

  /** All of it is in. */
  sink(): void {
    if (this.view) this.to('sinks');
  }
  /** Out of the door again, this one or another: over the street, until it sits at its place. */
  spit(): void {
    if (!this.view) return;
    const { way } = this;
    const nx = Math.cos(way.angle);
    this.pose.door = 0;
    this.view.view.visible = true;
    this.view.tumble(way.x - 60 * nx, way.y, -1250, -980, -6);
    this.to('flies');
  }
  /** A bite has gone in: a wave runs through the rest of it. */
  bitten(force: number): void {
    this.view?.shove(force);
  }

  // ---------------------------------------------------------------------------------------------------------------- places

  /** From its units to the screen. */
  see(p: Spot): Spot {
    const { stage, scale } = this;
    const k = scale / stage.dough.k;
    const l = stage.onBus(p.x * k + this.left / SCALE / stage.k, p.y * k);
    return stage.toScreen(l.x, l.y);
  }
  /** Pixels for each of its units. */
  get unit(): number {
    const { stage, scale } = this;
    return (stage.scale * scale) / stage.dough.k;
  }

  /** A place of the drawing, wherever that is by now: 0..1 from the face to the door, and from the roof to the street. On the screen. */
  on(u: number, v: number): Spot | null {
    const { view } = this;
    if (!view || this.state === 'gone') return null;
    const [l, t, r, b] = view.art.box;
    view.body.spot(l + (r - l) * u, t + (b - t) * v, this.o);
    return this.see(this.o);
  }
  /** The other way round: which place of the drawing is seen there, however it is bent. `near` = pixels beside it that still count; null = none. */
  under(x: number, y: number, near: number): { u: number; v: number } | null {
    let [u, v, far, step] = [0.5, 0.5, Infinity, 0.1];
    for (let pass = 0; pass < 3; pass++, step /= 4) {
      const [cu, cv] = [u, v];
      const n = pass === 0 ? 5 : 4;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const p = this.on(Math.min(1, Math.max(0, cu + i * step)), Math.min(1, Math.max(0, cv + j * step)));
        if (!p) return null;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < far) [u, v, far] = [Math.min(1, Math.max(0, cu + i * step)), Math.min(1, Math.max(0, cv + j * step)), d];
      }
    }
    return far <= near ? { u, v } : null;
  }
  /** The highest part of a house that is still outside, and the way down along it. */
  roof(): (Spot & { angle: number }) | null {
    const v = Math.min(0.55, 0.06 + 0.8 * (this.pose.door ?? 0));
    const a = this.on(0.5, v);
    const b = this.on(0.5, v + 0.14);
    return a && b && { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  get mouth(): Spot | null {
    const { view } = this;
    if (!view || this.state === 'gone' || this.state === 'sinks') return null;
    view.body.spot(view.art.mouth.x, view.art.mouth.y, this.o);
    return this.see(this.o);
  }
  /** Over its brows, on the screen: a bubble that points there leaves the face free. */
  get brow(): Spot | null {
    const { view } = this;
    if (!view || this.state === 'gone' || this.state === 'sinks') return null;
    const { eyes, browAt } = view.art;
    view.body.spot(eyes[0].x * 0.35 + eyes[1].x * 0.65, Math.min(eyes[0].y, eyes[1].y) + browAt - 30, this.o);
    return this.see(this.o);
  }
  private readonly o = { x: 0, y: 0, angle: 0 };
  /** The height of its roof on the screen, as it stands there unhurt. */
  get top(): number {
    const { view, stage, pose } = this;
    return view ? this.see({ x: 0, y: pose.y + view.art.box[1] }).y : stage.app.visible.y + 400;
  }

  // ------------------------------------------------------------------------------------------------------------------ time

  /** After `stage.update`. `mood` = what the rule of the place adds to its pose. */
  frame(dt: number, game: Game, city: CityGlance, mood: Partial<GiantPose>): void {
    const { stage, box, pose, way } = this;
    const { dough, street, rig } = stage;
    const belly = dough.belly!;
    const { bus } = game;
    const { giant } = city;
    this.t += dt;
    this.scale = this.shots.scale;
    const { scale } = this;

    // Who should be there?
    if (this.state === 'sinks' && (this.view!.gone || this.t > SINKS)) this.to('gone');
    if (this.state === 'gone' || (giant && this.kind !== giantOf(giant.kind) && this.state !== 'sinks')) this.bring(game, city);

    const riding = bus.phase === 'ride' || street.crossing !== null;
    const inDoor = (pose.door ?? 0) > 0.001 || this.state === 'sinks';
    // Behind the bus, as everything that waits at a stop; between the lips, as soon as it is in them.
    const home = riding && !inDoor ? rig.streetBox : dough.view;
    if (box.parent !== home) {
      if (home === dough.view) home.addChildAt(box, home.getChildIndex(belly.front));
      else home.addChild(box);
    }
    this.left = 0;
    if (riding && !inDoor) {
      // The one of the stop that is left behind goes with it, until nobody can see it any more. Then it is the one of the next.
      const behind = street.stopX(stage.stop(this.place));
      const ahead = street.stopX(stage.stop(bus.place + 1));
      const seen = (stage.app.visible.x - 960) / stage.camera.now.zoom - 900;
      if (this.place <= bus.place && behind > seen - 2400) this.left = behind - ahead;
      else this.place = bus.place + 1;
      box.position.set(this.left / SCALE / stage.k, 0);
      this.left += ahead;
    } else {
      this.place = bus.place;
      // It stands in the street, and the bus rocks. Whatever is in the door rocks with it.
      const loose = inDoor ? 0 : 1;
      box.position.set(-rig.sway.value * loose, -rig.sag.value * loose);
    }
    box.scale.set(scale / dough.k);
    const { view } = this;
    box.visible = view !== null && this.state !== 'gone';
    if (!view) return;

    way.x = belly.door.x / scale;
    way.y = belly.door.y / scale;
    way.angle = belly.door.angle;
    way.half = belly.door.half / scale;
    Object.assign(pose, { slosh: 0, carpet: 0, wave: null, band: 0, beat: 0, soap: 0, whistle: 0, folds: 0, mood: undefined, lookAt: null, lean: 0 }, mood);
    const stands = view.standAt(way, pose.folds);
    pose.way = way;
    pose.y = 6 / scale;
    pose.x = stands;
    pose.door = this.state === 'sinks' ? 1 : this.state === 'stands' && giant ? Math.min(0.97, giant.door + this.stuffed * (1 - giant.door)) : 0;
    if (giant && this.state !== 'sinks') pose.people = giant.left;
    if (this.state === 'comes') {
      if (this.hurry) this.t += dt * 2;
      const u = Math.min(1, this.t / COMES);
      const k = 1 - (1 - u) ** 2;
      pose.x = stands - FROM * (1 - k);
      pose.y -= 90 * Math.abs(Math.sin(u * HOPS * Math.PI)) * (1 - 0.6 * u);
      pose.lean = 0.5 * Math.cos(u * HOPS * Math.PI) * (1 - u);
      if (u >= 1) {
        this.to('stands');
        this.onLand(0.7);
        this.onCome();
      }
    } else if (this.state === 'flies' && !view.tumbling && this.t > 0.3) this.to('stands');
    if (this.fresh) {
      view.settle(pose);
      this.fresh = false;
    }
    view.update(pose, dt);
    this.along?.update(view, pose, game.night?.guests ?? [], dt);
    const thud = view.takeThud();
    if (thud > 160) this.onLand(Math.min(1.4, thud / 900));
  }

  /** The next one: from the left if one can see it come. */
  private bring(game: Game, { giant }: CityGlance): void {
    if (!giant || (this.state === 'sinks')) return void (this.index = -1);
    if (this.hidden) return;
    const same = this.kind === giantOf(giant.kind);
    if (!this.take(giantOf(giant.kind), game.bus.phase === 'board' || game.bus.phase === 'arrive' ? Infinity : 7)) return;
    this.index = giant.index;
    this.to(game.bus.phase === 'board' && same ? 'comes' : 'stands');
    this.pose.door = 0;
    this.fresh = true;
  }

  /** On the lane: a shadow for it. */
  shadow(): { x: number; y: number; rx: number; ry: number } | null {
    const { stage, view, pose, scale } = this;
    if (!view || this.state === 'gone' || this.state === 'sinks' || (pose.door ?? 0) > 0.55) return null;
    const wide = (view.art.box[2] - view.art.box[0]) * 0.46;
    const k = (SCALE * scale * stage.k) / stage.dough.k;
    const at = stage.real(JOINT + stage.rig.x * SCALE);
    return { x: at.x + this.left + pose.x * k, y: LANE + 8, rx: wide * k, ry: 26 };
  }

  state_(): Record<string, unknown> {
    return { kind: this.kind, state: this.state, index: this.index, door: Math.round((this.pose.door ?? 0) * 1000) / 1000, painting: this.next && { kind: this.next.kind, painted: this.next.painted } };
  }
}
