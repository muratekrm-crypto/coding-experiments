import { Container, Graphics, Texture, type Renderer } from 'pixi.js';
import type { GameApp } from '../../engine/app.ts';
import { InkBatch, type Pic, PicAtlas, printShop, toned } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { CAST, PeopleView, restRing, type Look, type PersonDraw } from '../people.ts';
import { ell, Hand, poly, rrect } from '../street/kit.ts';
import { approachHole, lens, type Lens } from './approach.ts';
import { clamp01 } from './household.ts';

/** The hole in the skin of the belly: half its size and the radius of its corners. The place (0, 0) of all layers is its middle. */
export const HOLE = { w: 300, h: 190, r: 92 } as const;
/** From near to far, and how far behind the frame each lies. The world inside lies at 1. */
export const WINDOW_LAYERS = { frame: 0, glass: 0.035, curtain: 0.12, crowd: 0.26 } as const;
export type WindowLayer = keyof typeof WINDOW_LAYERS;

const CORAL = mix(TOMATO, PINK, 0.4);
const CHROME = mix(PAPER, TURQUOISE, 0.34);

function paint(at: PicAtlas<string>): void {
  const put = (name: string, box: readonly [number, number, number, number], draw: (o: Hand) => void, scale = 1): void =>
    at.add(name, box, (p) => {
      draw(new Hand(p, INK, 9));
      p.flecks(box[0], box[1], box[2] - box[0], box[3] - box[1], 0.4);
    }, scale);
  const { w, h, r } = HOLE;
  // Rubber, chrome with screws, and what a careful driver hangs over a window.
  put('frame', [-420, -330, 420, 330], (o) => {
    const ring = (d: number): number[] => rrect(-w - d, -h - d, (w + d) * 2, (h + d) * 2, r + d);
    o.block(ring(74), TOMATO, { shade: 0.5 });
    for (let i = 0; i < 46; i++) {
      // Thread, all the way round.
      const a = (i / 46) * 6.2832;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = 1 / Math.max(Math.abs(c) / (w + 56), Math.abs(s) / (h + 56));
      const q = Math.min(k, (w + 56) * 1.12);
      const [x, y] = [c * q, s * q];
      const [tx, ty] = Math.abs(c) / (w + 56) > Math.abs(s) / (h + 56) ? [0, 1] : [1, 0];
      if (Math.abs(x) > w - 30 && Math.abs(y) > h - 30) continue;
      o.line([x - tx * 11, y - ty * 11, x + tx * 11, y + ty * 11], 9, [1, 1]).line([x - tx * 10, y - ty * 10, x + tx * 10, y + ty * 10], 4.4, [1, 1], PAPER);
    }
    o.block(ring(40), CHROME, { shade: 0.5 }).p.line(ring(26), 5, { closed: true, press: 0.8, color: PAPER });
    for (const [x, y] of [[-w - 20, -60], [-w - 20, 60], [w + 20, -60], [w + 20, 60], [-150, -h - 20], [150, -h - 20], [-150, h + 20], [150, h + 20]] as const) o.block(ell(x, y, 10), mix(CHROME, INK, 0.12), { w: 5, shade: 0.3 }).line([x - 6, y - 5, x + 6, y + 5], 3.4, [1, 1]);
    o.hole(ring(8)).p.line(ring(8), 11, { closed: true });
    // "There is a lot of room inside": what every driver has always said, and what is true for once.
    o.board(-178, h + 24, 356, 66, SUNFLOWER, { w: 8, shade: 0.3, r: 8 }).text('İÇERİSİ GENİŞ', 0, h + 71, 46, 316, TOMATO, { shadow: 3 });
    // Against envy.
    o.line([w - 4, -h - 60, w + 10, -h - 4], 6, [1, 1]).block(ell(w + 14, -h + 26, 35, 35, 0, 16), TURQUOISE, { w: 8, shade: 0.4 }).flat(ell(w + 14, -h + 26, 22), PAPER).flat(ell(w + 14, -h + 26, 15), mix(TURQUOISE, PAPER, 0.4)).flat(ell(w + 14, -h + 26, 8), INK);
  }, 1.15);
  // One half of a sliding pane. Origin: the middle of the hole; it covers what is to the right of it.
  put('pane', [-20, -210, 330, 210], (o) => {
    o.line([0, -206, 0, 206], 24, [1, 1]).line([0, -206, 0, 206], 11, [1, 1], CHROME);
    o.block(rrect(10, -36, 22, 72, 8), TOMATO, { w: 6, shade: 0.3 });
  });
  put('shine', [-190, -210, 190, 210], (o) => {
    o.flat(poly(-170, 200, 10, -200, 90, -200, -90, 200), PAPER).flat(poly(-60, 200, 120, -200, 150, -200, -30, 200), PAPER);
  }, 0.6);
  // Somebody has had their hand on it, and somebody their nose.
  put('smear', [-90, -90, 90, 90], (o) => {
    o.flat(ell(0, 30, 38, 34), PAPER);
    for (const [x, y, a] of [[-44, -10, -0.7], [-24, -46, -0.25], [4, -54, 0.05], [30, -42, 0.35], [52, 6, 0.9]] as const) o.flat(ell(x, y, 12, 25, a), PAPER);
  }, 0.7);
  // Half a curtain. Origin: its upper outer corner.
  put('curtain', [-60, -30, 360, 470], (o) => {
    const cloth = [-40, 0, -40, 0, 336, 0, 336, 0, 330, 120, 340, 250, 322, 430, 322, 430, 250, 446, 180, 430, 110, 448, 40, 430, -40, 444, -40, 444];
    o.flat(cloth, SUNFLOWER, 0.6).within(cloth, () => {
      for (let i = 0; i < 7; i++) o.flat([-14 + i * 52, -10, 14 + i * 52, -10, 20 + i * 50, 230, 12 + i * 52, 470, -16 + i * 52, 470, -8 + i * 50, 230], CORAL);
      o.p.tone(cloth, toned(SUNFLOWER), (x) => 0.35 + 0.35 * Math.sin(x * 0.12), { slip: 0 });
    }).edge(cloth);
    for (let i = 0; i < 6; i++) o.line([30 + i * 52, 14, 24 + i * 52, 200, 32 + i * 52, 420], 5, [0.6, 0.4]);
  }, 0.9);
  // Pompoms over it, tooth by tooth.
  put('pelmet', [-420, -60, 420, 110], (o) => {
    for (let i = 0; i < 15; i++) {
      const x = -392 + i * 56;
      o.line([x, 40, x, 66], 5, [1, 1]).block(ell(x, 82, 19), [PINK, SUNFLOWER, PAPER][i % 3]!, { w: 6, shade: 0.45 });
    }
    const edge = [-416, -50, -416, -50, 416, -50, 416, -50, 416, 20];
    for (let i = 14; i >= 0; i--) edge.push(-392 + i * 56, 56, -420 + i * 56, 20);
    o.block(edge, TURQUOISE, { shade: 0.5 }).line([-410, -22, 410, -22], 11, [1, 1], PAPER);
  }, 0.9);
  // The place between two seats through which one squeezes.
  put('seat', [-340, -40, 340, 210], (o) => {
    o.block([-330, 220, -330, 220, -322, 40, -290, 4, 290, 4, 322, 40, 330, 220, 330, 220], TOMATO, { shade: 0.6 });
    for (let i = 0; i < 9; i++) {
      const x = -264 + i * 66;
      if (i % 3 === 0) o.line([x - 14, 96, x - 5, 82, x + 6, 104, x + 15, 90], 8, [0.8, 0.8], SUNFLOWER);
      else if (i % 3 === 1) o.flat(poly(x, 118, x + 14, 142, x - 14, 142), TURQUOISE);
      else o.flat(ell(x, 88, 9), PINK);
    }
    const lace = [-120, 4, -120, 4, 120, 4, 120, 4, 120, 62];
    for (let i = 7; i >= 0; i--) lace.push(-120 + (i + 0.5) * 30, 84, -120 + i * 30, 62);
    o.block(lace, PAPER, { w: 6, shade: 0.2 }).text('LÜTFEN', 0, 38, 25, 170, TOMATO).text('İLERLEYELİM', 0, 62, 21, 190, TOMATO);
  }, 0.8);
}

