import { Container, Texture } from 'pixi.js';
import type { Game, GameEvent, Party } from '../core/index.ts';
import { Spring } from '../engine/spring.ts';
import { InkBatch, PicAtlas, printShop } from '../render/ink.ts';
import { INK } from '../render/palette.ts';
import { PARCEL, PARCELS, paintParcels } from '../render/interior/index.ts';
import type { Dough } from './dough.ts';

/** The least that one can see of a parcel, in units of a belly of size 1. */
const LEAST = 74;
/** So much of the belly is theirs for each share of its room: the rest is the round top. */
const SHARE = 0.5;
const ASPECT = PARCEL.w / PARCEL.h;
/** Seconds from the fold until it drops through the window, as the picture inside has it. */
const FALLS = 1.1;
const GRAVITY = 3400;

type Pic = `parcel${number}`;

interface Item {
  id: number;
  load: number;
  people: number;
  pic: Pic;
  x: Spring;
  y: Spring;
  size: Spring;
  rot: Spring;
  /** Seconds until it comes through the window; < 0 = it is there. */
  wait: number;
  /** Thrown out by a burst: units a second. */
  fly: { vx: number; vy: number; spin: number; whole: boolean; hops: number } | null;
  /** On its way out of the door. */
  goes: boolean;
}

/** The parcels, painted once for everybody who shows some. A little in every frame, and long before. */
export class ParcelPrints {
  readonly pics: Readonly<Record<string, import('../render/ink.ts').Pic>>;
  readonly texture: Texture;
  private readonly jobs: (() => void)[];
  private dirty = true;

  constructor(scale = 3) {
    const at = new PicAtlas<string>();
    const { made, jobs } = printShop.apart(() => (paintParcels(at, 1, true), at.print(1280, scale)));
    this.pics = at.pics;
    this.jobs = jobs;
    this.texture = Texture.from(made);
    this.texture.source.autoGenerateMipmaps = true;
  }
  /** One picture more. True = all there. */
  work(): boolean {
    this.jobs.shift()?.();
    if (this.jobs.length > 0) return false;
    if (this.dirty) this.texture.source.update();
    this.dirty = false;
    return true;
  }
}

/**
 * What lies on the floor of the belly in Act III: the loads that were folded in there, each as large as the room that it takes. They come through the
 * window, shuffle along to make place for the next one, and leave by the door. A burst throws them out on the street; whoever is whole is carried in again.
 */
export class Parcels {
  readonly view = new Container({ label: 'parcels' });
  /** Where nobody can stand, in units of the belly. */
  readonly holes: { x: number; y: number; r: number }[] = [];
  private readonly batch: InkBatch;
  private readonly items: Item[] = [];
  private time = 0;
  /** What a burst has left whole. */
  private readonly saved = new Set<number>();
  /** One has come down: units of the belly, and how large it is. */
  onLand: (x: number, y: number, size: number) => void = () => {};
  /** One has torn. */
  onTear: (x: number, y: number) => void = () => {};

  constructor(private readonly dough: Dough, private readonly prints: ParcelPrints) {
    this.batch = new InkBatch(prints.texture.source, 'parcels');
    this.batch.boil = 0.4;
    this.view.addChild(this.batch.view);
  }

  static of(game: Game): Party[] {
    return game.state.bus.riders.filter((p) => p.kind === 'parcel');
  }

  reset(game: Game): void {
    this.items.length = 0;
    this.saved.clear();
    if (this.dough.on && this.dough.belly) this.update(0, game);
  }

  note(e: GameEvent): void {
    if (e.type === 'rescuedParcels') for (const p of e.parcels) this.saved.add(p.id);
    else if (e.type === 'folded' && e.level === 1) this.falls.add(e.parcel.id);
  }
  /** These have just been made, and are still in the air in there. */
  private readonly falls = new Set<number>();

