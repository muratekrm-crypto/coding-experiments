import { CanvasSource, type TextureSource } from 'pixi.js';
import { strips } from '../../engine/strips.ts';
import { MY_STOP } from '../../core/data/stops.ts';
import { TITLE } from '../../core/data/text.ts';
import { CITY_ROAD, CITY_SHOUT, CREDITS, CREDITS_NONE, END_SKIP, END_TALK, LAST_WORDS } from '../../core/data/text4.ts';
import { ell, PicAtlas, printShop, rrect, type Painter, type Pic } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { CARDS, JOURNEY, type Journey, type RaftId } from './cards.ts';
import { HOMES } from './homes.ts';

const WOOD = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.2);
const CREAM = mix(PAPER, SUNFLOWER, 0.16);
const DEEP = mix(TURQUOISE, INK, 0.45);
const TEXT = 'Tabela Text';
const MORE = CITY_ROAD.million.toUpperCase();
const NAME = TITLE.toUpperCase();

/** Everything that is said, by its words. */
export const SAID = [LAST_WORDS.empty[0]!, LAST_WORDS.empty[1]!, LAST_WORDS.walk[0]!, LAST_WORDS.queue[0]!, LAST_WORDS.over[0]!, END_TALK.half, END_TALK.mind, END_TALK.flood, END_TALK.wrong, ...END_TALK.polite] as const;

let probe: CanvasRenderingContext2D | null = null;
export function widthOf(s: string, size: number, font = 'Tabela Display'): number {
  probe ??= document.createElement('canvas').getContext('2d')!;
  probe.font = `400 ${size}px "${font}"`;
  return probe.measureText(s).width;
}
/** The largest size up to `most` at which the words are no wider than `w`. */
const fit = (s: string, most: number, w: number, font?: string): number => Math.min(most, (most * w) / widthOf(s, most, font));

/** A bubble whose tail ends at its origin. `lean` -1 = it hangs to the left of the mouth. */
function bubble(at: PicAtlas<string>, name: string, text: string, o: { size?: number; lean?: number; color?: number; font?: string; up?: number; /** A smaller line under it. */ sub?: string } = {}): void {
  const { size = 34, lean = 1, color = PAPER, font = TEXT, up = 40, sub } = o;
  const small = size * 0.52;
  const w = Math.max(widthOf(text, size, font), sub ? widthOf(sub, small, TEXT) : 0) + size * 1.7;
  const h = size * (sub ? 2.9 : 2.1);
  const cx = lean * w * 0.3;
  const cy = -up - h / 2;
  at.add(name, [cx - w / 2 - 16, cy - h / 2 - 16, cx + w / 2 + 18, 8], (p) => {
    const s: number[] = [];
    const n = 24;
    const from = Math.atan2(-cy * w, -cx * h);
    for (let i = 0; i < n; i++) {
      const a = from + ((i + 0.5) / n) * Math.PI * 2;
      const [c, q] = [Math.cos(a), Math.sin(a)];
      s.push(cx + Math.sign(c) * Math.abs(c) ** 0.62 * (w / 2), cy + Math.sign(q) * Math.abs(q) ** 0.62 * (h / 2));
    }
    const [ax, ay, bx, by] = [s.at(-2)!, s.at(-1)!, s[0]!, s[1]!];
    s.push(ax, ay, ax * 0.5 + 4, ay * 0.5, 0, 0, 0, 0, bx * 0.5, by * 0.5, bx, by);
    p.solid(s, color, size * 0.18, { shade: 0.3 }).text(text, cx, cy + size * (sub ? 0.08 : 0.34), size, INK, { font });
    if (sub) p.text(sub, cx, cy + size * 0.8, small, INK, { font: TEXT });
  });
}

const SAY_SIZE = 38;
export interface Art {
  source: TextureSource;
  pics: Record<string, Pic>;
}

/** Orders a sheet; call `work` until it says true, then the picture is on the GPU. */
export class Sheet implements Art {
  readonly source: CanvasSource;
  readonly pics: Record<string, Pic>;
  private jobs: (() => void)[];

