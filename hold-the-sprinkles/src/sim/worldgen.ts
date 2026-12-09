// The seeded donut. Everything here is a pure function of the seed and the
// generator tables in content/zones.ts: sprinkle masks whose grand total is
// exactly 31,415,926, the zone of every tile, the protected last sprinkle,
// popping-candy veins and where the finds are hidden.
//
// Nothing in this file may use engine-dependent floating point (see dmath.ts).

import { ZONES, WORLD_GEN } from '../content/zones.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { TAU, dcos, dsin, wrapPi } from './dmath.ts';
import {
  CELLS,
  DENSITY,
  DU,
  DV,
  GU,
  GU_MASK,
  GU_SHIFT,
  GV,
  R_MAJOR,
  R_TUBE,
  ROW_AREA,
  ROW_RING,
  ROW_V,
  TILES,
  TOTAL_SPRINKLES,
  TU,
  TU_SHIFT,
  V_MAX,
  slotHash,
  slotRoll,
  slotU,
  slotV,
  tileCenterU,
  tileCenterV,
  tileOfCell,
  variantOfRoll,
} from './geom.ts';
import { hash2, hash3, popcount16, rngFloat, rngInt, rngSeed, unit } from './hash.ts';

/** Bump when the algorithm below changes what a seed produces. Saves record it. */
export const WORLD_GEN_VERSION = 1;

export interface FindPlacement {
  /** Index into the FINDS content table; the Hair is the last index. */
  index: number;
  cell: number;
  zone: number;
}

export interface World {
  seed: number;
  /** Starting mask of every cell (16 slots). */
  orig: Uint16Array;
  /** Zone (1..10) of every tile. */
  tileZone: Uint8Array;
  /** Starting sprinkle count of every tile, not counting the protected last sprinkle. */
  tileStart: Uint16Array;
  /** Starting sprinkle count per zone (index 1..10), not counting the last sprinkle. */
  zoneStart: Float64Array;
  /** Number of tiles per zone (index 1..10). */
  zoneTileCount: Int32Array;
  /** Tiles sorted by zone then by distance from the Pass; zoneTileOffset[z] is where zone z starts. */
  tilesByZone: Int32Array;
  zoneTileOffset: Int32Array;
  /** Warped distance of every tile from the Pass, metres. */
  tileDist: Float32Array;
  /** The protected last sprinkle. */
  lastCell: number;
  lastSlot: number;
  /** Bitmap, one bit per cell: this cell holds a piece of popping candy. */
  candy: Uint8Array;
  veinCount: number;
  veinCells: number;
  /** Hidden objects. The last entry is the Hair. */
  finds: FindPlacement[];
  /** Per tile: bitmask of finds whose cover (3 x 3 cells) touches this tile. */
  tileFinds: Uint32Array;
}

// ---------------------------------------------------------------------------
// Mask patterns: for each count 0..16, 1024 masks with exactly that many bits.

const PATTERNS = 1024;
const MASK_TABLE = new Uint16Array(17 * PATTERNS);
{
  const rng = new Uint32Array(4);
  rngSeed(rng, 0x51e55ed);
  const order = new Uint8Array(16);
  for (let c = 0; c <= 16; c++) {
    for (let p = 0; p < PATTERNS; p++) {
      for (let i = 0; i < 16; i++) order[i] = i;
      let m = 0;
      for (let i = 0; i < c; i++) {
        const k = i + rngInt(rng, 16 - i);
        const t = order[i];
        order[i] = order[k];
        order[k] = t;
        m |= 1 << order[i];
      }
      MASK_TABLE[c * PATTERNS + p] = m;
    }
  }
}

function valueNoise(seed: number, x: number, y: number, periodX: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const xa = ((x0 % periodX) + periodX) % periodX;
  const xb = (xa + 1) % periodX;
  const a = unit(hash3(seed, xa, y0));
  const b = unit(hash3(seed, xb, y0));
  const c = unit(hash3(seed, xa, y0 + 1));
  const d = unit(hash3(seed, xb, y0 + 1));
  const top = a + (b - a) * sx;
  const bot = c + (d - c) * sx;
  return top + (bot - top) * sy;
}