  /** Side by side on the floor, in the order in which they came, row upon row. */
  private lay(room: number): void {
    const { items, dough } = this;
    const { m } = dough.belly!.body;
    const there = items.filter((i) => !i.goes && !i.fly && i.wait < 0);
    const floor = dough.spot(0.5, 0.015).y;
    const area = (i: Item): number => Math.max(LEAST * m.g, Math.sqrt((i.load / room) * m.w * m.h * SHARE * ASPECT));
    let [row, high] = [0, 0];
    for (let from = 0; from < there.length; row++) {
      const wide = m.w * (0.84 - 0.11 * row);
      let [n, long, tall] = [0, 0, 0];
      while (from + n < there.length) {
        const w = area(there[from + n]!);
        if (n > 0 && long + w > wide) break;
        long += w * 0.97;
        tall = Math.max(tall, w / ASPECT);
        n++;
      }
      // The first one lies near the door, beside the window and not behind it.
      let x = Math.max(-m.w * (0.9 - 0.05 * row), -m.w * 0.5 - long / 2) - (row === 0 && long < m.w * 0.5 ? Math.max(0, m.w * 0.4 - long / 2) * 0.8 : 0);
      x = Math.max(x, -m.w * (0.9 - 0.05 * row));
      for (let k = from; k < from + n; k++) {
        const i = there[k]!;
        const w = area(i);
        i.size.target = w;
        i.x.target = x + w / 2;
        i.y.target = floor - high;
        i.rot.target = 0.05 * Math.sin(i.id * 2.4);
        x += w * 0.97;
      }
      high += tall * 0.93;
      from += n;
    }
  }

