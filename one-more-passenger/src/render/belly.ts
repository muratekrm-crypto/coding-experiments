import { Container, Matrix, Texture } from 'pixi.js';
import { sharpOf } from '../engine/quality.ts';
import { approach, Spring } from '../engine/spring.ts';
import { paintBelly, type BellyArt } from './belly/art.ts';
import { Balloon, FLIGHT } from './belly/balloon.ts';
import { Bits } from './belly/bits.ts';
import { BellyBody, DOOR, VENTS, type Drive, type Press, type Spot } from './belly/body.ts';
import { Cab } from './belly/cab.ts';
import { Dress, PLATES, ROWS, type Fit, type Mouth } from './belly/dress.ts';
import { CoarseBatch } from './belly/press.ts';
import { clamp01, grown, hash, lerp, ramp, RING, SIZE, sizeFor, STRAPS } from './belly/shape.ts';
import { BusView, type BusPose, type BusState } from './bus.ts';
import { windowOf } from './crowd/seats.ts';

export { DOOR, FLIGHT, RING, sizeFor, SIZE, VENTS };
export type { Mouth, Press, Spot };

/** Everything the belly reads, once a frame. Units are those of the bus, x = 0 is the joint of the cab and y = 0 the street. */
export interface BellyPose {
  /** Top of the belly above the street, in cabs: 1.4 when the tin splits, 4 at 2,000 people, 30 with a million. `sizeFor(people)` suggests one. */
  size: number;
  /** 0 = at ease … 1 = about to burst. */
  strain: number;
  state: BusState;
  /** Seconds since the state began. Only the burst needs it. */
  since?: number;
  /** 1 = as full as its size says (default) … 0 = a rag on the plank: count it up after a burst. */
  fill?: number;
  /** -1 = everybody has breathed out … 1 = in. */
  breath?: number;
  /** Acceleration of the bus in units/s²: > 0 off it goes, < 0 it brakes. */
  ax?: number;
  plate: string;
  /** Units driven so far: turns the wheels. */
  distance?: number;
  lookAt?: { x: number; y: number } | null;
  /** 0..5: what earlier bursts have left. */
  patches?: number;
  /** The mouth where everybody goes in. `open` 0 … 1 (default 1), `heat` = how sore its lips are, `glow` = the good moment. */
  door?: { open?: number; heat?: number; glow?: number };
  /**
   * The necks for the air, up to five, in the order of `VENTS`; null = there is none at this place yet. With `x` it stands on the roof at
   * that part of the length, 0 = cab … 1 = rear, and can be moved. `call` 0..1: it wants to be used.
   */
  vents?: readonly ({ open: number; blow: number; x?: number; call?: number } | null)[];
  /** Smaller mouths besides the door. `at` = place on the ring, `half` = half as wide as they open, in units. */
  mouths?: readonly Mouth[];
  /** A hand in the dough. The same place and radius as for `CrowdFrame.knead`. */
  press?: Press | null;
}

/** Places to bolt things to. They follow every wobble; `angle` is the way the skin runs there: 0 on the roof, and also 0 at the hips, where parts hang upright. */
export const BELLY_ANCHORS = [
  'hat', 'top.rear', 'top.mid', 'top.front', 'over.cab', 'rear.top', 'rear.mid', 'door.top', 'door.bottom', 'door.mid', 'hip.rear', 'hip.mid', 'hip.front',
  'pane.rear', 'pane.mid', 'pane.front', 'pane.low', 'plank.rear', 'plank.mid', 'plank.front', 'vent.0', 'vent.1', 'vent.2', 'vent.3', 'vent.4',
] as const;
export type BellyAnchor = (typeof BELLY_ANCHORS)[number];

/** Something happened to the clothes: for sparks, pings and the shake of the camera. */
export interface BellyNews {
  what: 'lace' | 'belt' | 'plate' | 'hat' | 'landed';
  x: number;
  y: number;
}

export interface BellyOpts {
  /** The bus of Act I. Its cab, face and driver, and all that is bolted to it, go on. Default: a new one. */
  bus?: BusView;
  motto?: string;
}