/** Walking distance from the Pass (u = 0, v = 0) to (u, v) along the straight line in (u, v). */
export function distFromPass(u: number, v: number): number {
  const du = wrapPi(u);
  const rv = R_TUBE * v;
  let d = 0;
  for (let k = 0; k < 8; k++) {
    const ring = R_MAJOR + R_TUBE * dsin((v * (k + 0.5)) / 8);
    const a = ring * du;
    d += Math.sqrt(a * a + rv * rv);
  }
  return d / 8;
}

export function generateWorld(seed: number): World {
  seed = seed >>> 0;
  const orig = new Uint16Array(CELLS);
  const tileStart = new Uint16Array(TILES);
  const pad2 = WORLD_GEN.padRadius * WORLD_GEN.padRadius;

  // --- masks ---------------------------------------------------------------
  let total = 0;
  const maskSeed = hash2(seed, 0x6d61736b);
  for (let j = 0; j < GV; j++) {
    const lambda = DENSITY * ROW_AREA[j];
    const base = Math.floor(lambda);
    const frac16 = Math.floor((lambda - base) * 65536);
    const rowBase = j << GU_SHIFT;
    const dy = R_TUBE * ROW_V[j];
    const nearPass = dy * dy < pad2 * 4;
    const ring = ROW_RING[j];
    for (let i = 0; i < GU; i++) {
      const cell = rowBase | i;
      const h = hash2(maskSeed, cell);
      let count = base + ((h & 0xffff) < frac16 ? 1 : 0);
      if (nearPass) {
        const dx = ring * wrapPi((i + 0.5) * DU);
        if (dx * dx + dy * dy < pad2) count = 0;
      }
      orig[cell] = MASK_TABLE[count * PATTERNS + ((h >>> 16) & (PATTERNS - 1))];
      total += count;
    }
  }

  // --- make the grand total exact -------------------------------------------
  const fixSeed = hash2(seed, 0x66697874);
  let diff = TOTAL_SPRINKLES - total;
  for (let k = 0; diff !== 0; k++) {
    const cell = hash2(fixSeed, k) % CELLS;
    const m = orig[cell];
    const n = popcount16(m);
    if (n === 0) continue; // the Pass pad stays clean
    if (diff > 0 && n < 16) {
      let s = hash2(fixSeed ^ 0x5a5a, k) & 15;
      while (m & (1 << s)) s = (s + 1) & 15;
      orig[cell] = m | (1 << s);
      diff--;
    } else if (diff < 0 && n > 2) {
      let s = hash2(fixSeed ^ 0x5a5a, k) & 15;
      while (!(m & (1 << s))) s = (s + 1) & 15;
      orig[cell] = m & ~(1 << s);
      diff++;
    }
  }

  for (let cell = 0; cell < CELLS; cell++) tileStart[tileOfCell(cell)] += popcount16(orig[cell]);

  // --- zones ---------------------------------------------------------------
  const tileDist = new Float32Array(TILES);
  const order = new Int32Array(TILES);
  const zoneSeedA = hash2(seed, 0x7a6f6e41);
  const zoneSeedB = hash2(seed, 0x7a6f6e42);
  const NEAR_PERIOD = 171;
  for (let t = 0; t < TILES; t++) {
    const ti = t & (TU - 1);
    const tj = t >>> TU_SHIFT;
    const d = distFromPass(tileCenterU(t), tileCenterV(t));
    const n1 = valueNoise(zoneSeedA, (ti * NEAR_PERIOD) / TU, (tj * NEAR_PERIOD) / TU, NEAR_PERIOD) * 2 - 1;
    const n2 = valueNoise(zoneSeedB, ti / 32, tj / 32, TU / 32) * 2 - 1;
    const far = Math.min(WORLD_GEN.zoneNoiseFarCap, WORLD_GEN.zoneNoiseFar * d);
    tileDist[t] = d + WORLD_GEN.zoneNoiseNear * n1 * Math.min(1, d / 6) + far * n2;
    order[t] = t;
  }
  order.sort((a, b) => tileDist[a] - tileDist[b] || a - b);

  const tileZone = new Uint8Array(TILES);
  const zoneStart = new Float64Array(ZONES.length + 1);
  const zoneTileCount = new Int32Array(ZONES.length + 1);
  const zoneTileOffset = new Int32Array(ZONES.length + 2);
  {
    let z = 1;
    let cum = 0;
    let target = ZONES[0].share * TOTAL_SPRINKLES;
    for (let k = 0; k < TILES; k++) {
      const t = order[k];
      const n = tileStart[t];
      while (z < ZONES.length && cum + n * 0.5 >= target) {
        z++;
        target += ZONES[z - 1].share * TOTAL_SPRINKLES;
        zoneTileOffset[z] = k;
      }
      tileZone[t] = z;
      zoneTileCount[z]++;
      cum += n;
    }
    zoneTileOffset[1] = 0;
    zoneTileOffset[ZONES.length + 1] = TILES;
  }

  // --- the last sprinkle ------------------------------------------------------
  const lu = (WORLD_GEN.lastSprinkleDist * dcos(WORLD_GEN.lastSprinkleHeading)) / R_MAJOR;
  const lv = (WORLD_GEN.lastSprinkleDist * dsin(WORLD_GEN.lastSprinkleHeading)) / R_TUBE;
  let lastCell = -1;
  let lastSlot = -1;
  {
    const ci = Math.floor(lu / DU);
    const cj = Math.floor((lv + V_MAX) / DV);
    const redVariants = TOPPINGS[ZONES[0].topping].variants.length;
    let best = 1e9;
    let bestAny = 1e9;
    let anyCell = -1;
    let anySlot = -1;
    for (let dj = -4; dj <= 4; dj++) {
      for (let di = -4; di <= 4; di++) {
        const cell = ((cj + dj) << GU_SHIFT) | ((ci + di + GU) & GU_MASK);
        const m = orig[cell];
        for (let s = 0; s < 16; s++) {
          if (!(m & (1 << s))) continue;
          const h = slotHash(cell, s);
          const du = wrapPi(slotU(cell, s, h) - lu) * R_MAJOR;
          const dv = (slotV(cell, s, h) - lv) * R_TUBE;
          const d2 = du * du + dv * dv;
          if (d2 < bestAny) {
            bestAny = d2;
            anyCell = cell;
            anySlot = s;
          }
          if (variantOfRoll(slotRoll(h), redVariants) === 0 && d2 < best) {
            best = d2;
            lastCell = cell;
            lastSlot = s;
          }
        }
      }
    }
    if (lastCell < 0) {
      lastCell = anyCell;
      lastSlot = anySlot;
    }
  }
  tileStart[tileOfCell(lastCell)] -= 1;
  for (let t = 0; t < TILES; t++) zoneStart[tileZone[t]] += tileStart[t];

  // --- popping candy -----------------------------------------------------------
  const candy = new Uint8Array(CELLS >> 3);
  let veinCount = 0;
  let veinCells = 0;
  {
    const rng = new Uint32Array(4);
    rngSeed(rng, hash2(seed, 0x63616e64));
    const blast = WORLD_GEN.candyBlastCells * 2 + 1;
    for (let z = WORLD_GEN.candyFirstZone; z <= ZONES.length; z++) {
      const len = WORLD_GEN.candyLen[z];
      const perVein = blast * 7.5 * len + blast * blast * 7.5;
      const n = Math.max(2, Math.round((WORLD_GEN.candyAreaShare * zoneStart[z]) / perVein));
      const off = zoneTileOffset[z];
      const cnt = zoneTileCount[z];
      for (let k = 0; k < n; k++) {
        const t = order[off + rngInt(rng, cnt)];
        let x = (t & (TU - 1)) * 8 + rngInt(rng, 8);
        let y = (t >>> TU_SHIFT) * 8 + rngInt(rng, 8);
        let th = rngFloat(rng) * TAU;
        const steps = Math.round(len * (0.8 + 0.4 * rngFloat(rng)));
        let made = 0;
        for (let s = 0; s < steps; s++) {
          const ci = ((Math.round(x) % GU) + GU) % GU;
          const cj = Math.round(y);
          if (cj < 3 || cj > GV - 4) break;
          const cell = (cj << GU_SHIFT) | ci;
          if (tileZone[tileOfCell(cell)] < WORLD_GEN.candyFirstZone) break;
          if (orig[cell] !== 0 && !(candy[cell >> 3] & (1 << (cell & 7)))) {
            candy[cell >> 3] |= 1 << (cell & 7);
            veinCells++;
            made++;
          }
          th += (rngFloat(rng) - 0.5) * 0.7;
          x += dcos(th);
          y += dsin(th);
        }
        if (made > 0) veinCount++;
      }
    }
  }

  // --- finds -------------------------------------------------------------------
  const finds: FindPlacement[] = [];
  const tileFinds = new Uint32Array(TILES);
  {
    const rng = new Uint32Array(4);
    rngSeed(rng, hash2(seed, 0x66696e64));
    const placedU: number[] = [];
    const placedV: number[] = [];
    const place = (zone: number, index: number): void => {
      const off = zoneTileOffset[zone];
      const cnt = zoneTileCount[zone];
      let spacing = zone <= 2 ? WORLD_GEN.findMinSpacingSmallZones : WORLD_GEN.findMinSpacing;
      for (let attempt = 0; ; attempt++) {
        if (attempt > 0 && attempt % 200 === 0) spacing *= 0.7;
        const t = order[off + rngInt(rng, cnt)];
        const ci = (t & (TU - 1)) * 8 + rngInt(rng, 8);
        const cj = (t >>> TU_SHIFT) * 8 + rngInt(rng, 8);
        if (cj < 2 || cj > GV - 3) continue;
        const cell = (cj << GU_SHIFT) | ci;
        const u = (ci + 0.5) * DU;
        const v = ROW_V[cj];
        if (distFromPass(u, v) < WORLD_GEN.findMinFromPass) continue;
        // the whole 3 x 3 cover must lie in this zone, so a find is never half behind a certificate
        let ok = true;
        for (let dj = -1; dj <= 1 && ok; dj++) {
          for (let di = -1; di <= 1; di++) {
            const c2 = ((cj + dj) << GU_SHIFT) | ((ci + di + GU) & GU_MASK);
            if (tileZone[tileOfCell(c2)] !== zone || c2 === lastCell) {
              ok = false;
              break;
            }
          }
        }
        if (!ok) continue;
        for (let p = 0; p < placedU.length; p++) {
          const dx = ROW_RING[cj] * wrapPi(u - placedU[p]);
          const dy = R_TUBE * (v - placedV[p]);
          if (dx * dx + dy * dy < spacing * spacing) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        placedU.push(u);
        placedV.push(v);
        finds.push({ index, cell, zone });
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const c2 = ((cj + dj) << GU_SHIFT) | ((ci + di + GU) & GU_MASK);
            tileFinds[tileOfCell(c2)] |= 1 << (finds.length - 1);
          }
        }
        return;
      }
    };
    let index = 0;
    for (let z = 1; z <= ZONES.length; z++) {
      for (let k = 0; k < WORLD_GEN.findsPerZone[z]; k++) place(z, index++);
    }
    // The Hair: somewhere in zones 6..9.
    place(6 + rngInt(rng, 4), index);
  }

  return {
    seed,
    orig,
    tileZone,
    tileStart,
    zoneStart,
    zoneTileCount,
    tilesByZone: order,
    zoneTileOffset,
    tileDist,
    lastCell,
    lastSlot,
    candy,
    veinCount,
    veinCells,
    finds,
    tileFinds,
  };
}

/** Is there a piece of popping candy in this cell? */
export function isCandyCell(world: World, cell: number): boolean {
  return (world.candy[cell >> 3] & (1 << (cell & 7))) !== 0;
}

/** The slot of the popping-candy piece in a candy cell: the lowest starting slot. */
export function candySlot(world: World, cell: number): number {
  const m = world.orig[cell];
  return 31 - Math.clz32(m & -m);
}

/** Total number of tiles per zone and other quick facts, for reports and tests. */
export function worldSummary(world: World): { total: number; zoneStart: number[]; zoneTiles: number[]; veins: number; veinCells: number } {
  let total = 1; // the last sprinkle
  const zs: number[] = [];
  const zt: number[] = [];
  for (let z = 1; z <= ZONES.length; z++) {
    total += world.zoneStart[z];
    zs.push(world.zoneStart[z]);
    zt.push(world.zoneTileCount[z]);
  }
  return { total, zoneStart: zs, zoneTiles: zt, veins: world.veinCount, veinCells: world.veinCells };
}
