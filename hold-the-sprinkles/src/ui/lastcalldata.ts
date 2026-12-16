// What is left at Last Call, for the map's list (docs/SPEC.md, "Endgame,
// ending and after": "the map lists what is left, nearest first"). Every
// unfinished tile with anything left, nearest to the player first; the
// protected sprinkle is left out of its tile's count by the rules, so it never
// shows here. The map lists the nearest few and marks every one of them. No
// DOM: tests/rules/lastcalldata.test.ts checks it against the rules.

import { TILES, surfDist, tileCenterU, tileCenterV } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';

export interface LeftRow {
  tile: number;
  zone: number;
  /** Sprinkles left in the tile. */
  left: number;
  /** Metres from the player over the glaze. */
  dist: number;
  u: number;
  v: number;
}

export interface LeftList {
  /** Nearest first: every one, or the nearest `max` when the caller asked for no more. */
  rows: LeftRow[];
  /** Every unfinished tile with something left, and what they hold together. */
  tiles: number;
  left: number;
}

/** The list the map shows from Last Call until only the protected sprinkle is left; empty before and after. */
export function leftList(sim: Sim, u: number, v: number, max = Infinity): LeftList {
  const s = sim.s;
  const out: LeftList = { rows: [], tiles: 0, left: 0 };
  if (s.lastCall < 0 || s.lastOne >= 0) return out;
  const all: LeftRow[] = [];
  for (let t = 0; t < TILES; t++) {
    const n = s.tileRem[t];
    if (n <= 0 || s.tileDone[t]) continue;
    const tu = tileCenterU(t);
    const tv = tileCenterV(t);
    all.push({ tile: t, zone: sim.world.tileZone[t], left: n, dist: surfDist(u, v, tu, tv), u: tu, v: tv });
    out.left += n;
  }
  out.tiles = all.length;
  all.sort((a, b) => a.dist - b.dist || a.tile - b.tile);
  out.rows = all.length > max ? all.slice(0, max) : all;
  return out;
}