/** When a strap gives, by its number. Over 1: only in a burst. */
const SNAP = [1.1, 1.1, 0.9, 0.97, 0.94, 1.1, 0.96, 0.985, 1.1] as const;
const GRAVITY = 3000;
const LACE = STRAPS.findIndex((t) => t.kind === 'corset');

/**
 * From a hundred people on: a belly of patched rubber behind the same tiny cab.
 *
 *   const belly = new BellyView({ bus });                    // some time before: it paints its pictures through the print shop
 *   box.addChild(belly.back, crowd.view, beans.view, belly.front);
 *   belly.split(outlineOfTheCabin, pose);                    // the hundredth is in. Or, for a loaded game: belly.settle(pose)
 *   belly.update({ size: sizeFor(n), strain, state: 'idle', plate, breath, ax }, dt);
 *   crowd.update({ outline: belly.window, count: n, breath, strain, ax }, dt);
 *
 * Order, back to front: `back` (plank, wheels, the dark inside), crowd, beans at the door, `front` (window, skin, straps, hat, necks,
 * your parts, and last the cab). Five draw calls: one in `back`, one for the skin, three for the cab.
 */
export class BellyView {
  readonly back = new Container({ label: 'belly back' });
  readonly front = new Container({ label: 'belly front' });
  /** Parts live here; see `attach`. */
  readonly partsBack = new Container({ label: 'belly parts, behind the people' });
  readonly partsFront = new Container({ label: 'belly parts, on the skin' });
  readonly body = new BellyBody();
  /** The edge of the window, x, y, …: the outline for `CrowdView`, and the wall for beans. Live. */
  readonly window: Float64Array;
  /** Mouths of the five necks; `angle` = the way the air flies. Live, also for those that are not there yet. */
  readonly vents: readonly Spot[] = VENTS.map(() => ({ x: 0, y: 0, angle: 0 }));
  /** Middle of the door on the skin, `angle` = the way in, and half its height. Live. */
  readonly door = { x: 0, y: 0, angle: 0, half: 60 };

  private readonly bus: BusView;
  private readonly cab: Cab;
  private readonly art: BellyArt;
  private readonly texture: Texture;
  private readonly rear: CoarseBatch;
  private readonly over: CoarseBatch;
  private readonly dress: Dress;
  private readonly bits = new Bits();
  private readonly balloon = new Balloon();
  private readonly spots = Object.fromEntries(BELLY_ANCHORS.map((a) => [a, { x: 0, y: 0, angle: 0 }])) as Record<BellyAnchor, Spot>;
  private readonly bolted: { anchor: BellyAnchor; node: Container; turn: boolean; grow: boolean }[] = [];
  private readonly news: BellyNews[] = [];
  private readonly fit: Fit = {
    time: 0, strain: 0, ground: 0, distance: 0, driving: false, fresh: 0, patches: 0, door: { open: 1, heat: 0, glow: 0 },
    open: new Float64Array(VENTS.length).fill(-1), blow: new Float64Array(VENTS.length), press: null, popped: new Uint8Array(ROWS), call: new Float64Array(VENTS.length), mouths: [],
    hat: { x: 0, y: 0, rot: 0, i: RING * 0.25, half: 310 },
  };
  private readonly drive: Drive = { size: 1.5, strain: 0 };
  private readonly busPose: BusPose = { outline: [], corners: [0, 0, 0, 0], ground: 0, strain: 0, state: 'idle', plate: '' };
  private readonly lean = new Spring(0, { freq: 2.6, damping: 0.22 });
  private hatV = 0;
  /** Seconds since the tin gave way. */
  private age = 99;
  private flying = false;
  private landed = true;
  private left = 0;
  /** The screen, as it was the last time that anything was drawn, and pixels per unit of it. */
  private screen: { width: number; height: number; sharp: number } | null = null;
  private readonly to = new Matrix();

