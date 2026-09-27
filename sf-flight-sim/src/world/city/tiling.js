// Tile grid for the city meshes. Buildings are bucketed by centroid into square tiles; 4×4 tiles
// form a "super tile" = one build job → one tall-building mesh + sixteen small-building meshes
// (small ones are culled beyond ~2 km, so they need the finer granularity).

export const TILE_SIZE = 625; // m
export const SUPER = 4; // tiles per super tile side

/** Tall buildings stay visible across the whole map; small ones are culled by distance. */
export function isTall(height, area) {
  return height >= 22 || (area >= 3000 && height >= 8);
}

/**
 * Grid over `bounds` ({minX, maxX, minZ, maxZ}), snapped to whole super tiles.
 */
export function createTileGrid(bounds, tileSize = TILE_SIZE, group = SUPER) {
  const superSize = tileSize * group;
  const minX = Math.floor(bounds.minX / superSize) * superSize;
  const minZ = Math.floor(bounds.minZ / superSize) * superSize;
  const sx = Math.max(1, Math.ceil((bounds.maxX - minX) / superSize));
  const sz = Math.max(1, Math.ceil((bounds.maxZ - minZ) / superSize));
  const grid = {
    minX,
    minZ,
    tileSize,
    superSize,
    group,
    sx,
    sz,
    superCount: sx * sz,
    /** super tile index of a point (clamped to the grid) */
    superOf(x, z) {
      let ix = Math.floor((x - minX) / superSize);
      let iz = Math.floor((z - minZ) / superSize);
      ix = ix < 0 ? 0 : ix >= sx ? sx - 1 : ix;
      iz = iz < 0 ? 0 : iz >= sz ? sz - 1 : iz;
      return iz * sx + ix;
    },
    /** sub-tile (0 … group²-1) of a point inside super tile s */
    subOf(s, x, z) {
      const b = grid.superBounds(s);
      let ix = Math.floor((x - b.minX) / tileSize);
      let iz = Math.floor((z - b.minZ) / tileSize);
      ix = ix < 0 ? 0 : ix >= group ? group - 1 : ix;
      iz = iz < 0 ? 0 : iz >= group ? group - 1 : iz;
      return iz * group + ix;
    },
    superBounds(s, out = {}) {
      const ix = s % sx;
      const iz = Math.floor(s / sx);
      out.minX = minX + ix * superSize;
      out.minZ = minZ + iz * superSize;
      out.maxX = out.minX + superSize;
      out.maxZ = out.minZ + superSize;
      return out;
    },
    subBounds(s, sub, out = {}) {
      const b = grid.superBounds(s);
      out.minX = b.minX + (sub % group) * tileSize;
      out.minZ = b.minZ + Math.floor(sub / group) * tileSize;
      out.maxX = out.minX + tileSize;
      out.maxZ = out.minZ + tileSize;
      return out;
    },
    superCenter(s, out = {}) {
      const b = grid.superBounds(s);
      out.x = (b.minX + b.maxX) / 2;
      out.z = (b.minZ + b.maxZ) / 2;
      return out;
    },
  };
  return grid;
}

/** Horizontal distance from (x, z) to an axis-aligned box (0 inside). */
export function distToBox(x, z, b) {
  const dx = x < b.minX ? b.minX - x : x > b.maxX ? x - b.maxX : 0;
  const dz = z < b.minZ ? b.minZ - z : z > b.maxZ ? z - b.maxZ : 0;
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Buckets items 0..count-1 by key (CSR). keyOf(i) returns a bucket index or -1 to skip.
 * @returns {{start: Uint32Array, items: Uint32Array}} bucket k = items[start[k] … start[k+1])
 */
export function bucketize(count, nBuckets, keyOf) {
  const keys = new Int32Array(count);
  const start = new Uint32Array(nBuckets + 1);
  for (let i = 0; i < count; i++) {
    const k = keyOf(i);
    keys[i] = k;
    if (k >= 0) start[k + 1]++;
  }
  for (let k = 0; k < nBuckets; k++) start[k + 1] += start[k];
  const items = new Uint32Array(start[nBuckets]);
  const fill = start.slice(0, nBuckets);
  for (let i = 0; i < count; i++) {
    const k = keys[i];
    if (k >= 0) items[fill[k]++] = i;
  }
  return { start, items };
}
