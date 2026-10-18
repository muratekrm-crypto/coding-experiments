// Allocation-free GPU attribute helpers for the per-frame ambient hot paths.
//
// Why not update ranges: three's BufferAttribute.addUpdateRange() pushes a NEW { start, count }
// object per call, and after every upload the renderer runs `updateRanges.length = 0`, which frees
// the array's backing store — so even re-pushing one cached range object re-allocates the backing
// store (~80 B) per attribute per frame (≈ 7 KB/frame over the ~60 dynamic ambient attributes),
// and the renderer's range merge allocates a sort comparator on top. With an EMPTY range list the
// renderer uploads the whole (small, capacity-sized) array with one bufferSubData and allocates
// nothing. The ambient dynamic buffers are tiny (≤ ~55 KB each), so the full upload is cheaper
// than the garbage.

/**
 * Flags `attr` for upload this frame (the whole array; `count` documents the live prefix only).
 * @param {import('three').BufferAttribute} attr
 * @param {number} [count] live elements (items × itemSize) — informational
 */
export function markRange(attr, count) { // eslint-disable-line no-unused-vars
  if (attr.updateRanges.length !== 0) attr.updateRanges.length = 0;
  attr.needsUpdate = true;
}
