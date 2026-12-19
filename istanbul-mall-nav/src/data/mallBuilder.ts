import type {
  ConnectorKind,
  Floor,
  Mall,
  NavEdge,
  NavNode,
  Point,
  Store,
  StoreCategory,
} from '../engine/types';
import type { Layout, Polyline, Slot } from './layouts';
import { STORE_D, STORE_W, buildLayout, makeSlot, polyline, slotPoly } from './layouts';
import type { AnchorHint, MallConfig } from './malls.config';
import type { ResearchedMall, ResearchedStore } from './researchTypes';
import { BRANDS } from './brands';

/**
 * Builds a navigable `Mall` from a researched store directory and the
 * mall's layout archetype. Geometry is schematic; the directory is real
 * where research succeeded (store.verified), synthesized otherwise.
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

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const CONNECTOR_COST: Record<ConnectorKind, number> = {
  escalator: 14,
  elevator: 16,
  stairs: 22,
};

// ── floor naming ──────────────────────────────────────────────────

function floorMeta(level: number): { name: string; short: string } {
  if (level < 0) return { name: `B${-level}`, short: `B${-level}` };
  if (level === 0) return { name: 'Zemin Kat', short: 'Z' };
  return { name: `Kat ${level}`, short: `${level}` };
}

// ── category → preferred floor tier ───────────────────────────────

type Tier = 'basement' | 'ground' | 'mid' | 'top';

const TIER_PREFS: Record<StoreCategory, Tier[]> = {
  market: ['basement', 'ground'],
  electronics: ['basement', 'mid', 'top'],
  services: ['basement', 'ground'],
  department: ['ground', 'mid'],
  beauty: ['ground', 'mid'],
  jewelry: ['ground', 'mid'],
  cafe: ['ground', 'top', 'mid'],
  fashion: ['mid', 'ground'],
  shoes: ['mid', 'ground'],
  sports: ['mid', 'top'],
  home: ['mid', 'top'],
  'books-toys': ['mid', 'top'],
  food: ['top', 'ground'],
  entertainment: ['top', 'mid'],
};

function tierOf(level: number, top: number): Tier {
  if (level < 0) return 'basement';
  if (level === top && top > 0) return 'top';
  if (level === 0) return 'ground';
  return 'mid';
}

const CINEMA_RE = /cinema|cineverse|cinemax|cgv|sinema/i;

/** Slots a store occupies: cinemas 3, other big-format anchors 2. */
function spanOf(s: ResearchedStore): number {
  if (CINEMA_RE.test(s.name)) return 3;
  return s.anchor || s.category === 'department' || s.category === 'market' ? 2 : 1;
}

// ── fallback directory (used only when research is missing) ───────

const FALLBACK_COUNT = { S: 60, M: 84, L: 108, XL: 128 } as const;

function fallbackStores(config: MallConfig, rng: () => number): ResearchedStore[] {
  const pools = new Map<StoreCategory, string[]>();
  for (const key of Object.keys(BRANDS) as StoreCategory[]) {
    pools.set(key, shuffle([...BRANDS[key]], rng));
  }
  const draw = (cat: StoreCategory): ResearchedStore | null => {
    const order: StoreCategory[] = [cat, 'fashion', 'food', 'home', 'shoes', 'cafe'];
    for (const c of order) {
      const pool = pools.get(c);
      if (pool && pool.length) return { name: pool.pop()!, floor: null, category: c };
    }
    return null;
  };
  const mix: [StoreCategory, number][] = [
    ['fashion', 30], ['food', 12], ['cafe', 7], ['shoes', 8], ['beauty', 6],
    ['electronics', 6], ['home', 7], ['jewelry', 4], ['sports', 5],
    ['books-toys', 5], ['market', 1], ['entertainment', 2], ['department', 2], ['services', 5],
  ];
  const total = FALLBACK_COUNT[config.size];
  const out: ResearchedStore[] = [];
  const mixTotal = mix.reduce((s, [, w]) => s + w, 0);
  for (const [cat, w] of mix) {
    const n = Math.round((w / mixTotal) * total);
    for (let i = 0; i < n; i++) {
      const s = draw(cat);
      if (s) out.push(s);
    }
  }
  return out;
}

// ── the builder ───────────────────────────────────────────────────