  constructor(opts: BellyOpts = {}) {
    this.bus = opts.bus ?? new BusView({ motto: opts.motto });
    this.art = paintBelly(this.bus['art']);
    this.texture = Texture.from(this.art.canvas);
    this.texture.source.autoGenerateMipmaps = true;
    this.rear = new CoarseBatch(this.texture.source, 'belly back');
    this.over = new CoarseBatch(this.texture.source, 'belly front');
    this.dress = new Dress(this.body, this.art);
    this.cab = new Cab(this.bus);
    this.window = this.body.pane;
    this.over.view.onRender = (r) => void (this.screen = { width: r.screen.width, height: r.screen.height, sharp: sharpOf(r) });
    this.back.addChild(this.rear.view, this.partsBack);
    this.front.addChild(this.over.view, this.partsFront, this.cab.view);
  }

  destroy(): void {
    this.cab.release();
    this.rear.destroy();
    this.over.destroy();
    this.back.destroy();
    this.front.destroy();
    this.texture.destroy(true);
  }

  // ------------------------------------------------------------------------------------------------------------------ events

  /** The seams of the cabin give: begin with this line round its people (x, y, …) and swell to what `pose` says. */
  split(cabin: ArrayLike<number>, pose: BellyPose): void {
    this.reset(pose);
    this.body.start(cabin, this.drive);
    this.age = 0;
    this.seat();
  }

  /** Be as `pose` says, at once: a loaded game. */
  settle(pose: BellyPose): void {
    this.reset(pose);
    this.age = 99;
    this.body.settle(this.drive);
    this.seat();
  }

  /** A shove at (x, y) with a speed in units/s: walks round the belly as a wave. */
  shove(x: number, y: number, vx: number, vy: number, r = 120): void {
    this.body.shove(x, y, vx, vy, r);
  }
  /** How many times its own size the cab is drawn. */
  set cabSize(k: number) {
    this.cab.grow = k;
  }
  get cabSize(): number {
    return this.cab.grow;
  }
  /** Up it goes, all of it: a pothole. Units/s. */
  bump(v: number): void {
    this.body.bump(v);
    this.hatV -= v * 0.5;
  }
  /** Give cab and driver back to the `BusView`: Act I is on again. `split` or `settle` takes them back. */
  release(): void {
    this.cab.release();
    this.bus.back.addChild(this.bus.partsBack);
    this.bus.front.addChild(this.bus.partsFront);
    for (const { node } of this.bus['bolted']) node.scale.set(1);
  }
  /** What has happened since the last call. */
  takeNews(): BellyNews[] {
    return this.news.splice(0);
  }

  // ------------------------------------------------------------------------------------------------------------------ places

  /** Where an anchor is now. Live object: do not keep copies. */
  spot(a: BellyAnchor): Readonly<Spot> {
    return this.spots[a];
  }

  /**
   * Bolt a part on. It sits at the anchor in every frame, turned with the skin unless `turn` is false, and grows with laces and belts
   * if `grow`. Anchors of the cab are those of the `BusView`. Returns "take it off".
   */
  attach(node: Container, anchor: BellyAnchor, o: { behind?: boolean; turn?: boolean; grow?: boolean } = {}): () => void {
    (o.behind ? this.partsBack : this.partsFront).addChild(node);
    const entry = { anchor, node, turn: o.turn ?? true, grow: o.grow ?? false };
    this.bolted.push(entry);
    return () => {
      const i = this.bolted.indexOf(entry);
      if (i >= 0) this.bolted.splice(i, 1);
      node.removeFromParent();
    };
  }

  /** How high the front wheel hangs above the street. */
  get air(): number {
    return this.cab.air;
  }
  /** Drawn size of laces, belts and stitches; 1 at the start of Act II. */
  get scale(): number {
    return this.body.m.g;
  }

  // ------------------------------------------------------------------------------------------------------------------ update