  constructor(fill: (at: PicAtlas<string>) => void, width: number, scale: number) {
    const at = new PicAtlas<string>();
    fill(at);
    const { made, jobs } = printShop.apart(() => at.print(width, scale));
    this.pics = at.pics;
    this.jobs = jobs;
    this.source = new CanvasSource({ resource: made, resolution: 1, scaleMode: 'linear', autoGenerateMipmaps: true });
    this.jobs.push(...strips(this.source));
  }
  /** Paint for so many milliseconds, but at least one thing. True = all is painted. */
  work(ms: number): boolean {
    if (this.jobs.length === 0) return true;
    const till = performance.now() + ms;
    do this.jobs.shift()!(); while (this.jobs.length > 0 && performance.now() < till);
    return this.jobs.length === 0;
  }
  get left(): number {
    return this.jobs.length;
  }
}

/** The leaf of the cab's door as `bus/art.ts` paints it, hinge at x = 0. */
const LEAF = [-190, -204, -190, -204, 6, -180, 6, -180, -4, 40, -4, 40, -190, 46, -190, 46];
export const HINGE = { x: 194, y: 0 };

/** What the ending needs before the credits, and after them. */
export function propSheet(): Sheet {
  return new Sheet((at) => {
    at.add('leaf', [-206, -220, 20, 62], (p) => {
      p.solid(LEAF, TOMATO, 8, { shade: 0.7 });
      p.fill([-190, -204, -190, -204, 6, -182, 5, -160, 5, -160, -190, -178, -190, -178], PAPER, { under: null });
      p.solid(rrect(-172, -150, 46, 15, 6), PAPER, 4, { shade: 0.4, slip: 0.5 });
      const leaf = [-92, -52, -118, -66, -130, -96, -130, -96, -102, -86, -90, -62];
      for (const s of [leaf, leaf.map((v, i) => (i % 2 ? v : -176 - v))]) p.fill(s, mix(TURQUOISE, PAPER, 0.15), { under: null }).line(s, 3.4, { closed: true });
      p.line([-88, -40, -89, -100], 5.5, { ends: [0.6, 0.8] });
      const tulip = [-88, -96, -108, -108, -112, -138, -100, -126, -88, -146, -76, -126, -64, -138, -68, -108];
      p.fill(tulip, PAPER, { under: null }).line(tulip, 5.5, { closed: true });
    });
    at.add('dark', [-206, -220, 20, 62], (p) => {
      p.solid(LEAF, mix(TURQUOISE, INK, 0.7), 8, { shade: 0.3 });
      // The step, and what is left on the seat.
      p.solid([-186, 18, -186, 18, -8, 16, -8, 16, -8, 40, -8, 40, -186, 42, -186, 42], WOOD, 5).solid(rrect(-170, -112, 96, 24, 10), TOMATO, 6);
    });
    const w = widthOf(CITY_SHOUT.million, 260);
    at.add('million', [-w / 2 - 60, -240, w / 2 + 70, 60], (p) => {
      p.text(CITY_SHOUT.million, 0, 0, 260, SUNFLOWER, { shadow: 16, outline: 14, slip: 1 });
    });
    SAID.forEach((s) => bubble(at, `say:${s}`, s, { size: SAY_SIZE }));
    SAID.forEach((s) => bubble(at, `yas:${s}`, s, { size: SAY_SIZE, lean: -1 }));
    // On these three syllables everything turns. Whoever has never sat in such a bus has to know what they mean.
    bubble(at, 'voice', MY_STOP, { size: 66, up: 40, color: SUNFLOWER, sub: END_TALK.voice });
    at.add('skip', [-6, -40, widthOf(END_SKIP, 34, TEXT) + 12, 16], (p) => void p.text(END_SKIP, 0, 0, 34, PAPER, { font: TEXT, align: 'left', outline: 5 }));
    // The sign at the last stop, on its post: it asks what it has asked all along.
    const m = widthOf(MORE, 92) / 2 + 54;
    at.add('more', [-m - 14, -96, m + 18, 84], (p) => {
      p.solid(rrect(-m, -80, m * 2, 150, 22), TOMATO, 10, { shade: 0.5 }).line(rrect(-m + 14, -66, m * 2 - 28, 122, 14), 4, { closed: true, color: PAPER });
      p.text(MORE, 0, 26, 92, SUNFLOWER, { shadow: 6, outline: 5, slip: 0.6 });
    });
    at.add('post', [-18, -10, 18, 410], (p) => void p.solid(rrect(-9, 0, 18, 400, 5), mix(INK, PAPER, 0.35), 6));
  }, 2048, 1.1);
}

