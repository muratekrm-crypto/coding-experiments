import type {
  ConnectorKind,
  Floor,
  Mall,
  NavEdge,
  NavNode,
  Point,
  Rect,
  Store,
  StoreCategory,
} from '../engine/types';
import { BRANDS } from './brands';
import type { MallConfig, MallSize } from './malls.config';

/**
 * Procedural DEMO floor plans for Istanbul malls.
 *
 * Every mall gets the classic "racetrack" layout found in most Turkish
 * malls: a corridor loop with an outer ring of stores, an island block in
 * the middle (with atrium voids), escalators on the short ends and
 * elevators on the east side / central atrium. Layouts are deterministic
 * per mall id, so routes and tests are reproducible.
 *
 * In production this module is replaced by surveyed floor-plan data (IMDF
 * or similar) mapped onto the same `Mall` model — nothing downstream
 * (routing, directions, rendering) changes.
 */

// ── deterministic RNG ─────────────────────────────────────────────

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── geometry constants (meters) ───────────────────────────────────

const MARGIN = 2;
const STORE_W = 12;
const STORE_D = 10;
const CORR = 6;

const Y_TOP_STORE = MARGIN; // outer top row: 2..12
const Y_TOP_CORR = Y_TOP_STORE + STORE_D + CORR / 2; // centerline 15
const Y_ISLAND_TOP = Y_TOP_STORE + STORE_D + CORR; // 18
const Y_ISLAND_MID = Y_ISLAND_TOP + STORE_D; // 28
const Y_ISLAND_BOT = Y_ISLAND_MID + STORE_D; // 38
const Y_BOT_CORR = Y_ISLAND_BOT + CORR / 2; // 41
const Y_BOT_STORE = Y_ISLAND_BOT + CORR; // 44..54
const FLOOR_H = Y_BOT_STORE + STORE_D + MARGIN; // 56

const COLS: Record<MallSize, number> = { S: 7, M: 9, L: 11, XL: 12 };

const CONNECTOR_COST: Record<ConnectorKind, number> = {
  escalator: 14,
  elevator: 16,
  stairs: 22,
};

type RowId = 'outer-top' | 'island-top' | 'island-bottom' | 'outer-bottom';

const ROW_GEOM: Record<RowId, { y: number; doorY: number; facing: Point }> = {
  'outer-top': { y: Y_TOP_STORE, doorY: Y_TOP_STORE + STORE_D, facing: { x: 0, y: 1 } },
  'island-top': { y: Y_ISLAND_TOP, doorY: Y_ISLAND_TOP, facing: { x: 0, y: -1 } },
  'island-bottom': { y: Y_ISLAND_MID, doorY: Y_ISLAND_BOT, facing: { x: 0, y: 1 } },
  'outer-bottom': { y: Y_BOT_STORE, doorY: Y_BOT_STORE, facing: { x: 0, y: -1 } },
};

/** Which corridor run (top/bottom) a row's doors open onto. */
const ROW_RUN: Record<RowId, 't' | 'b'> = {
  'outer-top': 't',
  'island-top': 't',
  'island-bottom': 'b',
  'outer-bottom': 'b',
};

// ── floor naming ──────────────────────────────────────────────────

function floorMeta(level: number): { name: string; short: string } {
  if (level < 0) return { name: `B${-level}`, short: `B${-level}` };
  if (level === 0) return { name: 'Zemin Kat', short: 'Z' };
  return { name: `Kat ${level}`, short: `${level}` };
}

// ── brand picking ─────────────────────────────────────────────────

type CategoryWeights = Partial<Record<StoreCategory, number>>;

const TIER_WEIGHTS: Record<'basement' | 'ground' | 'mid' | 'top', CategoryWeights> = {
  basement: {
    electronics: 30,
    home: 14,
    beauty: 10,
    'books-toys': 10,
    cafe: 10,
    food: 8,
    fashion: 12,
    market: 3,
    shoes: 3,
  },
  ground: {
    fashion: 34,
    beauty: 14,
    jewelry: 12,
    cafe: 12,
    shoes: 8,
    electronics: 6,
    home: 8,
    'books-toys': 6,
  },
  mid: {
    fashion: 44,
    shoes: 15,
    sports: 10,
    'books-toys': 10,
    home: 10,
    cafe: 5,
    jewelry: 4,
    beauty: 2,
  },
  top: {
    food: 46,
    cafe: 16,
    entertainment: 8,
    'books-toys': 8,
    electronics: 4,
    home: 6,
    fashion: 12,
  },
};