  update(pose: BellyPose, dt: number): void {
    const { body, fit } = this;
    this.age += dt;
    const burst = pose.state === 'burst';
    const since = pose.since ?? 9;
    if (burst && !this.flying) this.tear();
    if (!burst) this.flying = false;
    this.tell(pose);
    body.step(this.drive, dt);
    if (this.flying && !this.landed && since >= FLIGHT) this.land();
    this.wear(pose, dt);
    this.left += dt;
    while (this.left > 1 / 240) {
      this.left -= 1 / 120;
      this.balance(burst && !this.landed, 1 / 120);
    }
    this.bits.step(dt, body.m.g);
    // Nobody has to listen.
    if (this.news.length > 40) this.news.splice(0, this.news.length - 40);

    fit.time += dt;
    fit.strain = clamp01(body.build.strain) * (burst ? 0 : 1);
    fit.distance = pose.distance ?? 0;
    fit.driving = pose.state === 'driving';
    fit.fresh = 1 - ramp(this.age, 0.1, 2.3);
    fit.patches = pose.patches ?? 0;
    fit.press = pose.press ?? null;
    fit.door.open = pose.door?.open ?? 1;
    fit.door.heat = pose.door?.heat ?? 0;
    fit.door.glow = pose.door?.glow ?? 0;
    fit.hat.half = lerp(310, body.m.w * 0.42, 1 - ramp(this.age, 0.04, 0.3));
    this.draw(burst, since);

    const { busPose, cab } = this;
    Object.assign(busPose, { strain: burst ? 0.4 : pose.strain, state: pose.state, since: pose.since, plate: pose.plate, distance: pose.distance, lookAt: pose.lookAt });
    body.inside(0.45, 0.5, this.spots['pane.mid']);
    cab.update(busPose, body.cab, this.spots['pane.mid'], burst ? 0 : ramp(body.build.size, 1.7, 2.6) * (0.35 + 0.65 * fit.strain) * clamp01(body.build.fill), dt);
    this.place();
  }

  private reset(pose: BellyPose): void {
    this.cab.take();
    this.back.addChild(this.bus.partsBack);
    this.front.addChild(this.bus.partsFront);
    this.tell(pose);
    this.fit.popped.fill(0);
    this.body.shape.holds.fill(1);
    this.bits.clear();
    this.flying = false;
    this.landed = true;
  }

  private tell(pose: BellyPose): void {
    const { drive, fit } = this;
    drive.size = pose.size;
    drive.strain = pose.state === 'burst' ? 0 : pose.strain;
    drive.fill = pose.state === 'burst' ? 0 : (pose.fill ?? 1);
    drive.breath = pose.breath ?? 0;
    drive.ax = pose.ax ?? 0;
    drive.press = pose.press ?? null;
    drive.blow = fit.blow;
    for (let v = 0; v < VENTS.length; v++) {
      const n = pose.vents?.[v];
      fit.open[v] = n ? n.open : -1;
      fit.blow[v] = n ? n.blow : 0;
      fit.call[v] = n?.call ?? 0;
      if (n?.x !== undefined && this.body.shape.m.w > 0) this.body.necks[v] = this.body.roofAt(n.x) / RING;
    }
    fit.mouths = pose.mouths ?? [];
  }

  /** It tears off. What held it together stays where it was. */
  private tear(): void {
    const { body, balloon, bits, fit } = this;
    const { m, shape } = body;
    this.flying = true;
    this.landed = false;
    balloon.take(body.skin, body.pane, shape.cx, shape.cy, m.w, m.h, m.bottom);
    const p = { x: 0, y: 0 };
    for (let k = 0; k < 14; k++) {
      const i = (k / 14) * RING;
      body.at(i, 0, p);
      const away = body.angle(i) - Math.PI / 2;
      bits.fly((['scrap', 'curl', 'button', 'scrap', 'rivet'] as const)[k % 5]!, p.x, p.y, away, (900 + 900 * hash(k)) * Math.sqrt(m.g), m.g * (0.9 + 0.5 * hash(k * 3)));
    }
    for (let j = 0; j < STRAPS.length; j++) {
      const st = STRAPS[j]!;
      if (grown(body.build.size, st.born) * shape.holds[j]! < 0.5 || st.kind !== 'belt') continue;
      body.strap(j, st.buckle, p);
      bits.fly(st.color === 1 ? 'ratchet' : 'buckle', p.x, p.y, -1.2 - j, 1300 * Math.sqrt(m.g), m.g);
    }
    shape.holds.fill(0);
    fit.popped.fill(1);
  }

