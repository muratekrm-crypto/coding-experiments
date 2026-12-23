/** Where a label may be printed, laid out flat. All sizes in millimetres, x to the right, y down, origin at the top left of the picture. */
import { packages } from '../data';
import type { LabelArea, PackageId } from '../data/types';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Area {
  map: LabelArea['map'];
  w: number;
  h: number;
  /** What one sees from the front. On round things its outer edges already turn away: keep type out of the last tenth. */
  front: Box;
  /** Where every word stands that is to be read across the shop: the front, and on round things the 100 degrees in its middle, which do not turn away yet. */
  read: Box;
  /** The other parts: left and right of the front on round things, the right side of a box, nothing on a face. */
  sides: Box[];
  /** Where in them small print begins and ends, so that no crumbs of it show at the edges of a round package. */
  quiet: Box[];
  /** Height of the whole package, for sizes that depend on it. */
  tall: number;
}

/** Share of the way around that faces the viewer on a round package. */
const FRONT_OF_ROUND = 1 / 3;
const READ_OF_ROUND = 100 / 360;
/** Share that one still sees at a slant, at the outermost edges. */
const SEEN_OF_ROUND = 0.43;
/** Millimetres from the edges of the side of a box. */
const QUIET = 8;

export function areaOf(id: PackageId): Area {
  const { label, w: width, d: depth, h: height } = packages.get(id);
  // Whole tenths of a millimetre, so that sums of binary fractions do not leave hair lines.
  const mm = (metres: number) => Math.round(metres * 10_000) / 10;
  const w = mm(label.around);
  const h = mm(label.to - label.from);
  const strip = (x: number, wide: number): Box => ({ x, y: 0, w: wide, h });
  const area = { map: label.map, w, h, tall: mm(height) };
  if (label.map === 'face') return { ...area, front: strip(0, w), read: strip(0, w), sides: [], quiet: [] };
  if (label.map === 'panels') {
    const front = (w * width) / (width + depth);
    return { ...area, front: strip(0, front), read: strip(0, front), sides: [strip(front, w - front)], quiet: [strip(front + QUIET, w - front - QUIET * 2)] };
  }
  const third = w * FRONT_OF_ROUND;
  const hidden = (w * (1 - SEEN_OF_ROUND)) / 2;
  // The picture meets itself at the back: a gap there as well.
  const quiet = [strip(w * 0.05, hidden - w * 0.05), strip(w - hidden, hidden - w * 0.05)];
  const read = strip((w * (1 - READ_OF_ROUND)) / 2, w * READ_OF_ROUND);
  return { ...area, front: strip(third, third), read, sides: [strip(0, third), strip(third * 2, third)], quiet };
}

export function inset({ x, y, w, h }: Box, left: number, top = left, right = left, bottom = top): Box {
  return { x: x + left, y: y + top, w: w - left - right, h: h - top - bottom };
}

/** Whether `inner` lies in `outer`, give or take a tenth of a millimetre. */
export function contains(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x - 0.1 && inner.y >= outer.y - 0.1 &&
    inner.x + inner.w <= outer.x + outer.w + 0.1 && inner.y + inner.h <= outer.y + outer.h + 0.1
  );
}