  update(dt: number, game: Game): void {
    const { items, dough, holes } = this;
    if (!dough.on || !dough.belly) return void (this.view.visible = false);
    this.time += dt;
    const { bus } = game.state;
    const { m } = dough.belly.body;
    const { room } = game.live(bus).sheet;
    const burst = bus.phase === 'burst';
    const list = Parcels.of(game);
    if (list.length > 0 && items.length === 0 && !this.prints.work()) return void (this.view.visible = false);

    const door = dough.belly.door;
    const window = dough.spot(0.43, 0.56);
    for (const p of list) {
      const have = items.find((i) => i.id === p.id);
      if (have && !have.goes && !have.fly) {
        have.load = p.load;
        continue;
      }
      if (have) items.splice(items.indexOf(have), 1);
      const back = this.saved.delete(p.id);
      const falls = this.falls.delete(p.id);
      const at = back ? { x: door.x, y: door.y } : window;
      const item: Item = {
        id: p.id, load: p.load, people: p.people, pic: `parcel${(p.id * 7) % PARCELS}`,
        x: new Spring(at.x, { freq: 1.7, damping: 0.62 }), y: new Spring(at.y, { freq: 2.3, damping: 0.36 }), size: new Spring(20, { freq: 2.6, damping: 0.4 }), rot: new Spring(back ? 1 : -1.5, { freq: 1.6, damping: 0.4 }),
        // Whoever is carried back in waits until there is a belly again.
        wait: falls && dt > 0 ? FALLS : back ? 0.75 + 0.15 * items.length : 0, fly: null, goes: false,
      };
      items.push(item);
      if (dt === 0) item.wait = -1;
    }
    const alive = new Set(list.map((p) => p.id));
    let out = 0;
    for (const i of items) {
      if (alive.has(i.id) || i.fly || i.goes) continue;
      if (burst) {
        const a = -Math.PI * (0.2 + 0.6 * ((i.id * 0.618) % 1));
        const v = (1100 + 500 * ((i.id * 0.38) % 1)) * Math.sqrt(m.g);
        i.fly = { vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: ((i.id % 3) - 1) * 6 + 2, whole: this.saved.has(i.id), hops: 0 };
      } else {
        i.goes = true;
        i.wait = 0.07 * out++;
      }
    }
    this.lay(room);
    // On the street, and what is there no longer.
    const street = dough.spot(0.5, 0).y + 150;
    for (let n = items.length - 1; n >= 0; n--) {
      const i = items[n]!;
      if (i.fly) {
        const f = i.fly;
        f.vy += GRAVITY * dt;
        i.x.value += f.vx * dt;
        i.y.value += f.vy * dt;
        i.rot.value += f.spin * dt;
        if (i.y.value > street && f.vy > 0) {
          i.y.value = street;
          if (!f.whole) {
            this.onTear(i.x.value, i.y.value - 40);
            items.splice(n, 1);
            continue;
          }
          if (f.hops++ === 0) this.onLand(i.x.value, street, i.size.value);
          f.vy *= f.hops > 3 ? 0 : -0.42;
          f.vx *= 0.6;
          f.spin *= -0.45;
          if (f.hops > 3) [f.spin, f.vx] = [0, 0];
        }
        // They wait there until somebody carries them in.
        if (bus.phase === 'board' && !this.saved.has(i.id)) items.splice(n, 1);
        continue;
      }
      if (i.wait >= 0) {
        i.wait -= dt;
        if (i.goes || i.wait >= 0) {
          if (!i.goes) continue;
        } else {
          i.y.kick(-500 * Math.sqrt(m.g));
          i.size.value = 0.35 * i.size.target;
        }
      }
      if (i.goes) {
        if (i.wait >= 0) continue;
        i.x.target = door.x - 260;
        i.y.target = door.y + 40;
        i.size.target = 60;
        if (i.x.value < door.x - 20) {
          items.splice(n, 1);
          continue;
        }
      }
      const was = i.y.value;
      i.x.step(dt);
      i.y.step(dt);
      i.size.step(dt);
      i.rot.step(dt);
      if (dt === 0) {
        i.x.snap(i.x.target);
        i.y.snap(i.y.target);
        i.size.snap(i.size.target);
        i.rot.snap(i.rot.target);
      }
      // The floor is hard.
      if (i.y.value > i.y.target && was <= i.y.target && i.y.velocity > 260) this.onLand(i.x.value, i.y.target, i.size.value);
      if (i.y.value > i.y.target) {
        i.y.value = i.y.target;
        i.y.velocity *= -0.3;
        i.rot.kick(0.4);
      }
    }
    holes.length = 0;
    if (!burst) for (const i of items) {
      if (i.fly || i.goes || i.wait >= 0) continue;
      const w = i.size.value;
      holes.push({ x: i.x.value, y: i.y.value - (w / ASPECT) * 0.5, r: w * 0.47 });
    }
    // Two small ones share a hole when there are too many.
    if (holes.length > 9) {
      const few: typeof holes = [];
      for (let k = 0; k < holes.length; k += 2) {
        const [a, b] = [holes[k]!, holes[k + 1] ?? holes[k]!];
        few.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.max(a.r, b.r) + Math.hypot(a.x - b.x, a.y - b.y) / 2 * 0.8 });
      }
      holes.splice(0, Infinity, ...few.slice(0, 9));
    }
    this.draw(game);
  }

  private draw(game: Game): void {
    const { batch: b, items, prints, time } = this;
    this.view.visible = items.length > 0;
    if (!this.view.visible) return;
    b.begin(items[0]!.x.value, items[0]!.y.value);
    const air = 0.012 * game.breath.air;
    for (const i of items) {
      if (i.wait >= 0 && !i.goes) continue;
      const k = i.size.value / PARCEL.w;
      const flat = Math.max(-0.2, Math.min(0.2, -i.y.velocity / 9000));
      if (!i.fly) b.area([i.x.value - 46 * k, i.y.value - 2, i.x.value + 46 * k, i.y.value - 2, i.x.value + 40 * k, i.y.value + 9 * k, i.x.value - 40 * k, i.y.value + 9 * k], INK, undefined, 0.4);
      b.pic(prints.pics[i.pic]!, { x: i.x.value, y: i.y.value, rot: i.rot.value + 0.012 * Math.sin(time * 1.3 + i.id), sx: k * (1 + air + flat), sy: k * (1 - air - flat) });
    }
    b.end(time);
  }

  /** Where the last one lies that has come in, in units of the belly. */
  get newest(): { x: number; y: number; size: number; id: number } | null {
    const i = this.items.filter((k) => !k.fly && !k.goes && k.wait < 0).at(-1);
    return i ? { x: i.x.value, y: i.y.value - i.size.value / ASPECT / 2, size: i.size.value, id: i.id } : null;
  }
  state(): Record<string, unknown> {
    return { count: this.items.length, flying: this.items.filter((i) => i.fly).length, holes: this.holes.length, sizes: this.items.map((i) => Math.round(i.size.value)) };
  }
}
