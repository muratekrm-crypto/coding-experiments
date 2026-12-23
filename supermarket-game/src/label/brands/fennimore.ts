/**
 * Fennimore, tea. Upright stripes in teal and gold, a cup as wide as the box with the name in it, and whatever rises
 * from the cup makes the stripes give way: the sun, smoke, two leaves and a bud. The handle goes round the corner.
 * Inks: teal, gold, and the colour of the tea.
 */
import dm from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-italic.woff2?url';
import type { Ink } from '../../data/types';
import type { Box } from '../area';
import { column, smallMarks } from '../layout';
import type { Press } from '../press';
import { box, brush, circle, polygon, svg, type Dot } from '../shape';
import { face } from '../type';
import type { Label, LabelBrand } from '../types';

const ITALIC = face('DM Serif Display Italic', dm);

export interface FennimoreLabel extends Label {
  inks: readonly [teal: Ink, gold: Ink, tea: Ink];
  lines: readonly [string, string];
  stripes: keyof typeof fields;
}

const MAKER = 'Custom House Quay, Ternsea.';
const PERIOD = 15;
/** The cup stands on the table; its rim is here. */
const RIM = 49;
const TABLE = 90;
/** Of the cup, and of what rises from it. */
const CUP = 72;
const MIDDLE = 88;

const bell = (t: number) => Math.exp(-t * t);

/** Where a stripe that belongs at x runs at height y. All of them are back in their places at the top edge. */
const fields = {
  sun: (x: number, y: number) => part(x, 34 * bell((y - 44) / 21)),
  leaf: (x: number, y: number) => part(x, 36 * bell((y - 38) / 17)),
  smoke: (x: number, y: number) => {
    const rise = Math.min(1, Math.max(0, y / 16)) * Math.min(1, Math.max(0, (RIM + 40 - y) / 40));
    return x + rise * (8 * Math.sin(y / 7.4 + x / 58) + 1.6 * Math.sin(y / 3.3 + x / 13));
  },
};

/** Pushes the stripes apart around the middle of the front, `gap` to each side; those further away move less. */
function part(x: number, gap: number): number {
  const far = x - MIDDLE;
  const reach = 74;
  if (Math.abs(far) >= reach) return x;
  return MIDDLE + Math.sign(far || 1) * (gap + (Math.abs(far) * (reach - gap)) / reach);
}

function stripe(from: number, to: number, height: number, field: (x: number, y: number) => number): Path2D {
  const steps = 60;
  const side = (x: number) => Array.from({ length: steps + 1 }, (_, i): Dot => [field(x, (i / steps) * height), (i / steps) * height]);
  return polygon([...side(from), ...side(to).toReversed()]);
}

export const brand: LabelBrand<FennimoreLabel> = {
  id: 'fennimore',
  faces: [ITALIC],
  draw(press, { product, label, maker }) {
    const { area, paper } = press;
    const [teal, gold, tea] = label.inks;
    const field = fields[label.stripes];
    // Smoke is a colour of its own; everything else rises in front of teal.
    const wide = label.stripes === 'smoke' ? tea : teal;
    for (let x = -PERIOD; x < area.w + PERIOD; x += PERIOD) {
      press.fill(wide, stripe(x + 3.2, x + 11.8, area.h, field));
      press.fill(gold, stripe(x + 14, x + 16, area.h, field));
    }
    if (label.stripes === 'sun') press.fill(tea, circle(MIDDLE, 44, 29));
    if (label.stripes === 'leaf') twig(press, tea, paper);
    cup(press, label.inks);
    label.lines.forEach((line, i) => press.text(teal, line, { face: ITALIC, size: 25.2, x: CUP, y: 71.6 + i * 18.4, align: 'middle', role: 'name' }));
    press.text(paper, maker, { face: ITALIC, size: 13.5, width: 66, x: 8, y: 106, role: 'brand' });
    press.text(paper, product.size, { face: ITALIC, size: 9, x: 142, y: 106, align: 'right' });
    if (area.quiet[0]) card(press, area.quiet[0], label, product.id);
  },
  carton: {
    inks: ({ inks: [, , tea] }) => ['cocoa', tea],
    face: ITALIC,
    name: ({ lines }) => lines,
    sign: (press, ink, maker) => press.text(ink, maker, { face: ITALIC, size: 42, width: 186, x: 0, y: 0, role: 'brand' }),
    picture(press, { label }) {
      const [dark, tea] = press.inks as [Ink, Ink];
      if (label.stripes === 'sun') press.fill(tea, circle(-6, -8, 27));
      else if (label.stripes === 'leaf') press.move({ x: -6 - MIDDLE, y: -58 }, () => twig(press, tea, press.paper));
      else for (const x of [-32, -15, 2, 19]) press.fill(tea, brush([[x, -4], [x + 8, -18], [x - 5, -34], [x + 5, -52]], (t) => 4.2 * Math.sin(Math.PI * t ** 0.8) + 0.3));
      press.stroke(dark, svg('M34 7 H42 C56 7 56 28 40 28 H26'), 8, 'butt');
      press.fill(press.paper, box(-50, -8, 100, 5));
      press.fill(dark, svg('M-48 -4 H36 C36 22 24 41 6 41 H-18 C-36 41 -48 22 -48 -4 Z'));
      press.fill(dark, box(-50, 45, 100, 5));
    },
  },
};

