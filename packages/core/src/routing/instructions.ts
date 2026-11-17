/**
 * Turn a route into steps a person can follow, floor by floor.
 *
 * Steps name landmarks (the shop whose door you are passing) instead of
 * compass directions, and floor changes are their own step, in the mall's own
 * floor names: "Yürüyen merdivenle 1. Kat'a çıkın".
 */

import type { EdgeKind, Label, Lang, MallPack, NetworkNode, Place } from '../pack/types';
import { trDative } from '../text/turkish';
import type { Route, RouteLeg } from './astar';

export type StepKind = 'start' | 'straight' | 'turn' | 'connector' | 'arrive';

export interface RouteStep {
  kind: StepKind;
  level: number;
  text: Record<Lang, string>;
  /** Index into route.nodes where the step begins — lets the map jump to it. */
  nodeIndex: number;
  distance?: number;
  duration?: number;
  icon: string;
  toLevel?: number;
}

const CONNECTORS: EdgeKind[] = ['elevator', 'stairs', 'escalator', 'movingwalkway', 'ramp', 'steps'];

function levelLabel(pack: MallPack, ordinal: number, lang: Lang): string {
  const level = pack.levels.find((l) => l.ordinal === ordinal);
  return level?.label[lang] ?? level?.label.tr ?? String(ordinal);
}

function nameOf(label: Label | null | undefined, lang: Lang): string | null {
  if (!label) return null;
  return label[lang] ?? label.tr ?? label.en ?? null;
}

function metres(value: number): number {
  if (value < 10) return Math.max(1, Math.round(value));
  return Math.round(value / 5) * 5;
}