// ------------------------------------------------------------------------------------------------------------- the credits

/** A picture that rides on the flood, about the middle of its keel. `seats`: where the feet of those on it are, x and y. */
export interface Raft {
  pic: string;
  half: number;
  seats: readonly (readonly [number, number])[];
  /** Carried on poles by people below, so high above their feet. */
  poles?: number;
  /** Bends in the wind. */
  cloth?: boolean;
  /** Up to where it hides those who sit in it. */
  behind?: boolean;
}

/** What stands on a card: `count` = the large line is a number, and `line` stands below it. */
interface Text {
  top: string;
  line: string;
  count: boolean;
}

const BIG = 62;
const SMALL = 31;

/** Small words above, large ones below, both no wider than `w`. */
function words(p: Painter, c: Text, big: string, w: number, y: number, ink: { top: number; big: number }, o: { shadow?: number; outline?: number } = {}): void {
  p.text(c.top, 0, y - 34, fit(c.top, SMALL, w, TEXT), ink.top, { font: TEXT });
  p.text(big, 0, y + 28, fit(big, BIG, w), ink.big, { slip: 0.5, ...o });
  if (c.count) p.text(c.line, 0, y + 62, fit(c.line, 27, w, TEXT), ink.top, { font: TEXT });
}

const DRAW: Readonly<Record<RaftId, (at: PicAtlas<string>, name: string, c: Text, big: string) => Raft>> = {
  plank: (at, name, c, big) => {
    const half = Math.max(210, Math.min(420, Math.max(widthOf(big, BIG), widthOf(c.top, SMALL, TEXT)) / 2 + 46));
    at.add(name, [-half - 16, -150, half + 18, 18], (p) => {
      p.solid([-half, -136, -half, -136, 0, -142, half, -134, half, -134, half - 8, 0, half - 8, 0, 0, 6, -half + 6, 2, -half + 6, 2], CREAM, 9, { shade: 0.35 });
      p.line([-half + 20, -92, -half * 0.3, -95], 3, { color: WOOD, ends: [0.3, 0.2] }).line([half * 0.2, -14, half - 26, -12], 3, { color: WOOD, ends: [0.2, 0.3] });
      for (const [x, y] of [[-half + 22, -114], [half - 24, -112], [-half + 24, -18], [half - 26, -20]] as const) p.fill(ell(x, y, 5), INK, { under: null });
      words(p, c, big, half * 2 - 70, -62, { top: INK, big: TOMATO }, { shadow: 4, outline: 3 });
    });
    return { pic: name, half, seats: [[-half * 0.45, -138], [half * 0.45, -138]], poles: 96 };
  },
  banner: (at, name, c, big) => {
    const half = Math.max(300, Math.min(560, widthOf(big, 78) / 2 + 60));
    at.add(name, [-half - 16, -190, half + 16, 24], (p) => {
      const s = [-half, -172, -half, -172, -half * 0.4, -166, half * 0.4, -176, half, -170, half, -170, half - 4, 4, half - 4, 4, half * 0.4, -4, -half * 0.4, 8, -half + 4, 0, -half + 4, 0];
      p.solid(s, PAPER, 9, { shade: 0.3 }).line([-half + 18, -152, half - 18, -152], 4, { color: TOMATO }).line([-half + 18, -18, half - 18, -16], 4, { color: TOMATO });
      p.text(c.top, 0, -108, fit(c.top, 34, half * 1.7, TEXT), INK, { font: TEXT }).text(big, 0, -44, fit(big, 74, half * 2 - 80), DEEP, { shadow: 3, slip: 0.5 });
    });
    return { pic: name, half, seats: [[-half + 60, -168], [half - 60, -168]], poles: 118, cloth: true };
  },
  plate: (at, name, c, big) => {
    const half = Math.max(230, Math.min(400, Math.max(widthOf(big, 86), widthOf(c.line, 27, TEXT), widthOf(c.top, SMALL, TEXT)) / 2 + 74));
    at.add(name, [-half - 16, -196, half + 18, 18], (p) => {
      p.solid(rrect(-half, -180, half * 2, 184, 18), PAPER, 11, { shade: 0.25 });
      p.fill(rrect(-half + 6, -174, 42, 172, 10), TURQUOISE, { under: null }).solid(ell(-half + 27, -30, 9), SUNFLOWER, 3, { shade: 0 });
      for (const x of [-half * 0.5, half * 0.6]) p.solid(ell(x, -168, 5), mix(PAPER, INK, 0.3), 3, { shade: 0 });
      p.g.save();
      p.g.translate(24, 0);
      p.text(c.top, 0, -134, fit(c.top, SMALL, half * 2 - 100, TEXT), INK, { font: TEXT }).text(big, 0, -56, fit(big, 86, half * 2 - 100), INK, { slip: 0.4 });
      p.text(c.line, 0, -20, fit(c.line, 27, half * 2 - 100, TEXT), TOMATO, { font: TEXT });
      p.g.restore();
    });
    return { pic: name, half, seats: [[0, -180], [half * 0.5, -180]], poles: 112 };
  },
  boat: (at, name, c, big) => {
    const half = Math.max(290, Math.min(430, Math.max(widthOf(big, BIG), widthOf(c.top, SMALL, TEXT)) / 2 + 92));
    at.add(name, [-half - 60, -200, half + 50, 26], (p) => {
      const s = [-half - 36, -178, -half - 36, -178, -half * 0.5, -152, half * 0.5, -150, half + 30, -164, half + 30, -164, half - 4, -44, half - 60, 6, half - 60, 6, 0, 12, -half + 66, 4, -half + 66, 4, -half + 8, -70];
      p.solid(s, TURQUOISE, 10, { shade: 0.6 });
      p.line([-half - 18, -150, -half * 0.5, -130, half * 0.5, -128, half + 16, -142], 13, { color: SUNFLOWER, ends: [0.6, 0.6] });
      p.fill(ell(-half + 26, -92, 17, 13), PAPER, { under: null }).line(ell(-half + 26, -92, 17, 13), 4, { closed: true }).fill(ell(-half + 21, -90, 7), INK, { under: null });
      words(p, c, big, half * 2 - 150, -52, { top: PAPER, big: PAPER }, { shadow: 4, outline: 4 });
    });
    return { pic: name, half, seats: [[-half * 0.35, -118], [half * 0.4, -118], [half * 0.02, -118]], behind: true };
  },
  tub: (at, name, c, big) => {
    const half = Math.max(250, Math.min(400, Math.max(widthOf(big, BIG), widthOf(c.top, SMALL, TEXT)) / 2 + 64));
    at.add(name, [-half - 40, -200, half + 40, 40], (p) => {
      for (const x of [-half + 70, half - 70]) p.solid([x - 26, -6, x + 26, -6, x + 14, 26, x - 12, 26], SUNFLOWER, 7);
      const s = [-half - 16, -164, -half - 16, -164, half + 16, -164, half + 16, -164, half - 14, -50, half - 74, 4, 0, 10, -half + 74, 4, -half + 14, -50];
      p.solid(s, PAPER, 10, { shade: 0.45, toneColor: mix(PAPER, TURQUOISE, 0.6) }).solid(rrect(-half - 28, -180, half * 2 + 56, 26, 13), PAPER, 9, { shade: 0.2 });
      words(p, c, big, half * 2 - 90, -66, { top: INK, big: DEEP }, { shadow: 3 });
    });
    return { pic: name, half, seats: [[-half * 0.3, -122], [half * 0.4, -122]], behind: true };
  },
  carpet: (at, name, c, big) => {
    const half = Math.max(270, Math.min(430, Math.max(widthOf(big, BIG), widthOf(c.top, SMALL, TEXT)) / 2 + 82));
    at.add(name, [-half - 50, -160, half + 50, 26], (p) => {
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) p.line([s * half, -134 + i * 19, s * (half + 34), -130 + i * 19 + (i % 2) * 5], 6, { color: SUNFLOWER, ends: [1, 0.3] });
      p.solid(rrect(-half, -142, half * 2, 148, 6), TOMATO, 10, { shade: 0.4 }).line(rrect(-half + 16, -127, half * 2 - 32, 118, 4), 7, { closed: true, color: SUNFLOWER }).line(rrect(-half + 27, -116, half * 2 - 54, 96, 4), 3, { closed: true, color: PAPER });
      words(p, c, big, half * 2 - 110, -64, { top: PAPER, big: PAPER }, { shadow: 4, outline: 3 });
    });
    return { pic: name, half, seats: [[-half * 0.4, -140], [half * 0.4, -140]], cloth: true };
  },
  board: (at, name, c, big) => {
    const half = Math.max(240, Math.min(410, Math.max(widthOf(big, BIG), widthOf(c.top, SMALL, TEXT)) / 2 + 56));
    at.add(name, [-half - 18, -188, half + 20, 20], (p) => {
      p.solid(rrect(-half, -172, half * 2, 178, 8), WOOD, 9).solid(rrect(-half + 16, -156, half * 2 - 32, 146, 4), DEEP, 6, { shade: 0.3 });
      words(p, c, big, half * 2 - 70, -72, { top: PAPER, big: SUNFLOWER });
      p.solid(rrect(half - 96, -14, 44, 11, 4), PAPER, 4, { shade: 0 });
    });
    return { pic: name, half, seats: [[-half * 0.4, -174], [half * 0.45, -174]], poles: 88 };
  },
};

