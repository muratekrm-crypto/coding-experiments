/** Counts of the same shop before and after an hour of play. */

/** Megabytes of script that may come and go: logs with an end, pictures kept for next time. */
const HEAP = { share: 0.12, atLeast: 6 };
/** Things of the page that the interface keeps for the next slip. */
const SLACK = { nodes: 60, listeners: 10, programs: 0, geometries: 0, textures: 0, textureMB: 0.5 };

/** What has grown, in words. Fewer than before is no fault. */
export function growthOf(before, after) {
  return Object.entries(after).flatMap(([key, now]) => {
    const was = before[key];
    const limit = key === 'heapMB' ? Math.max(HEAP.atLeast, was * HEAP.share) : SLACK[key];
    return now - was > limit ? [`${key} grow while one plays: ${was} before, ${now} after, with the same shop loaded`] : [];
  });
}