/** The side of the box: a card with instructions beside the handle, marks on the table. */
function card(press: Press, side: Box, { inks: [teal, gold], ...label }: FennimoreLabel, id: string): void {
  const { paper } = press;
  const x = side.x + 18;
  press.fill(teal, box(x, 6.5, 53.5, 77));
  press.fill(paper, box(x + 2, 8.5, 49.5, 73));
  press.stroke(gold, box(x + 4, 10.5, 45.5, 69), 0.9);
  press.text(teal, label.number, { face: ITALIC, size: 12, x: x + 7, y: 22.4 });
  column(press, teal, { x: x + 7, y: 27.4, w: 40, h: 50 }, [label.contents, label.use, label.aside], { face: ITALIC, size: 5.2, gap: 0.46 });
  smallMarks(press, paper, side.x, 92.8, 8.6, id);
  press.text(paper, MAKER, { face: ITALIC, size: 5, x: side.x, y: 106.4 });
}

/** Two leaves and a bud: what a picker takes. */
function twig(press: Press, leaf: Ink, vein: Ink): void {
  press.move({ x: MIDDLE, y: 62 }, () => {
    for (const side of [-1, 1]) {
      press.move({ scale: [side, 1], turn: side * 0.86 }, () => {
        press.fill(leaf, svg('M0 0 C-17 -10 -21 -33 1 -58 C19 -36 17 -12 0 0 Z'));
        press.stroke(vein, svg('M0 -4 C-2 -18 -1 -32 1 -46 M-1 -16 L-9 -24 M-1 -28 L-8 -36 M-1 -18 L8 -27 M0 -30 L7 -38'), 1.2);
      });
    }
    press.fill(leaf, svg('M0 0 C-8 -18 -7 -38 1 -54 C8 -38 8 -18 0 0 Z'));
    press.stroke(vein, svg('M0 -8 C-1 -20 0 -30 1 -42'), 1.2);
  });
}

function cup(press: Press, [teal, gold]: FennimoreLabel['inks']): void {
  const { paper, area } = press;
  press.fill(teal, box(0, TABLE, area.w, area.h));
  const bowl = 'M6 49 H138 C138 78 121 99 96 99 H48 C23 99 6 78 6 49 Z';
  // The handle starts on the front and comes round the corner.
  press.stroke(teal, svg('M133 58 H151 C171 58 171 85 149 85 H121'), 13, 'butt');
  press.stroke(paper, svg('M133 58 H151 C171 58 171 85 149 85 H121'), 8, 'butt');
  press.stroke(teal, svg(bowl), 5);
  press.fill(paper, svg(bowl));
  press.stroke(gold, svg('M10.5 53 H133.5 C132 76 117 94.6 95 94.6 H49 C27 94.6 12 76 10.5 53 Z'), 1.3);
}