  /** Down on the plank, and flat. */
  private land(): void {
    const { body, balloon } = this;
    this.landed = true;
    const skin = new Float64Array(RING * 2);
    const pane = new Float64Array(RING * 2);
    balloon.rings(FLIGHT, skin, pane);
    body.settle({ ...this.drive, fill: 0 });
    body.pull(skin, pane);
    this.news.push({ what: 'landed', x: -body.m.w * 0.42, y: body.m.bottom });
  }

  /** Laces pop and belts snap at their own time, and stay that way until the bus has been emptied. */
  private wear(pose: BellyPose, dt: number): void {
    const { body, fit, bits } = this;
    const { m, shape, build } = body;
    const s = pose.strain;
    const p = { x: 0, y: 0 };
    const root = Math.sqrt(m.g);
    if (pose.state !== 'burst') {
      const full = build.fill;
      const laced = grown(build.size, STRAPS[LACE]!.born) > 0.5;
      for (let r = 0; r < ROWS - 1; r++) {
        // Never two neighbours before all others: 3, 7, 1, 5 …
        const rank = ((r * 5 + 3) % 8) / 8;
        const at = 0.66 + 0.4 * rank;
        if (!fit.popped[r] && laced && s > at && full > 0.9) {
          fit.popped[r] = 1;
          body.strap(LACE, 0.07 + (0.86 * (r + 0.5)) / (ROWS - 1), p);
          if (this.age > 0.05) {
            bits.fly('curl', p.x, p.y, r % 2 ? -0.4 : -2.7, 900 * root, m.g * 0.7);
            this.news.push({ what: 'lace', x: p.x, y: p.y });
          }
        } else if (fit.popped[r] && (s < 0.3 || full < 0.9) && full > 0.55 + 0.04 * r) fit.popped[r] = 0;
      }
      for (let j = 0; j < STRAPS.length; j++) {
        const st = STRAPS[j]!;
        if (st.kind === 'corset') {
          shape.holds[j] = approach(shape.holds[j]!, full > 0.5 ? 1 : 0, 0.08, dt);
          continue;
        }
        const there = grown(build.size, st.born) > 0.5;
        const at = j === 0 && build.size < 2.7 ? 0.93 : SNAP[j]!;
        if (this.held[j] && there && s > at) {
          this.held[j] = 0;
          body.strap(j, st.buckle, p);
          bits.fly(st.color === 1 ? 'ratchet' : 'buckle', p.x, p.y, j % 2 ? -1.9 : -1.3, 1700 * root, m.g * 1.1);
          this.news.push({ what: 'belt', x: p.x, y: p.y });
          body.bump(260 * root);
        } else if (!this.held[j] && (s < 0.3 || full < 0.9) && full > 0.6 + 0.05 * j) this.held[j] = 1;
        shape.holds[j] = approach(shape.holds[j]!, this.held[j]!, 0.035, dt);
      }
    } else this.held.fill(0);
    // Plates of the cabin that find nothing to hold on to any more.
    for (let k = 0; k < PLATES.length; k++) {
      if (PLATES[k]![1]) continue;
      const at = this.dropAt(k);
      if (this.age >= at && this.age - dt < at) {
        body.at(PLATES[k]![0] * RING, 10, p);
        // Away to the sides: nothing should fall down in front of the window.
        bits.fly('tin', p.x, p.y, p.x < -0.45 * m.w ? -2.45 : -0.75, 1000 + 500 * hash(k), 1);
        this.news.push({ what: 'plate', x: p.x, y: p.y });
      }
    }
  }
  private readonly held = new Uint8Array(STRAPS.length).fill(1);
  private dropAt(k: number): number {
    return 0.1 + 0.62 * hash(k * 4.4);
  }

