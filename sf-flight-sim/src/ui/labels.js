// Collision-aware label placement for the moving map (greedy, priority ordered).
//
// Each item: { id, x, y (anchor px), w, h (label box px), priority (higher first), r? (anchor radius) }.
// Tries candidate positions around the anchor (right, left, above, below, diagonals) and keeps the
// first that doesn't overlap an already placed label, a reserved box (player arrow, map controls)
// or the map edge. Items that don't fit are dropped (less important ones first, by construction).

const CANDIDATES = [
  [1, 0], // right
  [-1, 0], // left
  [0, -1], // above
  [0, 1], // below
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
];

/** Axis-aligned overlap test with padding. */
export function overlaps(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

/**
 * @param {Array<{id:any,x:number,y:number,w:number,h:number,priority?:number,r?:number}>} items
 * @param {{width:number,height:number,reserved?:Array<{x,y,w,h}>,pad?:number,gap?:number,avoidAnchors?:boolean}} opts
 * @returns {Array<{id, item, x, y, w, h, side:number}>} placed boxes (x,y = top-left)
 */
export function placeLabels(items, { width, height, reserved = [], pad = 2, gap = 4, avoidAnchors = true } = {}) {
  const sorted = [...items].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  const placed = [];
  const blockers = reserved.map((r) => ({ ...r }));
  // other items' anchor dots must stay visible too
  const anchors = avoidAnchors
    ? items.map((it) => {
        const r = it.r ?? 3;
        return { id: it.id, x: it.x - r, y: it.y - r, w: 2 * r, h: 2 * r };
      })
    : [];
  for (const it of sorted) {
    if (it.x < -it.w || it.y < -it.h || it.x > width + it.w || it.y > height + it.h) continue;
    const r = (it.r ?? 3) + gap;
    for (let k = -1; k < CANDIDATES.length; k++) {
      // the side used last frame is tried first so labels don't jump around while the map scrolls
      const c = k < 0 ? it.prefer : k;
      if (c == null || c < 0 || c >= CANDIDATES.length || (k >= 0 && c === it.prefer)) continue;
      const [dx, dy] = CANDIDATES[c];
      const x = dx > 0 ? it.x + r : dx < 0 ? it.x - r - it.w : it.x - it.w / 2;
      const y = dy > 0 ? it.y + r : dy < 0 ? it.y - r - it.h : it.y - it.h / 2;
      const box = { x, y, w: it.w, h: it.h };
      if (x < 1 || y < 1 || x + it.w > width - 1 || y + it.h > height - 1) continue;
      let hit = false;
      for (const p of placed) {
        if (overlaps(box, p, pad)) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (const a of anchors) {
          if (a.id !== it.id && overlaps(box, a, 0)) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const b of blockers) {
          if (overlaps(box, b, pad)) {
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;
      placed.push({ id: it.id, item: it, ...box, side: c });
      break;
    }
  }
  return placed;
}
