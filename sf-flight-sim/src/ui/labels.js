// Collision-aware label placement for the moving map (greedy, priority ordered).
//
// Each item: { id, x, y (anchor px), w, h (label box px), priority (higher first), r? (anchor radius) }.
// Tries candidate positions around the anchor (right, left, above, below, diagonals) and keeps the
// first that doesn't overlap an already placed label, a reserved box (player arrow, map controls)
// or the map edge. Items that don't fit are dropped (less important ones first, by construction).
//
// The map redraws this 15–30× a second, so the work arrays and result boxes are pooled: the returned
// array and its objects are reused by the next call (copy what you need to keep).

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

// pooled scratch state (no allocation per call once warmed up)
const SORTED = [];
const ANCHORS = [];
const PLACED = [];
const POOL = [];
const box = { x: 0, y: 0, w: 0, h: 0 };

function anchorAt(i) {
  let a = ANCHORS[i];
  if (!a) ANCHORS.push((a = { id: null, x: 0, y: 0, w: 0, h: 0 }));
  return a;
}

function placedAt(i) {
  let p = POOL[i];
  if (!p) POOL.push((p = { id: null, item: null, x: 0, y: 0, w: 0, h: 0, side: 0 }));
  return p;
}

/**
 * @param {Array<{id:any,x:number,y:number,w:number,h:number,priority?:number,r?:number,prefer?:number}>} items
 * @param {{width:number,height:number,reserved?:Array<{x,y,w,h}>,pad?:number,gap?:number,avoidAnchors?:boolean}} opts
 * @returns {Array<{id, item, x, y, w, h, side:number}>} placed boxes (x,y = top-left) — reused by the next call
 */
export function placeLabels(items, { width, height, reserved = [], pad = 2, gap = 4, avoidAnchors = true } = {}) {
  // priority order, highest first (stable insertion sort: n is small, no temporary arrays)
  SORTED.length = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const p = it.priority ?? 0;
    let j = SORTED.length;
    SORTED.push(it);
    while (j > 0 && (SORTED[j - 1].priority ?? 0) < p) {
      SORTED[j] = SORTED[j - 1];
      j--;
    }
    SORTED[j] = it;
  }
  // other items' anchor dots must stay visible too
  const nA = avoidAnchors ? items.length : 0;
  for (let i = 0; i < nA; i++) {
    const it = items[i];
    const r = it.r ?? 3;
    const a = anchorAt(i);
    a.id = it.id;
    a.x = it.x - r;
    a.y = it.y - r;
    a.w = 2 * r;
    a.h = 2 * r;
  }
  PLACED.length = 0;
  for (let s = 0; s < SORTED.length; s++) {
    const it = SORTED[s];
    if (it.x < -it.w || it.y < -it.h || it.x > width + it.w || it.y > height + it.h) continue;
    const r = (it.r ?? 3) + gap;
    for (let k = -1; k < CANDIDATES.length; k++) {
      // the side used last frame is tried first so labels don't jump around while the map scrolls
      const c = k < 0 ? it.prefer : k;
      if (c == null || c < 0 || c >= CANDIDATES.length || (k >= 0 && c === it.prefer)) continue;
      const dx = CANDIDATES[c][0];
      const dy = CANDIDATES[c][1];
      box.x = dx > 0 ? it.x + r : dx < 0 ? it.x - r - it.w : it.x - it.w / 2;
      box.y = dy > 0 ? it.y + r : dy < 0 ? it.y - r - it.h : it.y - it.h / 2;
      box.w = it.w;
      box.h = it.h;
      if (box.x < 1 || box.y < 1 || box.x + it.w > width - 1 || box.y + it.h > height - 1) continue;
      let hit = false;
      for (let i = 0; !hit && i < PLACED.length; i++) hit = overlaps(box, PLACED[i], pad);
      for (let i = 0; !hit && i < nA; i++) hit = ANCHORS[i].id !== it.id && overlaps(box, ANCHORS[i], 0);
      for (let i = 0; !hit && i < reserved.length; i++) hit = overlaps(box, reserved[i], pad);
      if (hit) continue;
      const p = placedAt(PLACED.length);
      p.id = it.id;
      p.item = it;
      p.x = box.x;
      p.y = box.y;
      p.w = box.w;
      p.h = box.h;
      p.side = c;
      PLACED.push(p);
      break;
    }
  }
  return PLACED;
}
