import type { Game, GameEvent } from '../core/index.ts';
import { paperTag, tagText } from '../render/bunch.ts';
import { InkBatch } from '../render/ink.ts';
import { PARCEL, PARCELS } from '../render/interior/index.ts';
import { INSIDE, LOOSE, type Bean } from '../squeeze/index.ts';
import type { Crowd } from './crowd.ts';
import type { ParcelPrints } from './parcels.ts';

/** Seconds from the fold until it drops through the window: the same as in the big belly, see `parcels.ts`. */
const FALLS = 1.1;
/** They are not elbowed about like people. */
const LEAST = 46;

interface Crate {
  id: number;
  bean: Bean | null;
  rest: number;
  wait: number;
  load: number;
  people: number;
}

/**
 * What was folded two levels down and lies in the small bus: a parcel among the knees of the others, that they push and climb over like
 * somebody with a bad character. It has a body in their squeeze, and no face.
 */
export class Crates {
  private readonly batch: InkBatch;
  private readonly items: Crate[] = [];
  private time = 0;

  constructor(private readonly crowd: Crowd, private readonly prints: ParcelPrints, private readonly window: { x: number; y: number }) {
    this.batch = new InkBatch(prints.texture.source, 'crates');
    this.batch.boil = 0.4;
    crowd.rig!.beforeCrowd(this.batch.view);
  }

  /** After the crowd: its world is empty then. */
  reset(): void {
    this.items.length = 0;
  }
  note(e: GameEvent): void {
    if (e.type === 'folded' && e.level === 2) this.falls = e.parcel.id;
  }
  private falls = -1;

  private drop(c: Crate): void {
    if (c.bean) this.crowd.world.remove(c.bean.id);
    this.items.splice(this.items.indexOf(c), 1);
  }

  step(dt: number, game: Game): void {
    const { items, crowd, window } = this;
    const { bus } = game;
    const list = bus.riders.filter((p) => p.kind === 'parcel');
    for (const p of list) {
      const have = items.find((c) => c.id === p.id);
      if (have) {
        have.load = p.load;
        have.people = p.people;
        continue;
      }
      items.push({ id: p.id, bean: null, rest: LEAST, load: p.load, people: p.people, wait: p.id === this.falls ? FALLS : 0 });
    }
    for (const c of [...items]) {
      if (!list.some((p) => p.id === c.id)) {
        // With the bus in pieces it lies in the street with everybody else.
        if (!(bus.phase === 'burst' && c.bean?.layer === LOOSE)) this.drop(c);
        continue;
      }
      if (c.wait > 0) {
        c.wait -= dt;
        continue;
      }
      const rest = Math.min(80, Math.max(LEAST, 56 * Math.pow(Math.max(0.5, c.load), 0.4)));
      if (!c.bean) {
        c.bean = crowd.world.add({ x: window.x, y: window.y, rest: 24, layer: INSIDE, tall: -0.1, pear: 0, firm: 1.4 });
        crowd.world.kick(c.bean.id, -60, -220, 5);
      }
      if (Math.abs(rest - c.rest) > 0.5 || c.bean.rest < rest - 1) crowd.world.resize(c.bean.id, (c.rest = rest));
    }
  }

  draw(dt: number): void {
    const { batch: b, items, prints } = this;
    this.time += dt;
    b.view.visible = items.some((c) => c.bean) && prints.work();
    if (!b.view.visible) return;
    b.begin(items[0]!.bean?.x ?? 0, 0);
    for (const { bean, id } of items) {
      if (!bean) continue;
      // Origin of the picture is the middle of its foot; the body has its own in the middle.
      const k = (bean.a * 2.05) / PARCEL.w;
      const flat = 1 + Math.min(0.16, bean.squeeze * 0.2);
      const h = (PARCEL.h / 2) * k * 0.92;
      const [s, c] = [Math.sin(bean.tilt * 0.5), Math.cos(bean.tilt * 0.5)];
      b.pic(prints.pics[`parcel${(id * 7) % PARCELS}`]!, { x: bean.x - s * h, y: bean.y + c * h, rot: bean.tilt * 0.5, sx: k * flat, sy: k / flat });
    }
    // They count like everybody else in here: with a tag.
    for (const { bean, people, id } of items) {
      if (!bean || people < 2) continue;
      const [x, y] = [bean.x - 0.1 * bean.a, bean.y + 0.42 * bean.a];
      paperTag(b, tagText(people), x, y, -0.08 + 0.07 * Math.sin(this.time * 2.1 + id), { x: x - 0.12 * bean.a, y: y - 0.3 * bean.a });
    }
    b.end(this.time);
  }

  state(): Record<string, unknown> {
    return { count: this.items.length, there: this.items.filter((c) => c.bean).length };
  }
}
