// Allocation-free GPU attribute helpers for the per-frame ambient hot paths.
//
// three's BufferAttribute.addUpdateRange() pushes a NEW { start, count } object on every call; at
// ~50 dynamic attributes per frame that is steady garbage. markRange() keeps ONE range object per
// attribute and re-pushes it (the renderer clears the list after each upload).

const RANGES = new WeakMap();

/**
 * Flags elements [0, count) of `attr` for upload (count in array elements, i.e. items × itemSize).
 * @param {import('three').BufferAttribute} attr
 * @param {number} count
 */
export function markRange(attr, count) {
  let r = RANGES.get(attr);
  if (r === undefined) {
    r = { start: 0, count: 0 };
    RANGES.set(attr, r);
  }
  r.start = 0;
  r.count = count;
  const list = attr.updateRanges;
  list.length = 0;
  list.push(r);
  attr.needsUpdate = true;
}
