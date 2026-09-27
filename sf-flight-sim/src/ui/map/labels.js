// Collision-aware map label placement (pure, unit-tested).
//
// Greedy in priority order: each label tries candidate positions around its anchor point
// (right, left, above, below, then the diagonals) and takes the first one that is fully inside the
// bounds and overlaps neither an already placed label, nor a reserved rectangle (player arrow,
// buttons), nor any OTHER item's anchor dot. Labels that don't fit are dropped — never clipped.

/** @typedef {{x0:number, y0:number, x1:number, y1:number}} Rect */

const CANDIDATES = [
  // [dx, dy] multipliers: label box origin = anchor + offset; see offsetFor()
  'right',
  'left',
  'top',
  'bottom',
  'topRight',
  'bottomRight',
  'topLeft',
  'bottomLeft',
];

function offsetFor(side, w, h, gap) {
  switch (side) {
    case 'right':
      return [gap, -h / 2];
    case 'left':
      return [-gap - w, -h / 2];
    case 'top':
      return [-w / 2, -gap - h];
    case 'bottom':
      return [-w / 2, gap];
    case 'topRight':
      return [gap * 0.7, -gap * 0.7 - h];
    case 'bottomRight':
      return [gap * 0.7, gap * 0.7];
    case 'topLeft':
      return [-gap * 0.7 - w, -gap * 0.7 - h];
    default:
      return [-gap * 0.7 - w, gap * 0.7];
  }
}

export const overlaps = (a, b, pad = 0) =>
  a.x0 < b.x1 + pad && a.x1 + pad > b.x0 && a.y0 < b.y1 + pad && a.y1 + pad > b.y0;

/**
 * @param {{x:number, y:number, w:number, h:number, priority?:number, r?:number, id?:any}[]} items
 *        anchor (x, y) in screen px, label size w × h, dot radius r
 * @param {Rect} bounds labels must lie fully inside
 * @param {Rect[]} [reserved] areas labels must avoid
 * @param {{gap?:number, pad?:number, maxLabels?:number}} [opts]
 * @returns {{item:object, x0:number, y0:number, x1:number, y1:number, side:string}[]}
 */
export function placeLabels(items, bounds, reserved = [], opts = {}) {
  const gap = opts.gap ?? 5;
  const pad = opts.pad ?? 2;
  const maxLabels = opts.maxLabels ?? Infinity;
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (b.item.priority ?? 0) - (a.item.priority ?? 0) || a.index - b.index);

  // every anchor dot is an obstacle for the other items' labels
  const dots = items.map((it) => {
    const r = (it.r ?? 3) + 1;
    return { x0: it.x - r, y0: it.y - r, x1: it.x + r, y1: it.y + r, owner: it };
  });

  const placed = [];
  for (const { item } of order) {
    if (placed.length >= maxLabels) break;
    const g = gap + (item.r ?? 3);
    for (const side of CANDIDATES) {
      const [ox, oy] = offsetFor(side, item.w, item.h, g);
      const rect = { x0: item.x + ox, y0: item.y + oy, x1: item.x + ox + item.w, y1: item.y + oy + item.h };
      if (rect.x0 < bounds.x0 || rect.y0 < bounds.y0 || rect.x1 > bounds.x1 || rect.y1 > bounds.y1) continue;
      let ok = true;
      for (let i = 0; ok && i < placed.length; i++) if (overlaps(rect, placed[i], pad)) ok = false;
      for (let i = 0; ok && i < reserved.length; i++) if (overlaps(rect, reserved[i], pad)) ok = false;
      for (let i = 0; ok && i < dots.length; i++) if (dots[i].owner !== item && overlaps(rect, dots[i], 0)) ok = false;
      if (ok) {
        placed.push({ ...rect, item, side });
        break;
      }
    }
  }
  return placed;
}