/** Signed turn angle in degrees at b for the path a→b→c: positive = left. */
export function turnAngle(a: NetworkNode, b: NetworkNode, c: NetworkNode): number {
  const h1 = Math.atan2(b.y - a.y, b.x - a.x);
  const h2 = Math.atan2(c.y - b.y, c.x - b.x);
  let d = ((h2 - h1) * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function turnWords(angle: number): { tr: string; en: string; icon: string } | null {
  const magnitude = Math.abs(angle);
  if (magnitude < 30) return null;
  const left = angle > 0;
  if (magnitude < 60) {
    return left
      ? { tr: 'hafif sola dönün', en: 'bear left', icon: 'slight-left' }
      : { tr: 'hafif sağa dönün', en: 'bear right', icon: 'slight-right' };
  }
  if (magnitude > 150) return { tr: 'geri dönün', en: 'turn back', icon: 'u-turn' };
  return left
    ? { tr: 'sola dönün', en: 'turn left', icon: 'left' }
    : { tr: 'sağa dönün', en: 'turn right', icon: 'right' };
}

function connectorStep(pack: MallPack, legs: RouteLeg[], fromLevel: number, toLevel: number): { tr: string; en: string; icon: string } {
  const kind = legs[0]!.kind;
  const up = toLevel > fromLevel;
  const toTr = trDative(levelLabel(pack, toLevel, 'tr'));
  const toEn = levelLabel(pack, toLevel, 'en');
  const liftName = connectorName(pack, legs, 'tr');
  const liftNameEn = connectorName(pack, legs, 'en');
  switch (kind) {
    case 'elevator':
      return {
        tr: `${liftName ?? 'Asansör'} ile ${toTr} ${up ? 'çıkın' : 'inin'}`,
        en: `Take ${liftNameEn ?? 'the lift'} ${up ? 'up' : 'down'} to ${toEn}`,
        icon: 'elevator',
      };
    case 'escalator':
      return {
        tr: `Yürüyen merdivenle ${toTr} ${up ? 'çıkın' : 'inin'}`,
        en: `Take the escalator ${up ? 'up' : 'down'} to ${toEn}`,
        icon: up ? 'escalator-up' : 'escalator-down',
      };
    case 'movingwalkway':
      return {
        tr: `Yürüyen bantla ${toTr} ${up ? 'çıkın' : 'inin'}`,
        en: `Take the travelator ${up ? 'up' : 'down'} to ${toEn}`,
        icon: 'travelator',
      };
    case 'stairs':
      return {
        tr: `Merdivenle ${toTr} ${up ? 'çıkın' : 'inin'}`,
        en: `Take the stairs ${up ? 'up' : 'down'} to ${toEn}`,
        icon: 'stairs',
      };
    case 'ramp':
      return { tr: 'Rampadan geçin', en: 'Go along the ramp', icon: 'ramp' };
    default:
      return { tr: 'Basamaklardan geçin', en: 'Take the steps', icon: 'stairs' };
  }
}

function connectorName(pack: MallPack, legs: RouteLeg[], lang: Lang): string | null {
  for (const leg of legs) {
    for (const id of [leg.from, leg.to]) {
      const node = pack.network.nodes[id];
      if (node?.kind === 'lift' && node.ref) {
        const place = pack.places.find((p) => p.unit_id === node.ref);
        const name = nameOf(place?.name, lang);
        if (name) return name;
      }
    }
  }
  return null;
}

export interface InstructionOptions {
  from?: Place | null;
  to?: Place | null;
}

export function buildInstructions(pack: MallPack, route: Route, options: InstructionOptions = {}): RouteStep[] {
  const nodes = pack.network.nodes;
  const steps: RouteStep[] = [];
  const first = nodes[route.nodes[0]!]!;
  const fromName = (lang: Lang) => nameOf(options.from?.name, lang);
  const toName = (lang: Lang) => nameOf(options.to?.name, lang);

  steps.push({
    kind: 'start',
    level: first.level,
    nodeIndex: 0,
    icon: 'start',
    text: {
      tr: `Başlangıç: ${fromName('tr') ?? 'seçilen nokta'} · ${levelLabel(pack, first.level, 'tr')}`,
      en: `Start: ${fromName('en') ?? 'chosen point'} · ${levelLabel(pack, first.level, 'en')}`,
    },
  });

  // Walk the legs, grouping walking stretches and connector rides.
  let i = 0;
  while (i < route.legs.length) {
    const leg = route.legs[i]!;
    if (CONNECTORS.includes(leg.kind)) {
      let j = i;
      while (j < route.legs.length && route.legs[j]!.kind === leg.kind) j++;
      const group = route.legs.slice(i, j);
      const fromLevel = nodes[group[0]!.from]!.level;
      const toLevel = nodes[group[group.length - 1]!.to]!.level;
      const words = connectorStep(pack, group, fromLevel, toLevel);
      steps.push({
        kind: 'connector',
        level: fromLevel,
        toLevel,
        nodeIndex: i,
        icon: words.icon,
        duration: group.reduce((s, l) => s + l.cost, 0),
        text: { tr: words.tr, en: words.en },
      });
      i = j;
      continue;
    }

    // A walking stretch on one level: split it at real turns.
    let j = i;
    while (j < route.legs.length && !CONNECTORS.includes(route.legs[j]!.kind)) j++;
    const ids = [route.legs[i]!.from, ...route.legs.slice(i, j).map((l) => nodes[l.to]!.id)];
    const points = ids.map((id) => nodes[id]!);
    // Drop near-duplicate points so door/approach hops do not read as turns.
    const kept: number[] = [0];
    for (let k = 1; k < points.length; k++) {
      const last = points[kept[kept.length - 1]!]!;
      if (Math.hypot(points[k]!.x - last.x, points[k]!.y - last.y) >= 1.5 || k === points.length - 1) kept.push(k);
    }
    // Bends that follow each other within a few metres are one turn to a
    // person walking (a path rounding a corner), so their angles are added up.
    const bends: Array<{ at: number; angle: number; before: number }> = [];
    {
      let walked = 0;
      for (let k = 1; k < kept.length - 1; k++) {
        const a = points[kept[k - 1]!]!;
        const b = points[kept[k]!]!;
        const c = points[kept[k + 1]!]!;
        walked += Math.hypot(b.x - a.x, b.y - a.y);
        const angle = turnAngle(a, b, c);
        if (Math.abs(angle) < 12) continue;
        const previous = bends[bends.length - 1];
        if (previous && walked < 9 && Math.sign(previous.angle) === Math.sign(angle)) {
          previous.angle += angle;
        } else {
          bends.push({ at: k, angle, before: walked });
        }
        walked = 0;
      }
    }
    const bendAt = new Map(bends.filter((b) => Math.abs(b.angle) >= 30).map((b) => [b.at, b.angle]));
    let sinceTurn = 0;
    let segmentStart = i;
    let lastLandmark: string | null = null;
    for (let k = 1; k < kept.length; k++) {
      const a = points[kept[k - 1]!]!;
      const b = points[kept[k]!]!;
      sinceTurn += Math.hypot(b.x - a.x, b.y - a.y);
      const next = kept[k + 1] !== undefined ? points[kept[k + 1]!]! : null;
      if (!next) break;
      const angle = bendAt.get(k);
      const words = angle === undefined ? null : turnWords(angle);
      if (!words) continue;
      const landmark = b.lm !== undefined ? pack.places[b.lm] : undefined;
      // The same shop is not named at two turns in a row.
      const landmarkOk =
        landmark && landmark.id !== options.to?.id && landmark.id !== options.from?.id && landmark.id !== lastLandmark;
      lastLandmark = landmark?.id ?? null;
      const lmTr = landmarkOk ? nameOf(landmark!.name, 'tr') : null;
      const lmEn = landmarkOk ? nameOf(landmark!.name, 'en') : null;
      const d = metres(sinceTurn);
      steps.push({
        kind: 'turn',
        level: b.level,
        nodeIndex: segmentStart,
        distance: sinceTurn,
        icon: words.icon,
        text: {
          tr: lmTr ? `${d} m ilerleyin, ${lmTr} hizasında ${words.tr}` : `${d} m ilerleyin, sonra ${words.tr}`,
          en: lmEn ? `Go ${d} m, then ${words.en} at ${lmEn}` : `Go ${d} m, then ${words.en}`,
        },
      });
      sinceTurn = 0;
      segmentStart = i + kept[k]!;
    }
    if (sinceTurn >= 3) {
      const d = metres(sinceTurn);
      steps.push({
        kind: 'straight',
        level: points[0]!.level,
        nodeIndex: segmentStart,
        distance: sinceTurn,
        icon: 'straight',
        text: { tr: `${d} m düz ilerleyin`, en: `Go straight for ${d} m` },
      });
    }
    i = j;
  }

  const last = nodes[route.nodes[route.nodes.length - 1]!]!;
  const unit = options.to?.unit_number ? ` (${options.to.unit_number})` : '';
  steps.push({
    kind: 'arrive',
    level: last.level,
    nodeIndex: route.legs.length,
    icon: 'arrive',
    text: {
      tr: `Varış: ${toName('tr') ?? 'hedef'}${unit} · ${levelLabel(pack, last.level, 'tr')}`,
      en: `Arrive: ${toName('en') ?? 'destination'}${unit} · ${levelLabel(pack, last.level, 'en')}`,
    },
  });
  return steps;
}

/** Walking time in whole minutes, never "0 min". */
export function minutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60));
}

/** Route polyline per level, as [lon, lat] pairs, for drawing floor by floor. */
export function routeLinesByLevel(pack: MallPack, route: Route): Map<number, Array<Array<[number, number]>>> {
  const nodes = pack.network.nodes;
  const byLevel = new Map<number, Array<Array<[number, number]>>>();
  let current: Array<[number, number]> = [];
  let level = nodes[route.nodes[0]!]!.level;
  const flush = () => {
    if (current.length >= 2) {
      if (!byLevel.has(level)) byLevel.set(level, []);
      byLevel.get(level)!.push(current);
    }
    current = [];
  };
  for (const id of route.nodes) {
    const node = nodes[id]!;
    if (node.kind === 'lift') continue; // the lift car is not a place you walk through
    if (node.level !== level) {
      flush();
      level = node.level;
    }
    current.push([node.lon, node.lat]);
  }
  flush();
  return byLevel;
}