export function buildMall(config: MallConfig, research: ResearchedMall | null): Mall {
  const rng = mulberry32(fnv1a(`istanbul-mall:${config.id}`));

  // Floors: prefer researched levels when sane.
  const researchedLevels =
    research?.floors && research.floors.length >= 2
      ? [...research.floors].sort((a, b) => a.level - b.level)
      : null;
  const levels = researchedLevels
    ? researchedLevels.map((f) => f.level)
    : [...config.levels].sort((a, b) => a - b);
  const top = levels[levels.length - 1];
  const nameOf = (level: number) => {
    const r = researchedLevels?.find((f) => f.level === level);
    return r?.name ? { name: r.name, short: r.name.length <= 3 ? r.name : floorMeta(level).short } : floorMeta(level);
  };

  // Directory: researched (verified) or synthesized fallback.
  const raw = research?.stores?.length ? research.stores : fallbackStores(config, rng);
  const verified = Boolean(research?.stores?.length);
  const seen = new Set<string>();
  const deduped = raw.filter((s) => {
    const key = s.name.trim().toLocaleLowerCase('tr');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // Multi-floor stores expand into one pinned unit per level, sharing a
  // group so search shows one entry and routing picks the nearest unit.
  const groupOf = new Map<ResearchedStore, string>();
  const directory: ResearchedStore[] = [];
  for (const s of deduped) {
    const span = s.floors?.filter((l) => levels.includes(l)) ?? [];
    if (span.length >= 2) {
      const gid = `${config.id}-g${groupOf.size + 1}`;
      for (const level of span) {
        const unit: ResearchedStore = { ...s, floor: level, floors: undefined };
        groupOf.set(unit, gid);
        directory.push(unit);
      }
    } else {
      directory.push(s);
    }
  }

  // Layout sizing: grow columns until every floor's slot demand fits.
  // Demand is span-weighted — a cinema takes 3 slots, anchors 2.
  const totalWeight = directory.reduce((s, st) => s + spanOf(st), 0);
  const pinnedWeight = new Map<number, number>();
  for (const s of directory) {
    if (s.floor !== null && levels.includes(s.floor)) {
      pinnedWeight.set(s.floor, (pinnedWeight.get(s.floor) ?? 0) + spanOf(s));
    }
  }
  // Street/canyon plates stretch further than loop plates can.
  const rowsFactor = { racetrack: 3.4, linear: 2, arc: 1.7, triangle: 3, ring: 2.9, cross: 3.6 }[config.archetype];
  const maxCols = { racetrack: 16, linear: 26, arc: 22, triangle: 16, ring: 18, cross: 14 }[config.archetype];
  let cols = Math.max(6, Math.min(maxCols, Math.ceil(totalWeight / levels.length / rowsFactor)));
  let layout: Layout = makeLayout(config, cols, rng);
  for (let guard = 0; guard < 24; guard++) {
    const capacityOk =
      layout.slots.length * levels.length >= totalWeight * 1.05 &&
      layout.slots.length >= Math.max(0, ...pinnedWeight.values()) &&
      layout.slots.length * levels.length >= totalWeight + levels.length;
    if (capacityOk || cols >= maxCols) break;
    cols++;
    layout = makeLayout(config, cols, rng);
  }
  const capacity = layout.slots.length;

  // Assign floors: pinned facts first, then category preference with space.
  const assignment = new Map<ResearchedStore, number>();
  const load = new Map<number, number>(levels.map((l) => [l, 0]));
  const bump = (level: number, s: ResearchedStore) =>
    load.set(level, (load.get(level) ?? 0) + spanOf(s));
  const pinned = directory.filter((s) => s.floor !== null && levels.includes(s.floor!));
  const floating = directory.filter((s) => !pinned.includes(s));
  for (const s of pinned) {
    assignment.set(s, s.floor!);
    bump(s.floor!, s);
  }
  const floatSorted = [...floating].sort((a, b) =>
    (a.category + a.name).localeCompare(b.category + b.name, 'tr'),
  );
  for (const s of floatSorted) {
    const prefs = TIER_PREFS[s.category] ?? ['mid'];
    const ranked = [...levels].sort((a, b) => {
      const ta = prefs.indexOf(tierOf(a, top));
      const tb = prefs.indexOf(tierOf(b, top));
      return (ta === -1 ? 9 : ta) - (tb === -1 ? 9 : tb) || Math.abs(a) - Math.abs(b);
    });
    const pick =
      ranked.find((l) => (load.get(l) ?? 0) + spanOf(s) <= capacity) ??
      [...levels].sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0))[0];
    assignment.set(s, pick);
    bump(pick, s);
  }
  // Rebalance: pinned overloads can push a floor past capacity — move
  // floating singles to the emptiest floor until everything fits.
  for (let guard = 0; guard < directory.length; guard++) {
    const over = levels.find((l) => (load.get(l) ?? 0) > capacity);
    if (over === undefined) break;
    const movable = floatSorted.filter((s) => assignment.get(s) === over);
    const victim = movable[movable.length - 1];
    if (!victim) break;
    const dest = [...levels].sort((a, b) => (load.get(a) ?? 0) - (load.get(b) ?? 0))[0];
    load.set(over, load.get(over)! - spanOf(victim));
    assignment.set(victim, dest);
    bump(dest, victim);
  }
  // Min-fill: no dead floors — every level shows at least a few units,
  // pulled from the busiest floors' unpinned stores.
  const MIN_PER_FLOOR = 3;
  for (let guard = 0; guard < directory.length; guard++) {
    const counts = new Map<number, number>(levels.map((l) => [l, 0]));
    for (const [, l] of assignment) counts.set(l, (counts.get(l) ?? 0) + 1);
    const starved = levels.find((l) => (counts.get(l) ?? 0) < Math.min(MIN_PER_FLOOR, Math.floor(directory.length / levels.length)));
    if (starved === undefined) break;
    const donorLevel = [...levels].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0];
    const donor = floatSorted.filter((s) => assignment.get(s) === donorLevel && spanOf(s) === 1).pop();
    if (!donor) break;
    load.set(donorLevel, load.get(donorLevel)! - 1);
    assignment.set(donor, starved);
    bump(starved, donor);
  }

  // ── emit floors, stores, nodes, edges ──
  const floors: Floor[] = [];
  const stores: Store[] = [];
  const nodes: NavNode[] = [];
  const edges: NavEdge[] = [];
  const nodeById = new Map<string, NavNode>();
  let storeSeq = 1;

  const addNode = (n: NavNode): NavNode => {
    const found = nodeById.get(n.id);
    if (found) return found;
    nodeById.set(n.id, n);
    nodes.push(n);
    return n;
  };
  const addEdge = (a: NavNode, b: NavNode, kind: NavEdge['kind'] = 'walk', w?: number) => {
    edges.push({ a: a.id, b: b.id, kind, w: w ?? Math.hypot(a.x - b.x, a.y - b.y) });
  };

  for (const level of levels) {
    const fid = `f${level}`;
    const meta = nameOf(level);
    const floorStores = [...assignment.entries()].filter(([, l]) => l === level).map(([s]) => s);

    const ordered = shuffle([...floorStores], rng).sort((a, b) => spanOf(b) - spanOf(a));

    // Claim slots: spans need adjacent siblings on the same run+side.
    const free = new Map(layout.slots.map((s) => [s.key, s]));
    const claims: { store: ResearchedStore; slot: Slot }[] = [];
    const bySeq = [...layout.slots];
    const runPl = new Map<string, Polyline>(layout.runs.map((r) => [r.id, polyline(r.points)]));

    // Source-documented placements pull tenants toward the right part
    // of the plate ("IKEA at the far end", "Migros by the entrance").
    const entranceAt =
      layout.structural.find((n) => n.kind === 'entrance')?.at ?? { x: layout.width / 2, y: layout.height };
    const hintPoint = (hint: AnchorHint): Point => {
      switch (hint) {
        case 'west-end':
          return { x: 0, y: layout.height / 2 };
        case 'east-end':
          return { x: layout.width, y: layout.height / 2 };
        case 'center':
          return { x: layout.width / 2, y: layout.height / 2 };
        case 'near-entrance':
          return entranceAt;
        case 'far-end':
          return { x: layout.width - entranceAt.x, y: layout.height - entranceAt.y };
      }
    };
    const hintFor = (name: string): Point | null => {
      if (!config.anchorHints) return null;
      const n = name.toLocaleLowerCase('tr');
      for (const [key, hint] of Object.entries(config.anchorHints)) {
        if (n.includes(key.toLocaleLowerCase('tr'))) return hintPoint(hint);
      }
      return null;
    };
    const d2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

    const claimSpan = (span: number, prefer: Point | null): Slot | null => {
      let best: { siblings: Slot[]; score: number } | null = null;
      let seq = 0;
      for (const s of bySeq) {
        seq++;
        if (!free.has(s.key)) continue;
        const siblings: Slot[] = [s];
        for (let k = 1; k < span; k++) {
          const sib = bySeq.find(
            (o) => o.runId === s.runId && o.side === s.side && o.index === s.index + k && free.has(o.key),
          );
          if (!sib) break;
          siblings.push(sib);
        }
        if (siblings.length !== span) continue;
        const mid = siblings[Math.floor(siblings.length / 2)].center;
        const score = prefer ? d2(mid, prefer) : seq;
        if (!best || score < best.score) best = { siblings, score };
        if (!prefer) break; // first fit is fine without a preference
      }
      if (!best) return null;
      best.siblings.forEach((o) => free.delete(o.key));
      if (span === 1) return best.siblings[0];
      // Rebuild the merged slot ON the centerline — a chord midpoint
      // would drift off curved runs and orphan its junction.
      const first = best.siblings[0];
      const last = best.siblings[best.siblings.length - 1];
      return makeSlot(first.runId, runPl.get(first.runId)!, first.side, first.index, (first.t + last.t) / 2, span * STORE_W);
    };

    // Wide tenants first (hinted placements win), then hinted singles,
    // then the rest spread evenly along the corridors.
    const singles: ResearchedStore[] = [];
    for (const s of ordered) {
      const span = spanOf(s);
      if (span > 1) {
        const slot = claimSpan(span, hintFor(s.name)) ?? claimSpan(1, hintFor(s.name));
        if (slot) claims.push({ store: s, slot });
        else singles.push(s);
      } else {
        singles.push(s);
      }
    }
    const plain: ResearchedStore[] = [];
    for (const s of singles) {
      const prefer = hintFor(s.name);
      if (!prefer) {
        plain.push(s);
        continue;
      }
      const slot = claimSpan(1, prefer);
      if (slot) claims.push({ store: s, slot });
      else plain.push(s);
    }
    const freeList = [...free.values()];
    const picked: Slot[] = [];
    if (plain.length >= freeList.length) {
      picked.push(...freeList);
    } else {
      for (let i = 0; i < plain.length; i++) {
        picked.push(freeList[Math.floor((i + 0.5) * (freeList.length / plain.length))]);
      }
    }
    plain.slice(0, picked.length).forEach((s, i) => claims.push({ store: s, slot: picked[i] }));

    // Junction registry, coordinate-merged.
    const jByCoord = new Map<string, NavNode>();
    const junctionAt = (p: Point): NavNode => {
      const key = `${Math.round(p.x * 10)}:${Math.round(p.y * 10)}`;
      const found = jByCoord.get(key);
      if (found) return found;
      const n = addNode({ id: `${fid}-j${jByCoord.size}`, floor: level, x: p.x, y: p.y, kind: 'junction' });
      jByCoord.set(key, n);
      return n;
    };

    // Stores + door nodes.
    for (const { store: rs, slot } of claims) {
      const poly = slotPoly(slot, slot.width, STORE_D);
      // Right-side slot ⇔ facing points left of travel dir (y-down cross < 0).
      const sideRight = crossZ(angleDir(slot.angle), slot.facing) < 0;
      const store: Store = {
        id: `${config.id}-s${storeSeq++}`,
        name: rs.name,
        category: rs.category,
        floor: level,
        rect: {
          x: slot.door.x - slot.width / 2,
          y: sideRight ? slot.door.y : slot.door.y - STORE_D,
          w: slot.width,
          h: STORE_D,
        },
        angle: slot.angle,
        poly,
        entrance: slot.door,
        facing: slot.facing,
        anchor: spanOf(rs) > 1 || rs.anchor ? true : undefined,
        verified: verified || undefined,
        floorVerified: rs.floorVerified && rs.floor === level ? true : undefined,
        groupId: groupOf.get(rs),
      };
      stores.push(store);
      const door = addNode({
        id: `${fid}-d-${store.id}`, floor: level, x: slot.door.x, y: slot.door.y,
        kind: 'store', storeId: store.id,
      });
      addEdge(door, junctionAt(slot.center));
    }

    // Structural nodes: run endpoints, connectors, entrance.
    for (const run of layout.runs) {
      junctionAt(run.points[0]);
      junctionAt(run.points[run.points.length - 1]);
    }
    for (const sn of layout.structural) {
      if (sn.kind === 'junction') {
        junctionAt(sn.at);
      } else if (sn.kind === 'entrance') {
        if (level === 0) {
          const en = addNode({
            id: `${fid}-entrance`, floor: level, x: sn.at.x, y: sn.at.y, kind: 'entrance', label: sn.label,
          });
          const runPl = layout.runs.find((r) => r.id === sn.runId)!;
          const anchorPt = nearestOnPolyline(runPl.points, sn.at).point;
          addEdge(en, junctionAt(anchorPt));
        }
      } else {
        addNode({
          id: `${fid}-${sn.id}`, floor: level, x: sn.at.x, y: sn.at.y,
          kind: 'connector', connector: sn.kind, label: sn.label,
        });
      }
    }

    // Chain every run: all on-centerline nodes ordered by arc position.
    for (const run of layout.runs) {
      const members: { node: NavNode; t: number }[] = [];
      const consider = (node: NavNode) => {
        const { t, dist } = nearestOnPolyline(run.points, { x: node.x, y: node.y });
        if (dist < 0.06) members.push({ node, t });
      };
      for (const n of jByCoord.values()) consider(n);
      for (const n of nodes) {
        if (n.floor === level && n.kind === 'connector') consider(n);
      }
      members.sort((a, b) => a.t - b.t);
      for (let i = 1; i < members.length; i++) {
        const prev = members[i - 1].node;
        const cur = members[i].node;
        if (prev.id === cur.id) continue;
        // Coincident neighbours (e.g. an elevator sharing a junction's spot)
        // still connect — skipping them would sever the corridor chain.
        addEdge(prev, cur, 'walk', Math.max(members[i].t - members[i - 1].t, 0.01));
      }
    }

    floors.push({
      level,
      name: meta.name,
      short: meta.short,
      width: layout.width,
      height: layout.height,
      corridorPaths:
        level === 0 && layout.entranceSpur
          ? [...layout.runs.map((r) => r.points), layout.entranceSpur]
          : layout.runs.map((r) => r.points),
      corridorWidth: layout.corridorWidth,
      voids: layout.voids,
    });
  }

  // Vertical connector edges between adjacent levels.
  for (let i = 0; i < levels.length - 1; i++) {
    for (const sn of layout.structural) {
      if (sn.kind === 'junction' || sn.kind === 'entrance') continue;
      const a = nodeById.get(`f${levels[i]}-${sn.id}`);
      const b = nodeById.get(`f${levels[i + 1]}-${sn.id}`);
      if (a && b) addEdge(a, b, sn.kind, CONNECTOR_COST[sn.kind]);
    }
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

function makeLayout(config: MallConfig, cols: number, rng: () => number): Layout {
  if (config.archetype === 'racetrack') {
    // Same atrium columns on every floor; skip the cross-corridor column.
    const crossCorridor = cols >= 10;
    const crossCol = Math.floor(cols / 2);
    const candidates = Array.from({ length: cols }, (_, i) => i).filter((i) => i !== crossCol);
    const voidTarget = Math.min(Math.floor(cols * 0.3), Math.max(0, candidates.length - 3));
    const voidCols = shuffle(candidates, rng).slice(0, voidTarget);
    return buildLayout({ kind: 'racetrack', cols, voidCols, crossCorridor });
  }
  if (config.archetype === 'arc') return buildLayout({ kind: 'arc', cols: Math.max(cols, 8), sweepDeg: config.sweepDeg });
  if (config.archetype === 'triangle') return buildLayout({ kind: 'triangle', cols: Math.max(6, Math.ceil(cols)) });
  if (config.archetype === 'ring') return buildLayout({ kind: 'ring', cols: Math.max(cols, 6) });
  if (config.archetype === 'cross') return buildLayout({ kind: 'cross', cols: Math.max(cols, 6) });
  return buildLayout({ kind: 'linear', cols: Math.max(cols, 8) });
}

// ── small geometry helpers ────────────────────────────────────────

function angleDir(angleDeg: number): Point {
  const r = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(r), y: Math.sin(r) };
}

function crossZ(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x;
}

function nearestOnPolyline(pts: Point[], p: Point): { t: number; dist: number; point: Point } {
  let best = { t: 0, dist: Infinity, point: pts[0] };
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len2 = abx * abx + aby * aby || 1;
    let f = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
    f = Math.max(0, Math.min(1, f));
    const q = { x: a.x + abx * f, y: a.y + aby * f };
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    const segLen = Math.sqrt(len2);
    if (d < best.dist) best = { t: acc + segLen * f, dist: d, point: q };
    acc += segLen;
  }
  return best;
}
