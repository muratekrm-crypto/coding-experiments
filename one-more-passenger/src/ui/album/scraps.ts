import { paintBus } from '../../render/bus/art.ts';
import { paintFx } from '../../render/fx/art.ts';
import { paintFarGiants } from '../../render/giants/far.ts';
import { orderFolk } from '../../render/giants/folk.ts';
import { Painter, PicAtlas, type Pic } from '../../render/ink.ts';
import { paintStreet } from '../../render/street/dusk/street.ts';
import { paintMoods } from '../../render/street/moods/art.ts';
import { paintCat } from '../../render/street/noon/animals.ts';
import { paintThings as paintSea } from '../../render/street/seaside/things.ts';
import { paintParcels } from '../../render/interior/plush/far.ts';
import { HANG, PARCEL, PICTURES } from '../parts/pictures.ts';

type Box = readonly [number, number, number, number];
type Draw = (p: Painter) => void;
interface Scrap {
  box: Box;
  draw: readonly Draw[];
}

/** Radius of a person; pixels for each unit where one is large, and where small. */
const FACE = 40;
const FINE = 1.6;
const COARSE = 0.75;

/** Takes the orders of an atlas and keeps them: what is printed once on a sheet can then be drawn wherever it is wanted, by the same code. */
class Basket extends PicAtlas<string> {
  constructor(private readonly all: Map<string, Scrap>, private readonly prefix: string) {
    super();
  }
  override add(name: string, box: Box, draw: Draw | readonly Draw[]): void {
    this.all.set(this.prefix + name, { box, draw: typeof draw === 'function' ? [draw] : draw });
  }
}

export interface Stuck {
  /** Size, mirror, turn. */
  k?: number;
  flip?: boolean;
  rot?: number;
  /** Squeezed: height against width. */
  squash?: number;
  /** Nothing of it is drawn above this height, in its own units: takes a part off its hook. */
  cut?: number;
}

/**
 * The scrap box: every small picture of the game by name, to be cut out and stuck on a stamp.
 *
 * `part:goat` the parts of the garage; `f3_scream`, `fan:f3_calm` … people; `giant:ferry` the ten giants; `cat_sit`, `bird`, `parcel0` animals and
 * parcels; `fx:sack`, `fx:slice` what flies about; `bus:cab` the bus; everything else is from the moods of the street.
 *
 * Three of them exist only as sheets (bus, giants, what flies about): the print shop paints them, and `close` throws them away.
 */
export class ScrapBox {
  private readonly all = new Map<string, Scrap>();
  /** The people once more, for where they are small: a face costs by its pixels. */
  private readonly coarse = new Map<string, Scrap>();
  private readonly faces = new Map<string, HTMLCanvasElement>();
  private readonly sheets: HTMLCanvasElement[] = [];
  private readonly closing: () => void;

  constructor() {
    const { all } = this;
    paintMoods(new Basket(all, ''));
    paintCat(new Basket(all, ''));
    paintStreet(new Basket(all, 'dusk:'));
    paintSea(new Basket(all, 'sea:'));
    paintParcels(new Basket(all, ''), 1);
    for (const [prefix, theme] of [['', 'town'], ['sea:', 'sailors'], ['fan:', 'fans'], ['exam:', 'students'], ['bath:', 'bath'], ['shift:', 'workers'], ['desk:', 'clerks'], ['far:', 'travellers']] as const)
{
      orderFolk(new Basket(all, prefix), theme, FACE, FINE);
      orderFolk(new Basket(this.coarse, prefix), theme, FACE, COARSE);
    }
    for (const [id, { hang }] of Object.entries(PICTURES)) all.set(`part:${id}`, { box: HANG, draw: [hang] });
    all.set('part:parcel', { box: HANG, draw: [PARCEL.hang] });
    this.cut('bus:', paintBus(''));
    const fx = paintFx(new Map());
    this.cut('fx:', { canvas: fx.source.resource as HTMLCanvasElement, pics: fx.pic });
    this.cut('giant:', paintFarGiants(2));
    this.closing = () => fx.source.destroy();
  }

  private cut(prefix: string, { canvas, pics }: { canvas: HTMLCanvasElement; pics: Record<string, Pic> }): void {
    this.sheets.push(canvas);
    for (const [name, { box, uv }] of Object.entries(pics)) {
      const [x, y] = [uv[0] * canvas.width, uv[1] * canvas.height];
      this.all.set(prefix + name, { box, draw: [(p) => void p.g.drawImage(canvas, x, y, uv[2] * canvas.width - x, uv[3] * canvas.height - y, box[0], box[1], box[2] - box[0], box[3] - box[1])] });
    }
  }

  close(): void {
    this.closing();
    this.all.clear();
    this.coarse.clear();
    this.faces.clear();
    for (const c of this.sheets) c.width = c.height = 1;
  }
  get names(): string[] {
    return [...this.all.keys()];
  }
  box(name: string): Box {
    const s = this.all.get(name);
    if (!s) throw new Error(`No scrap called '${name}'`);
    return s.box;
  }

  /** Many of them are in many pictures: each is drawn once. */
  private face(name: string, fine: boolean): Draw {
    const { box, draw } = (fine ? this.all : this.coarse).get(name)!;
    const [w, h] = [box[2] - box[0], box[3] - box[1]];
    const key = `${name} ${fine}`;
    let c = this.faces.get(key);
    if (!c) {
      const scale = fine ? FINE : COARSE;
      c = document.createElement('canvas');
      [c.width, c.height] = [Math.ceil(w * scale), Math.ceil(h * scale)];
      const g = c.getContext('2d')!;
      g.scale(scale, scale);
      g.translate(-box[0], -box[1]);
      for (const d of draw) d(new Painter(g, scale));
      this.faces.set(key, c);
    }
    const { width, height } = c;
    return (p) => void p.g.drawImage(c, box[0], box[1], width / (fine ? FINE : COARSE), height / (fine ? FINE : COARSE));
  }

  /** Sticks it on with its origin at (x, y). */
  stick(p: Painter, name: string, x: number, y: number, o: Stuck = {}): void {
    const box = this.box(name);
    const { k = 1, flip = false, rot = 0, squash = 1, cut = box[1] } = o;
    const draw = this.coarse.has(name) ? [this.face(name, k * p.scale > 0.72)] : this.all.get(name)!.draw;
    const { g } = p;
    const Pen = p.constructor as new (g: CanvasRenderingContext2D, scale: number) => Painter;
    for (const d of draw) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.scale(flip ? -k : k, k * squash);
      g.beginPath();
      g.rect(box[0], cut, box[2] - box[0], box[3] - cut);
      g.clip();
      d(new Pen(g, p.scale * k));
      g.restore();
    }
  }
}
