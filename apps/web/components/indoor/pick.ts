import type { MallPack, Place } from '@avm/core';

/**
 * Where a route starts: a named place (its doors), or a point the visitor
 * tapped in a corridor (the nearest node of the walking network).
 */
export type StartChoice =
  | { kind: 'place'; id: string }
  | { kind: 'point'; level: number; node: number; point: [number, number] }
  | null;

/** Why a tap on the map cannot be a starting point. */
export type PickRefusal = 'no_plan' | 'outside' | 'not_walkable';

export type PickResult = { ok: true; start: Exclude<StartChoice, null> } | { ok: false; reason: PickRefusal };

type Ring = Array<[number, number]>;
type Geometry = { type: string; coordinates: unknown };

/** A tap this close to the walking network still counts when it falls on a wall line or a doorstep. */
const EDGE_TOLERANCE_M = 3;
/** Unit classes a visitor can stand in without being "in" a place. */
const WALKABLE = new Set(['walkway', 'outdoor']);

function inRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether a polygon (with holes) or multi-polygon contains the point. */
export function contains(geometry: Geometry, point: [number, number]): boolean {
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates as Ring[]]
      : geometry.type === 'MultiPolygon'
        ? (geometry.coordinates as Ring[][])
        : [];
  for (const rings of polygons) {
    const outer = rings[0];
    if (!outer || !inRing(point[0], point[1], outer)) continue;
    if (rings.slice(1).some((hole) => inRing(point[0], point[1], hole))) continue;
    return true;
  }
  return false;
}

/** Distance in metres between two lon/lat points a few hundred metres apart at most. */
export function metres(a: [number, number], b: [number, number]): number {
  const cos = Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * cos * 111_320, (a[1] - b[1]) * 110_540);
}

/**
 * The place a unit belongs to. Parking zones are places without a unit of
 * their own in the pack; they are matched by the zone name the mall uses.
 */
export function placeOfUnit(
  pack: MallPack,
  unit: { level: number; place: string | null; render: string; label_tr: string | null },
): Place | null {
  if (unit.place) return pack.places.find((p) => p.id === unit.place) ?? null;
  if (unit.render === 'parking' && unit.label_tr) {
    return (
      pack.places.find(
        (p) => p.facility === 'parking' && p.level === unit.level && (p.parking_zone === unit.label_tr || p.name?.tr === unit.label_tr),
      ) ?? null
    );
  }
  return null;
}

/**
 * Turn a tap on the map into a starting point, or say why it cannot be one.
 *
 * - inside a shop (or any other place with a door): the route starts at that
 *   place and is named after it — never at a node behind its wall;
 * - in a corridor or on the forecourt: the nearest node of the walking
 *   network inside that same corridor;
 * - anywhere else (outside the building, in an atrium void, in a back-of-house
 *   room, on a floor without a plan): refused. A starting point is never
 *   invented.
 */
export function resolvePick(pack: MallPack, level: number, lngLat: [number, number]): PickResult {
  const info = pack.levels.find((lv) => lv.ordinal === level);
  if (!info || info.plan_status !== 'published') return { ok: false, reason: 'no_plan' };

  for (const kiosk of pack.features.overlays.features) {
    if (kiosk.properties.level !== level || kiosk.properties.kind !== 'kiosk' || !contains(kiosk.geometry, lngLat)) continue;
    const place = pack.places.find((p) => p.kiosk_id === kiosk.properties.id && p.nodes.length > 0);
    if (place) return { ok: true, start: { kind: 'place', id: place.id } };
  }

  const walkNodes = pack.network.nodes.filter((n) => n.level === level && n.kind === 'walk');
  const nearest = (inside?: Geometry): { id: number; d: number } | null => {
    let best: { id: number; d: number } | null = null;
    for (const node of walkNodes) {
      const d = metres(lngLat, [node.lon, node.lat]);
      if (best && d >= best.d) continue;
      if (inside && !contains(inside, [node.lon, node.lat])) continue;
      best = { id: node.id, d };
    }
    return best;
  };

  const unit = pack.features.units.features.find((f) => f.properties.level === level && contains(f.geometry, lngLat));
  if (unit) {
    const place = placeOfUnit(pack, unit.properties);
    if (place && place.nodes.length > 0) return { ok: true, start: { kind: 'place', id: place.id } };
    if (WALKABLE.has(unit.properties.render)) {
      const node = nearest(unit.geometry);
      if (node) return { ok: true, start: { kind: 'point', level, node: node.id, point: lngLat } };
    }
    return { ok: false, reason: 'not_walkable' };
  }

  const node = nearest();
  if (node && node.d <= EDGE_TOLERANCE_M) return { ok: true, start: { kind: 'point', level, node: node.id, point: lngLat } };
  return { ok: false, reason: 'outside' };
}