/** Who sits there and has to make room: place beside the middle, height, size. */
const FOLK = [['auntie', -190, 60, 92], ['uncle', 196, 66, 88], ['student', -60, 128, 58], ['granny', 92, 134, 62]] as const;

/**
 * The window one dives through. Four layers with air between them, all with the same middle, so that any camera can fly through:
 *
 *   const win = new DiveWindow(app);               // some time before
 *   root.addChild(outside, inside.view, win.view);
 *   win.update(dt, { t, x, y, size });             // t 0..1; (x, y), size: where on the screen the belly has its window at t = 0
 *   win.lead(inside, camera);                      // mask, scale, place and zoom of the world inside, to end exactly in `camera`
 *
 * Backwards it is the way out. Whoever wants another flight moves `layers` alone: `depth` = distance behind the frame (the world is
 * at 1), `lens(distance, depth)` = scale.
 */
export class DiveWindow {
  readonly view = new Container({ label: 'dive window' });
  /** The hole, on the screen: for the world inside. `lead` puts it on and takes it off. */
  readonly mask = new Graphics();
  private readonly clip = new Graphics();
  readonly layers: readonly { name: WindowLayer; view: Container; depth: number }[];
  /** Where the world inside has to be. */
  readonly world: Lens = { x: 960, y: 540, scale: 1, zoom: 1, hole: 1 };
  /** The hole is larger than the picture: no mask is needed any more. */
  through = false;
  private readonly batches: Record<WindowLayer, InkBatch>;
  private readonly folk = new PeopleView({ max: FOLK.length, boil: 0.6 });
  private readonly draws: PersonDraw[];
  private readonly pics: Record<string, Pic>;
  private readonly texture: Texture;
  private upload: Texture['source'] | null;
  private time = 0;

