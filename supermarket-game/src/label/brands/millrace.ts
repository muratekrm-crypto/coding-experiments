/**
 * Millrace, flour, sugar and grain. The wheel of the mill, made of arcs and larger than the bag, turning in its own water.
 * Bare cream paper and one colour for each kind; the name in small heavy letters as wide as the bag allows.
 * Inks: the colour of the kind, and its light half.
 */
import grotesk from '@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2?url';
import type { Ink } from '../../data/types';
import { column, smallMarks } from '../layout';
import type { Press } from '../press';
import { between, box, circle, polygon, type Dot } from '../shape';
import { face, measure } from '../type';
import type { Label, LabelBrand } from '../types';

const BLACK = face('Schibsted Grotesk', grotesk, 900);
const PLAIN = face('Schibsted Grotesk Plain', grotesk, 600);

export interface MillraceLabel extends Label {
  inks: readonly [kind: Ink, water: Ink];
  /** On brown card, where most kinds are too light for type. */
  ink: readonly [dark: Ink, second: Ink];
  /** The name as it is stacked. */
  lines: readonly string[];
}


export const brand: LabelBrand<MillraceLabel> = {
  id: 'millrace',
  faces: [BLACK, PLAIN],
  draw(press, { product, label, maker }) {
    const { area, paper } = press;
    const [kind, water] = label.inks;
    const { front, h } = area;
    const pad = front.w * 0.085;
    const k = front.w / 114;
    // The wheel stands behind the front and half in the water; its other half has gone round the corner.
    const hub = { x: front.x + front.w * 0.5, y: h * 0.665 };
    const r = front.w * 0.47;
    turning(press, kind, water, paper, hub.x, hub.y, r);
    const surface = h * 0.79;
    const swell = (phase: number, high: number) => (x: number) => surface + phase + high * Math.sin(((x + phase * 3) / front.w) * Math.PI * 4);
    press.fill(paper, between(0, area.w, swell(-2.2 * k, 2.6 * k), () => h));
    press.fill(water, between(0, area.w, swell(0, 2.6 * k), () => h));
    press.fill(paper, between(0, area.w, swell(9 * k, 2.2 * k), () => h));
    press.fill(kind, between(0, area.w, swell(11 * k, 2.2 * k), () => h));
    const widest = Math.max(...label.lines.map((line) => { const { left, right } = measure(press.ctx, line, BLACK, -0.045); return right - left; }));
    const size = Math.min((front.w - pad * 2) / widest, (h * 0.31) / label.lines.length / 0.86);
    const first = pad + h * 0.075 + size * 0.74;
    press.text(kind, maker, { face: BLACK, size: 11.5 * k, width: 56 * k, x: front.x + pad, y: pad + 9.4 * k, track: -0.02, role: 'brand' });
    press.text(kind, product.size, { face: BLACK, size: 11.5 * k, x: front.x + front.w - pad, y: pad + 9.4 * k, track: -0.02, align: 'right' });
    label.lines.forEach((line, i) => press.text(kind, line, { face: BLACK, size, x: front.x + pad, y: first + i * size * 0.84, track: -0.045, role: 'name' }));
    press.text(paper, label.aside, { face: PLAIN, size: 4.6 * k, x: front.x + pad, y: h - 5.4 * k, width: front.w - pad * 2 });
    const side = area.quiet[0];
    if (!side) return;
    press.fill(paper, box(side.x - 3, 9 * k, side.w + 6, h * 0.62, 3));
    press.stroke(kind, box(side.x - 3, 9 * k, side.w + 6, h * 0.62, 3), 1);
    press.text(kind, label.number, { face: BLACK, size: 13 * k, x: side.x + 1.5, y: 24 * k, track: -0.02 });
    column(press, kind, { x: side.x + 1.5, y: 30.5 * k, w: side.w - 3, h: h * 0.5 }, [label.contents, label.use], { face: PLAIN, size: 6.2 * k, leading: 1.14, gap: 0.6 });
    column(press, kind, { x: side.x + 1.5, y: 0, w: side.w - 3, h: 9 * k + h * 0.62 - 5 }, [`${maker}, at the weir, Upper Vennow.`], { face: PLAIN, size: 4.6 * k, foot: true });
    smallMarks(press, paper, side.x, h - 13 * k, 8.6 * k, product.id);
  },
  carton: {
    inks: ({ ink }) => ink,
    face: BLACK,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker, { face: BLACK, size: 40, width: 186, x: 0, y: 0, track: -0.03, role: 'brand' }),
    picture(press) {
      const [kind, water] = press.inks as [Ink, Ink];
      turning(press, kind, water, press.paper, 0, -4, 46);
      press.fill(press.paper, between(-54, 54, (x) => 21 + 2.6 * Math.sin(x / 9), () => 56));
      press.fill(water, between(-54, 54, (x) => 24 + 2.6 * Math.sin(x / 9), (x) => 33 + 2.6 * Math.sin(x / 9)));
      press.fill(kind, between(-54, 54, (x) => 39 + 2.6 * Math.sin(x / 9), (x) => 46 + 2.6 * Math.sin(x / 9)));
    },
  },
};

/** The wheel: twelve buckets that lean into the turn, a dark one and a light one in turn, in a ring. Nothing on it is straight. */
function turning(press: Press, kind: Ink, water: Ink, paper: Ink, x: number, y: number, r: number): void {
  const buckets = 14;
  const step = (Math.PI * 2) / buckets;
  press.fill(kind, circle(x, y, r));
  press.fill(paper, circle(x, y, r * 0.93));
  for (let i = 0; i < buckets; i++) {
    const edge = (wide: number) => Array.from({ length: 15 }, (_, k): Dot => {
      const t = k / 14;
      const at = i * step + 1.05 * t ** 1.4 + wide * step * (0.2 + 0.62 * t);
      const far = r * (0.25 + 0.625 * t);
      return [x + Math.cos(at) * far, y + Math.sin(at) * far];
    });
    press.fill(i % 2 ? water : kind, polygon([...edge(0), ...edge(1).toReversed()]));
  }
  press.fill(kind, circle(x, y, r * 0.17));
  press.fill(paper, circle(x, y, r * 0.06));
}