export const TITLE_HALF = 640;
/**
 * One sheet with all cards; `numbers` are those of the player, ready to print. It is ordered long before it is needed, and the journey goes on:
 * `fill` paints the cards with numbers once more, with those of now.
 */
export function creditSheet(numbers: Journey): { sheet: Sheet; rafts: Raft[]; title: Raft; fill: (now: Journey) => void } {
  let rafts: Raft[] = [];
  const cards: ((now: Journey) => void)[] = [];
  const sheet = new Sheet((at) => {
    rafts = CARDS.map(({ id, on }) => {
      const [top, line] = CREDITS[id];
      if (!JOURNEY.includes(id)) return DRAW[on](at, id, { top, line, count: false }, line);
      const paint = (to: Pick<PicAtlas<string>, 'add'>, n: Journey): Raft => {
        const big = n[id as Exclude<keyof Journey, 'best'>];
        const said = big === '0' && id in CREDITS_NONE ? CREDITS_NONE[id as keyof typeof CREDITS_NONE] : id === 'pffts' ? (n.best ?? line) : line;
        return DRAW[on](to as PicAtlas<string>, id, { top, line: said, count: true }, big);
      };
      return paint({
        add: (name, box, draw) => at.add(name, box, (p) => {
          const place = p.g.getTransform();
          (draw as (p: Painter) => void)(p);
          cards.push((now) => paint({
            add: (_name, [x0, , x1], again) => {
              p.g.save();
              p.g.setTransform(place);
              // The card keeps the size it was ordered with.
              p.g.scale(Math.min(1, (box[2] - box[0]) / (x1 - x0)), 1);
              (again as (p: Painter) => void)(p);
              p.g.restore();
            },
          }, now));
        }),
      }, numbers);
    });
    at.add('title', [-TITLE_HALF - 20, -290, TITLE_HALF + 20, 30], (p) => {
      const w = TITLE_HALF;
      p.solid([-w, -262, -w, -262, -w * 0.4, -254, w * 0.4, -268, w, -260, w, -260, w - 6, 6, w - 6, 6, w * 0.4, -6, -w * 0.4, 12, -w + 6, 0, -w + 6, 0], PAPER, 11, { shade: 0.3 });
      p.text(NAME, 0, -84, fit(NAME, 170, w * 2 - 90), TOMATO, { shadow: 9, outline: 7, slip: 1 });
    });
    at.add('pole', [-12, -20, 12, 220], (p) => void p.solid(rrect(-6, -12, 12, 224, 4), WOOD, 5, { shade: 0.3 }));
    // Somebody is home.
    const dark = mix(WOOD, INK, 0.55);
    for (const who of ['plain', 'curtain', 'head', 'cat', 'plant'] as const) at.add(`lit:${who}`, [-46, -54, 46, 54], (p) => {
      const pane = [-35, -42, -35, -42, 35, -42, 35, -42, 35, 42, 35, 42, -35, 42, -35, 42];
      p.fill(pane, SUNFLOWER, { under: null });
      if (who === 'curtain') for (const s of [-1, 1]) p.fill([s * 34, -41, s * 34, -41, s * 4, -41, s * 4, -41, s * 14, -4, s * 24, 41, s * 24, 41, s * 34, 41, s * 34, 41], TOMATO, { under: null });
      if (who === 'head') p.fill([-24, 42, -24, 42, -20, 20, -8, 14, -16, 0, -10, -16, 4, -20, 16, -10, 16, 4, 8, 14, 20, 20, 25, 42, 25, 42], dark, { under: null });
      if (who === 'cat') p.fill([-14, 42, -14, 42, -16, 20, -12, 4, -14, -14, -14, -14, -4, -6, 6, -6, 15, -14, 15, -14, 14, 6, 16, 24, 14, 42, 14, 42], dark, { under: null }).line([13, 38, 27, 30, 24, 14], 6, { color: dark, ends: [1, 0.6] });
      if (who === 'plant') p.fill([-14, 42, -14, 42, -17, 24, -17, 24, 17, 24, 17, 24, 14, 42, 14, 42], TOMATO, { under: null }).line([0, 24, -3, 4, -20, -10], 6, { color: DEEP, ends: [1, 0.3] }).line([0, 24, 4, 0, 18, -16], 6, { color: DEEP, ends: [1, 0.3] }).line([0, 24, 1, 2, 0, -24], 6, { color: DEEP, ends: [1, 0.3] });
      p.line(pane, 9, { closed: true, press: 0 }).line(pane, 3, { closed: true, press: 0, color: PAPER });
    });
    // For the board of the garage: a frame for a photograph, and what is known about it.
    at.add('photo', [-210, -166, 214, 172], (p) => {
      p.solid([-196, -152, -196, -152, 194, -150, 194, -150, 197, 152, 197, 152, -194, 154, -194, 154], PAPER, 9, { shade: 0.3 });
      p.fill([-174, -132, -174, -132, 174, -130, 174, -130, 175, 128, 175, 128, -173, 130, -173, 130], SUNFLOWER, { under: null }).fill([-173, 74, -173, 74, -60, 66, 60, 78, 175, 70, 175, 70, 175, 128, 175, 128, -173, 130, -173, 130], mix(PINK, PAPER, 0.3), { under: null });
      for (const x of [-170, 170]) p.solid(ell(x, -140, 10), TOMATO, 4, { shade: 0 });
    });
    for (const h of HOMES) at.add(`home:${h.id}`, [-200, -118, 206, 124], (p) => {
      p.solid([-184, -100, -184, -100, 186, -104, 186, -104, 184, 102, 184, 102, -186, 106, -186, 106], CREAM, 8, { shade: 0.3 }).solid(ell(0, -92, 10), TURQUOISE, 4, { shade: 0 });
      const n = h.people.toLocaleString('en-US');
      p.text(h.name, 0, -36, fit(h.name, 46, 330), INK, { slip: 0.4 }).text(n, 0, 38, fit(n, 78, 330), TOMATO, { shadow: 4, outline: 3 }).text(END_TALK.home, 0, 82, 34, INK, { font: TEXT });
    });
  }, 2048, 0.84);
  const fill = (now: Journey): void => {
    for (const card of cards) card(now);
    sheet.source.update();
  };
  return { sheet, rafts, fill, title: { pic: 'title', half: TITLE_HALF, seats: [[-TITLE_HALF + 80, -256], [TITLE_HALF - 80, -256]], poles: 130, cloth: true } };
}