  private seat(): void {
    const { body, fit } = this;
    this.held.fill(1);
    const p = { x: 0, y: 0 };
    fit.hat.i = body.roofAt(0.53);
    body.at(fit.hat.i, 0, p);
    Object.assign(fit.hat, { x: p.x, y: p.y, rot: body.angle(fit.hat.i) });
    this.hatV = 0;
    this.lean.snap(fit.hat.rot);
  }

  /** The hat has weight, and nobody has asked it whether it wants to sit there. */
  private balance(falling: boolean, h: number): void {
    const { body, fit } = this;
    const { hat } = fit;
    const p = { x: 0, y: 0 };
    const r = { x: 0, y: 0 };
    hat.i = body.roofAt(0.53);
    if (falling) {
      p.x = hat.x;
      p.y = body.m.bottom - 14;
      this.lean.target = 0.13;
    } else {
      const half = hat.half * 0.7;
      body.at(body.along(hat.i, -half), 0, p);
      body.at(body.along(hat.i, half), 0, r);
      this.lean.target = Math.max(-0.42, Math.min(0.42, Math.atan2(r.y - p.y, r.x - p.x) + 0.05));
      p.x = (p.x + r.x) / 2;
      p.y = (p.y + r.y) / 2 - 6;
      const top = { x: 0, y: 0 };
      body.at(hat.i, 0, top);
      p.y = Math.max(Math.min(p.y, top.y + 6), Math.min(p.y, r.y) - 10);
    }
    const deep = hat.y - p.y;
    const before = this.hatV;
    this.hatV += GRAVITY * h;
    if (deep > 0) {
      this.hatV += (-900 * deep - 24 * this.hatV) * h;
      if (before > 900) {
        this.lean.kick(before * 0.0011);
        this.news.push({ what: 'hat', x: hat.x, y: hat.y });
      }
    }
    // It cannot lag behind for long: at some point the roof carries it whether it likes or not.
    hat.y = Math.min(hat.y + this.hatV * h, p.y + 30);
    if (hat.y === p.y + 30) this.hatV = Math.min(0, this.hatV);
    hat.x = falling ? hat.x : p.x;
    hat.rot = this.lean.step(h);
  }

  private draw(burst: boolean, since: number): void {
    const { rear, over, dress, fit, body, screen } = this;
    const { m } = body;
    if (screen) {
      const to = this.front.getGlobalTransform(this.to, false);
      const k = Math.sqrt(Math.abs(to.a * to.d - to.b * to.c));
      dress.lens = k > 0 ? { ...windowOf(to, screen), k: k * Math.min(1.5, screen.sharp) } : null;
    }
    const coarse = Math.pow(m.g, 0.8);
    rear.coarse = over.coarse = coarse;
    rear.boil = over.boil = this.bus.boil;
    const flying = burst && !this.landed;
    rear.begin(body.cab.x, 0);
    dress.under(rear, fit);
    if (!flying) dress.dark(rear);
    rear.end(fit.time);

    over.begin(body.cab.x, 0);
    if (flying) {
      dress.strings(over, fit, since);
      dress.hat(over, fit, false);
      this.balloon.draw(over, this.art, since, m.g, m.line);
    } else {
      const limp = body.build.fill < 0.35;
      dress.glass(over, fit);
      dress.vents(over, fit, false);
      dress.skin(over, fit);
      dress.creases(over, fit);
      dress.sewn(over, fit, (k) => !PLATES[k]![1] && this.age >= this.dropAt(k));
      if (!limp) dress.seams(over, fit);
      dress.repairs(over, fit);
      dress.straps(over, fit);
      if (!limp) {
        dress.navel(over, fit);
        dress.band(over, fit);
      }
      dress.hat(over, fit, !limp);
      dress.vents(over, fit, true);
      dress.door(over, fit);
      if (limp) dress.strings(over, fit, 9);
    }
    this.bits.draw(over, this.art);
    over.end(fit.time);
  }