  constructor(
    private readonly app: GameApp,
    opts: { detail?: number; patient?: boolean } = {},
  ) {
    const was = printShop.patient;
    printShop.patient = opts.patient ?? false;
    const at = new PicAtlas<string>();
    try {
      paint(at);
      this.texture = Texture.from(at.print(1536, 1.1 * (opts.detail ?? 1)));
    } finally {
      printShop.patient = was;
    }
    this.texture.source.autoGenerateMipmaps = true;
    this.upload = opts.patient ? this.texture.source : null;
    this.pics = at.pics;
    const batch = (name: string): InkBatch => new InkBatch(this.texture.source, `window ${name}`);
    this.batches = { frame: batch('frame'), glass: batch('glass'), curtain: batch('curtain'), crowd: batch('crowd') };
    const names = Object.keys(WINDOW_LAYERS) as WindowLayer[];
    this.layers = names.map((name) => ({ name, depth: WINDOW_LAYERS[name], view: new Container({ label: `window ${name}`, children: name === 'crowd' ? [this.folk.view, this.batches.crowd.view] : [this.batches[name].view] }) }));
    // Glass, curtain and people are only seen through the hole; the frame goes over them.
    const behind = new Container({ label: 'behind the frame', children: [...this.layers].reverse().filter((l) => l.name !== 'frame').map((l) => l.view) });
    behind.mask = this.clip;
    this.view.addChild(behind, this.clip, this.layers[0]!.view, this.mask);
    this.draws = FOLK.map(([name, x, y, size], i) => {
      const look = { ...CAST[name], seed: 0.13 + i * 0.21 } as Look;
      return { pose: { id: 900 + i, x, y, vx: 0, vy: 0, tilt: 0, rest: size, ray: restRing(look, size), squeeze: 0, wall: 0 }, look, mood: 'calm', crowd: false, legs: 0, arms: 'hips' } as PersonDraw;
    });
  }
  work(ms = 3): boolean {
    if (!this.upload) return true;
    if (printShop.jobs.length > 0) printShop.work(ms);
    else {
      (this.app.renderer as Renderer & { texture: { initSource(s: unknown): void } }).texture.initSource(this.upload);
      this.upload = null;
    }
    return !this.upload;
  }
  get ready(): boolean {
    return !this.upload;
  }
  cost(): { draws: number; textureMB: number } {
    const { pixelWidth: w, pixelHeight: h } = this.texture.source;
    return { draws: 5, textureMB: Math.round((w * h * 4 * 4) / 3 / 1048576) };
  }

  /** `t` 0 = the belly's window as it is on the screen: middle (x, y), `size` = half its width / HOLE.w. 1 = one is inside. */
  update(dt: number, s: { t: number; x: number; y: number; size: number; wind?: number }): void {
    if (!this.ready) return;
    this.time += dt;
    const box = this.app.visible;
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const t = clamp01(s.t);
    const d = approachHole(t);
    const e = 1 - d / approachHole(0);
    const x = s.x + (middle.x - s.x) * e;
    const y = s.y + (middle.y - s.y) * e;
    let hole = 0;
    for (const { name, view, depth } of this.layers) {
      const k = lens(d, depth) * s.size;
      if (name === 'frame') hole = k;
      view.scale.set(k);
      view.position.set(x, y);
      // Gone past us: all of it is beside the picture.
      const gone = k * HOLE.w * 0.86 > box.width / 2 && k * HOLE.h * 0.86 > box.height / 2;
      view.visible = t < 1 && !gone && k < 40;
    }
    this.through = t >= 1 || (hole * (HOLE.w - 30) > box.width / 2 && hole * (HOLE.h - 30) > box.height / 2);
    this.view.visible = !this.through || this.layers.some((l) => l.view.visible);
    for (const g of [this.mask, this.clip]) {
      g.visible = !this.through || g === this.clip;
      const k = hole > 8 ? 8 : hole;
      g.clear().roundRect(x - (HOLE.w + 12) * k, y - (HOLE.h + 12) * k, (HOLE.w + 12) * 2 * k, (HOLE.h + 12) * 2 * k, (HOLE.r + 12) * k).fill(0xffffff);
    }
    // The picture of the world must always fill the hole: what the perspective takes away, its own camera gives back.
    const want = 1 / (1 + d);
const need = (p: number, from: number, long: number, half: number): number => Math.max(Math.min(p - from, half * hole), Math.min(from + long - p, half * hole)) / (long / 2);
    const scale = t >= 1 ? 1 : Math.max(want, need(x, box.x, box.width, HOLE.w + 14), need(y, box.y, box.height, HOLE.h + 14));
    Object.assign(this.world, { x, y, scale, zoom: want / scale, hole });
    this.draw(dt, clamp01((e - 0.35) / 0.45), s.wind ?? 0);
  }