class BrandPicker {
  private pools = new Map<StoreCategory, string[]>();

  constructor(private rng: () => number) {
    for (const key of Object.keys(BRANDS) as StoreCategory[]) {
      this.pools.set(key, shuffle([...BRANDS[key]], rng));
    }
  }

  /** Take a specific brand out of the pool (for anchors). */
  claim(category: StoreCategory, name: string): string {
    const pool = this.pools.get(category)!;
    const idx = pool.indexOf(name);
    if (idx >= 0) pool.splice(idx, 1);
    return name;
  }

  /** Draw an unused brand, falling back across categories if exhausted. */
  draw(category: StoreCategory): { name: string; category: StoreCategory } {
    const fallbacks: StoreCategory[] = [category, 'fashion', 'food', 'home', 'shoes'];
    for (const cat of fallbacks) {
      const pool = this.pools.get(cat)!;
      if (pool.length > 0) return { name: pool.pop()!, category: cat };
    }
    for (const [cat, pool] of this.pools) {
      if (pool.length > 0) return { name: pool.pop()!, category: cat };
    }
    // Practically unreachable: pool sizes are validated by tests.
    return { name: 'Mağaza', category };
  }
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function weightedDraw(weights: CategoryWeights, rng: () => number): StoreCategory {
  const entries = Object.entries(weights) as [StoreCategory, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [cat, w] of entries) {
    r -= w;
    if (r <= 0) return cat;
  }
  return entries[entries.length - 1][0];
}

// ── generator ─────────────────────────────────────────────────────

interface AnchorPlan {
  name: string;
  category: StoreCategory;
  row: RowId;
  /** 'west' places at the west end, 'east' at the east end. */
  end: 'west' | 'east';
  span: number;
}

export function generateMall(config: MallConfig): Mall {
  const rng = mulberry32(fnv1a(`istanbul-mall:${config.id}`));
  const picker = new BrandPicker(rng);

  const N = COLS[config.size];
  const W = N * STORE_W + 2 * (MARGIN + CORR);
  const X_LEFT_CORR = MARGIN + CORR / 2; // 5
  const X_RIGHT_CORR = W - MARGIN - CORR / 2;
  const hasCross = config.size === 'L' || config.size === 'XL';
  const cMid = Math.floor(N / 2);
  const crossX = MARGIN + CORR + cMid * STORE_W + STORE_W / 2;

  const levels = [...config.levels].sort((a, b) => a - b);
  const top = levels[levels.length - 1];
  const basements = levels.filter((l) => l < 0);
  const mids = levels.filter((l) => l > 0 && l !== top);

  // Atrium voids: same island columns are open on every floor.
  const islandCols = range(N).filter((c) => !(hasCross && c === cMid));
  const voidTarget = Math.min(
    Math.floor(islandCols.length * (config.size === 'S' || config.size === 'M' ? 0.35 : 0.45)),
    Math.max(0, islandCols.length - 2),
  );
  const voidCols = new Set(shuffle([...islandCols], rng).slice(0, voidTarget));

  const entranceCol = cMid; // main entrance replaces this outer-bottom store on Z

  // ── anchor plans per level ──
  const anchorsByLevel = new Map<number, AnchorPlan[]>();
  const addAnchor = (level: number, plan: AnchorPlan) => {
    if (!levels.includes(level)) return;
    const list = anchorsByLevel.get(level) ?? [];
    list.push(plan);
    anchorsByLevel.set(level, list);
  };

  const pickOne = (category: StoreCategory, names: string[]) => {
    const name = names[Math.floor(rng() * names.length)];
    return picker.claim(category, name);
  };

  if (basements.length > 0) {
    addAnchor(basements[0], {
      name: pickOne('market', ['Migros', 'CarrefourSA', 'Macrocenter']),
      category: 'market',
      row: 'outer-top',
      end: 'west',
      span: 3,
    });
    const elecLevel = basements.length > 1 ? basements[1] : basements[0];
    addAnchor(elecLevel, {
      name: pickOne('electronics', ['Teknosa', 'MediaMarkt', 'Vatan Bilgisayar']),
      category: 'electronics',
      row: 'outer-bottom',
      end: 'west',
      span: 2,
    });
  }
  addAnchor(0, {
    name: picker.claim('fashion', 'Zara'),
    category: 'fashion',
    row: 'outer-top',
    end: 'west',
    span: 2,
  });
  addAnchor(0, {
    name: pickOne('department', ['Boyner', 'Beymen', 'Marks & Spencer', 'Mudo']),
    category: 'department',
    row: 'outer-top',
    end: 'east',
    span: 2,
  });
  addAnchor(0, {
    name: picker.claim('fashion', 'H&M'),
    category: 'fashion',
    row: 'outer-bottom',
    end: 'east',
    span: 2,
  });
  if (mids.length > 0) {
    addAnchor(mids[0], {
      name: picker.claim('fashion', 'LC Waikiki'),
      category: 'fashion',
      row: 'outer-top',
      end: 'west',
      span: 2,
    });
    addAnchor(mids[0], {
      name: picker.claim('fashion', 'Koton'),
      category: 'fashion',
      row: 'outer-bottom',
      end: 'east',
      span: 2,
    });
  }
  if (mids.length > 1) {
    addAnchor(mids[1], {
      name: picker.claim('sports', 'Decathlon'),
      category: 'sports',
      row: 'outer-top',
      end: 'west',
      span: 2,
    });
  }
  if (levels.length >= 2) {
    addAnchor(top, {
      name: pickOne('entertainment', ['Cinemaximum', 'Paribu Cineverse', 'CGV Cinema']),
      category: 'entertainment',
      row: 'outer-top',
      end: 'west',
      span: 3,
    });
    addAnchor(top, {
      name: picker.claim('books-toys', 'Toyzz Shop'),
      category: 'books-toys',
      row: 'outer-bottom',
      end: 'west',
      span: 2,
    });
  }

  // ── build floors ──
  const floors: Floor[] = [];
  const stores: Store[] = [];
  const nodes: NavNode[] = [];
  const edges: NavEdge[] = [];

  let storeSeq = 1;

  const nodeById = new Map<string, NavNode>();
  const addNode = (n: NavNode): NavNode => {
    const existing = nodeById.get(n.id);
    if (existing) return existing;
    nodeById.set(n.id, n);
    nodes.push(n);
    return n;
  };
  const addEdge = (a: NavNode, b: NavNode, kind: NavEdge['kind'] = 'walk', w?: number) => {
    edges.push({ a: a.id, b: b.id, kind, w: w ?? Math.hypot(a.x - b.x, a.y - b.y) });
  };

  for (const level of levels) {
    const meta = floorMeta(level);
    const fid = `f${level}`;
    const runJunctions: Record<'t' | 'b', Map<number, NavNode>> = { t: new Map(), b: new Map() };

    const junction = (run: 't' | 'b', x: number): NavNode => {
      const found = runJunctions[run].get(x);
      if (found) return found;
      const n = addNode({
        id: `${fid}-j${run}-${x}`,
        floor: level,
        x,
        y: run === 't' ? Y_TOP_CORR : Y_BOT_CORR,
        kind: 'junction',
      });
      runJunctions[run].set(x, n);
      return n;
    };

    // Corners
    const cTL = addNode({ id: `${fid}-c-tl`, floor: level, x: X_LEFT_CORR, y: Y_TOP_CORR, kind: 'junction' });
    const cBL = addNode({ id: `${fid}-c-bl`, floor: level, x: X_LEFT_CORR, y: Y_BOT_CORR, kind: 'junction' });
    const cTR = addNode({ id: `${fid}-c-tr`, floor: level, x: X_RIGHT_CORR, y: Y_TOP_CORR, kind: 'junction' });
    const cBR = addNode({ id: `${fid}-c-br`, floor: level, x: X_RIGHT_CORR, y: Y_BOT_CORR, kind: 'junction' });

    // Side connectors: west escalators + stairs, east escalators + elevator.
    const escW = addNode({
      id: `${fid}-esc-w`, floor: level, x: X_LEFT_CORR, y: 24, kind: 'connector',
      connector: 'escalator', label: 'West Escalators',
    });
    const stairsW = addNode({
      id: `${fid}-stairs-w`, floor: level, x: X_LEFT_CORR, y: 32, kind: 'connector',
      connector: 'stairs', label: 'West Stairs',
    });
    const escE = addNode({
      id: `${fid}-esc-e`, floor: level, x: X_RIGHT_CORR, y: 24, kind: 'connector',
      connector: 'escalator', label: 'East Escalators',
    });
    const elevE = addNode({
      id: `${fid}-elev-e`, floor: level, x: X_RIGHT_CORR, y: 32, kind: 'connector',
      connector: 'elevator', label: 'East Elevator',
    });
    addEdge(cTL, escW);
    addEdge(escW, stairsW);
    addEdge(stairsW, cBL);
    addEdge(cTR, escE);
    addEdge(escE, elevE);
    addEdge(elevE, cBR);

    // Central atrium elevator + cross corridor (large malls only).
    if (hasCross) {
      const xcT = junction('t', crossX);
      const xcB = junction('b', crossX);
      const elevC = addNode({
        id: `${fid}-elev-c`, floor: level, x: crossX, y: (Y_ISLAND_TOP + Y_ISLAND_BOT) / 2, kind: 'connector',
        connector: 'elevator', label: 'Atrium Elevator',
      });
      addEdge(xcT, elevC);
      addEdge(elevC, xcB);
    }

    // ── stores on this floor ──
    const tier: keyof typeof TIER_WEIGHTS =
      level < 0 ? 'basement' : level === top && top > 0 ? 'top' : level === 0 ? 'ground' : 'mid';

    const occupied: Record<RowId, Set<number>> = {
      'outer-top': new Set(),
      'island-top': new Set(),
      'island-bottom': new Set(),
      'outer-bottom': new Set(),
    };
    for (const c of voidCols) {
      occupied['island-top'].add(c);
      occupied['island-bottom'].add(c);
    }
    if (hasCross) {
      occupied['island-top'].add(cMid);
      occupied['island-bottom'].add(cMid);
    }
    if (level === 0) occupied['outer-bottom'].add(entranceCol);

    const placeStore = (
      row: RowId,
      col: number,
      span: number,
      name: string,
      category: StoreCategory,
      anchor: boolean,
    ) => {
      const geom = ROW_GEOM[row];
      const x = MARGIN + CORR + col * STORE_W;
      const w = span * STORE_W;
      const store: Store = {
        id: `${config.id}-s${storeSeq++}`,
        name,
        category,
        floor: level,
        rect: { x, y: geom.y, w, h: STORE_D },
        entrance: { x: x + w / 2, y: geom.doorY },
        facing: geom.facing,
        anchor: anchor || undefined,
      };
      stores.push(store);
      for (let c = col; c < col + span; c++) occupied[row].add(c);

      const door = addNode({
        id: `${fid}-d-${store.id}`,
        floor: level,
        x: store.entrance.x,
        y: store.entrance.y,
        kind: 'store',
        storeId: store.id,
      });
      addEdge(door, junction(ROW_RUN[row], store.entrance.x));
    };

    // Anchors first (fixed positions at the ends)...
    for (const plan of anchorsByLevel.get(level) ?? []) {
      const col = plan.end === 'west' ? 0 : N - plan.span;
      const free = range(plan.span).every((i) => !occupied[plan.row].has(col + i));
      if (!free) continue; // defensive; plans are laid out not to collide
      placeStore(plan.row, col, plan.span, plan.name, plan.category, true);
    }

    // ...then filler stores drawn from the tier's category mix.
    for (const row of Object.keys(ROW_GEOM) as RowId[]) {
      for (const col of range(N)) {
        if (occupied[row].has(col)) continue;
        const drawn = picker.draw(weightedDraw(TIER_WEIGHTS[tier], rng));
        placeStore(row, col, 1, drawn.name, drawn.category, false);
      }
    }

    // ── main entrance on the ground floor ──
    if (level === 0) {
      const ex = MARGIN + CORR + entranceCol * STORE_W + STORE_W / 2;
      const entrance = addNode({
        id: `${fid}-entrance`, floor: level, x: ex, y: Y_BOT_STORE + STORE_D - 2, kind: 'entrance',
        label: 'Ana Giriş (Main Entrance)',
      });
      addEdge(entrance, junction('b', ex));
    }

    // ── chain corridor runs ──
    const chain = (cornerA: NavNode, between: NavNode[], cornerB: NavNode) => {
      const sorted = [...between].sort((a, b) => a.x - b.x);
      let prev = cornerA;
      for (const n of sorted) {
        addEdge(prev, n);
        prev = n;
      }
      addEdge(prev, cornerB);
    };
    chain(cTL, [...runJunctions.t.values()], cTR);
    chain(cBL, [...runJunctions.b.values()], cBR);

    // ── rendering geometry ──
    const corridors: Rect[] = [
      { x: MARGIN, y: Y_TOP_CORR - CORR / 2, w: W - 2 * MARGIN, h: CORR },
      { x: MARGIN, y: Y_BOT_CORR - CORR / 2, w: W - 2 * MARGIN, h: CORR },
      { x: MARGIN, y: Y_TOP_CORR - CORR / 2, w: CORR, h: Y_BOT_CORR - Y_TOP_CORR + CORR },
      { x: W - MARGIN - CORR, y: Y_TOP_CORR - CORR / 2, w: CORR, h: Y_BOT_CORR - Y_TOP_CORR + CORR },
    ];
    if (hasCross) {
      corridors.push({ x: crossX - CORR / 2, y: Y_ISLAND_TOP, w: CORR, h: Y_ISLAND_BOT - Y_ISLAND_TOP });
    }
    if (level === 0) {
      const ex = MARGIN + CORR + entranceCol * STORE_W;
      corridors.push({ x: ex, y: Y_ISLAND_BOT + CORR, w: STORE_W, h: FLOOR_H - (Y_ISLAND_BOT + CORR) - MARGIN });
    }

    const voids: Rect[] = mergeVoidRuns(voidCols, N).map(([c0, c1]) => ({
      x: MARGIN + CORR + c0 * STORE_W,
      y: Y_ISLAND_TOP,
      w: (c1 - c0 + 1) * STORE_W,
      h: Y_ISLAND_BOT - Y_ISLAND_TOP,
    }));

    floors.push({
      level,
      name: meta.name,
      short: meta.short,
      width: W,
      height: FLOOR_H,
      corridors,
      voids,
    });
  }

  // ── vertical edges between adjacent levels ──
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i];
    const b = levels[i + 1];
    const link = (suffix: string, kind: ConnectorKind) => {
      const na = nodeById.get(`f${a}-${suffix}`);
      const nb = nodeById.get(`f${b}-${suffix}`);
      if (na && nb) addEdge(na, nb, kind, CONNECTOR_COST[kind]);
    };
    link('esc-w', 'escalator');
    link('esc-e', 'escalator');
    link('stairs-w', 'stairs');
    link('elev-e', 'elevator');
    if (hasCross) link('elev-c', 'elevator');
  }

  return {
    id: config.id,
    name: config.name,
    district: config.district,
    side: config.side,
    blurb: config.blurb,
    floors,
    stores,
    nodes,
    edges,
  };
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

/** Merge void column indices into contiguous [start, end] runs. */
function mergeVoidRuns(voidCols: Set<number>, n: number): [number, number][] {
  const runs: [number, number][] = [];
  let start: number | null = null;
  for (let c = 0; c <= n; c++) {
    if (c < n && voidCols.has(c)) {
      if (start === null) start = c;
    } else if (start !== null) {
      runs.push([start, c - 1]);
      start = null;
    }
  }
  return runs;
}