  /** Anchors, and what is bolted to them. */
  private place(): void {
    const { body, spots, vents, door, fit } = this;
    const { m } = body;
    const on = (a: BellyAnchor, i: number, out: number): void => {
      body.at(i, out, spots[a]);
      spots[a].angle = body.angle(i);
    };
    const hatTop = 30;
    Object.assign(spots.hat, { x: fit.hat.x + Math.sin(fit.hat.rot) * hatTop, y: fit.hat.y - Math.cos(fit.hat.rot) * hatTop, angle: fit.hat.rot });
    on('top.rear', body.roofAt(0.78), 0);
    on('top.mid', body.roofAt(0.29), 0);
    on('top.front', body.roofAt(0.18), 0);
    on('over.cab', RING * 0.455, 0);
    on('rear.top', RING * 0.1, 0);
    on('rear.mid', RING * 0.02, 0);
    const d = body.door();
    on('door.mid', d.i, 0);
    on('door.top', body.along(d.i, d.half), 0);
    on('door.bottom', body.along(d.i, -d.half), 0);
    on('hip.rear', body.bottomAt(0.85), -0.5 * 66 * m.g);
    on('hip.mid', body.bottomAt(0.5), -0.5 * 66 * m.g);
    on('hip.front', body.bottomAt(0.15), -0.5 * 66 * m.g);
    // The skin runs the other way down there; a lamp or a plate should still hang the right way up.
    for (const a of ['hip.rear', 'hip.mid', 'hip.front'] as const) spots[a].angle = Math.atan2(-Math.sin(spots[a].angle), -Math.cos(spots[a].angle));
    for (const [a, u, v] of [['pane.rear', 0.8, 0.5], ['pane.mid', 0.45, 0.5], ['pane.front', 0.16, 0.45], ['pane.low', 0.5, 0.86]] as const) {
      body.inside(u, v, spots[a]);
      spots[a].angle = 0;
    }
    for (const [a, u] of [['plank.rear', 0.97], ['plank.mid', 0.5], ['plank.front', 0.12]] as const) {
      spots[a].x = -u * m.w;
      spots[a].y = body.shape.rest(-u * m.w, body.build) + 10;
      spots[a].angle = 0;
    }
    door.x = spots['door.mid'].x;
    door.y = spots['door.mid'].y;
    door.angle = spots['door.mid'].angle + Math.PI / 2;
    door.half = d.half;
    for (let v = 0; v < VENTS.length; v++) {
      body.vent(v, (56 + 58 * fit.blow[v]!) * m.g, vents[v]!);
      Object.assign(spots[`vent.${v}` as BellyAnchor], vents[v]!);
    }
    for (const { anchor, node, turn, grow } of this.bolted) {
      node.position.set(spots[anchor].x, spots[anchor].y);
      if (turn) node.rotation = spots[anchor].angle;
      if (grow) node.scale.set(m.g);
    }
    // What Act I has bolted to its cabin moves on with it.
    const old = this.bus['spots'];
    for (const [a, b] of [['roof.rear', 'top.rear'], ['roof.mid', 'hat'], ['roof.front', 'top.front'], ['rear.top', 'rear.top'], ['door.top', 'door.top'], ['door.bottom', 'door.bottom'], ['skirt.rear', 'hip.rear'], ['skirt.mid', 'hip.mid'], ['skirt.front', 'hip.front'], ['exhaust', 'plank.rear'], ['wheel.rear', 'plank.rear']] as const) Object.assign(old[a], spots[b]);
    // The label of the corset hangs from its lace.
    if (body.build.size > STRAPS[LACE]!.born) body.strap(LACE, 0.74, old['belly.mid']);
    old['belly.mid'].angle = 0;
    this.cab.carry();
    const k = Math.pow(m.g, 0.7);
    for (const { anchor, node } of this.bus['bolted']) node.scale.set(/^(cab|bumper|whistle|wheel.front)/.test(anchor) ? this.cab.grow : k);
  }
}