  /** Put a world behind the window. `home` = its camera at the end of the flight. */
  lead(inside: { view: Container; camera: { x: number; y: number; zoom: number } }, home: { x: number; y: number; zoom: number }): void {
    const { x, y, scale, zoom } = this.world;
    const box = this.app.visible;
    inside.view.scale.set(scale);
    inside.view.position.set(x - (box.x + box.width / 2) * scale, y - (box.y + box.height / 2) * scale);
    inside.view.mask = this.through ? null : this.mask;
    Object.assign(inside.camera, { x: home.x, y: home.y, zoom: home.zoom * zoom });
  }

  private draw(dt: number, open: number, wind: number): void {
    const { batches: b, pics, time } = this;
    const ease = open * open * (3 - 2 * open);
    b.frame.begin();
    b.frame.pic(pics.frame!, { x: 0, y: 0 });
    b.frame.end(time);

    b.glass.begin();
    const slide = ease * 300;
    for (const k of [-1, 1]) {
      const x0 = k * (4 + slide);
      const x1 = k * (HOLE.w + 14 + slide);
      b.glass.area([x0, -204, x1, -204, x1, 204, x0, 204], mix(TURQUOISE, PAPER, 0.5), undefined, 0.2);
      b.glass.pic(pics.shine!, { x: k * (150 + slide), y: 0, sx: 0.86 }, 0.34);
      b.glass.pic(pics.pane!, { x: x0, y: 0, sx: k, sy: 1 });
    }
    b.glass.pic(pics.smear!, { x: -170 - slide, y: 70, rot: -0.3 }, 0.4);
    b.glass.end(time);

    b.curtain.begin();
    for (const k of [-1, 1]) {
      const pic = pics.curtain!;
      const shut = 1 - ease * 0.82;
      b.curtain.bent(pic, 7, 4, (px, py, o) => {
        const u = clamp01(py / 440);
        const blow = 12 * Math.sin(time * 2.1 + u * 4 + k) * u + wind * 60 * u * u - k * 90 * Math.sin(open * Math.PI) * u;
        o.x = k * (HOLE.w + 74 - (px + 40) * shut * (1 + 0.1 * u * ease)) + blow;
        o.y = -HOLE.h - 34 + py * (1 - 0.06 * ease * u);
      });
    }
    b.curtain.pic(pics.pelmet!, { x: 0, y: -HOLE.h - 26, rot: 0.006 * Math.sin(time * 1.7) });
    b.curtain.end(time);

    // They see you coming, and lean aside.
    FOLK.forEach(([, x, y], i) => {
      const { pose } = this.draws[i]!;
      const side = Math.sign(x);
      pose.x = x + side * ease * (i < 2 ? 190 : 240) + 4 * Math.sin(time * 1.3 + i * 2);
      pose.y = y + 60 + (i < 2 ? 0 : 40 * ease) + 3 * Math.sin(time * 1.7 + i);
      pose.tilt = side * 0.3 * ease;
      this.draws[i]!.mood = open > 0.08 ? (i % 2 ? 'shocked' : 'annoyed') : 'calm';
      this.draws[i]!.lookAt = { x: 0, y: -60 };
    });
    this.folk.update(this.draws, dt);
    b.crowd.begin();
    b.crowd.pic(pics.seat!, { x: 0, y: 176 + 90 * ease });
    b.crowd.end(time);
  }

  destroy(): void {
    for (const k in this.batches) this.batches[k as WindowLayer].destroy();
    this.folk.destroy();
    this.view.destroy({ children: true });
    this.texture.destroy(true);
  }
}
