/**
 * Turn a route into steps a person can follow, floor by floor.
 *
 * Steps name landmarks (the shop whose door you are passing) instead of
 * compass directions, and floor changes are their own step, in the mall's own
 * floor names: "Yürüyen Merdiven W (yukarı) ile 1. Kat'a çıkın".
 *
 * Three things a walker must never be told, and how they are kept out:
 *
 *  - "turn back". Stepping through a door is not a turn in the corridor. The
 *    last half-metre into a lift, an escalator or a shop is taken out of the
 *    path before turns are measured, and reported as the side the door is on
 *    ("Sağınızdaki Asansör B1 ile …", "Varış: … — solunuzda"). Two turns the
 *    same way within a few metres are worded as two turns, not as a U-turn.
 *  - "go 2 m". A walking step never covers less than MIN_STEP_M: a bend right
 *    after leaving a door becomes the opening of the next step ("Sola dönün ve
 *    15 m ilerleyin"), bends within a few metres of each other count as one.
 *  - a name the mall does not use. Places and floors are named by one rule
 *    (`placeName`, `levelName`) in every language.
 */

import type { EdgeKind, Label, Lang, MallPack, NetworkNode, Place } from '../pack/types';
import { trDative } from '../text/turkish';
import { isAlreadyThere, type Route, type RouteLeg } from './astar';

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

type Side = 'left' | 'right';
interface Words {
  tr: string;
  en: string;
  icon: string;
}

const CONNECTORS: EdgeKind[] = ['elevator', 'stairs', 'escalator', 'movingwalkway', 'ramp', 'steps'];

/** A walking step never covers less than this many metres; shorter pieces join their neighbours. */
export const MIN_STEP_M = 3;
/** Same-way bends this close together are one turn to a person walking (a path rounding a corner). */
const CORNER_M = 9;
/** …unless together they would amount to more than this: then they are two turns. */
const CORNER_MAX_DEG = 135;
/** A step through a door shorter than this has no direction worth reading. */
const DOOR_HOP_M = 0.25;

function nameOf(label: Label | null | undefined, lang: Lang): string | null {
  if (!label) return null;
  return label[lang] ?? label.tr ?? label.en ?? null;
}

/**
 * The name of a place in a language: the name given for that language if the
 * pack has one, otherwise the mall's own (Turkish) name unchanged. Brand
 * names, gate names and unit numbers have a single spelling and so read the
 * same in every language.
 */
export function placeName(place: Pick<Place, 'name'> | null | undefined, lang: Lang): string | null {
  return nameOf(place?.name, lang);
}

/** The mall's own name for a floor ("2. Kat", "Alt Zemin"), in every language unless the mall posts another. */
export function levelName(pack: MallPack, ordinal: number, lang: Lang): string {
  const level = pack.levels.find((l) => l.ordinal === ordinal);
  return level?.label[lang] ?? level?.label.tr ?? String(ordinal);
}

function metres(value: number): number {
  if (value < 10) return Math.max(1, Math.round(value));
  return Math.round(value / 5) * 5;
}

function capitalise(text: string): string {
  return text.charAt(0).toLocaleUpperCase('tr') + text.slice(1);
}

function capitaliseEn(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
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

function turnWords(angle: number): Words | null {
  const magnitude = Math.abs(angle);
  if (magnitude < 30) return null;
  const left = angle > 0;
  if (magnitude < 60) {
    return left
      ? { tr: 'hafif sola dönün', en: 'bear left', icon: 'slight-left' }
      : { tr: 'hafif sağa dönün', en: 'bear right', icon: 'slight-right' };
  }
  if (magnitude > 150) {
    // Round the end of a wall, a kiosk or a lift core: two turns the same way.
    // Never "turn back" — nobody following a route retraces their steps.
    return left
      ? { tr: 'sola, hemen ardından tekrar sola dönün', en: 'turn left, then left again', icon: 'u-turn' }
      : { tr: 'sağa, hemen ardından tekrar sağa dönün', en: 'turn right, then right again', icon: 'u-turn' };
  }
  return left
    ? { tr: 'sola dönün', en: 'turn left', icon: 'left' }
    : { tr: 'sağa dönün', en: 'turn right', icon: 'right' };
}

/**
 * "Take Lift A1", but "Take the Glass lift": a name that carries a number or
 * a letter code ("A1", "W", "K2") is used like a proper name, any other name
 * takes the article.
 */
export function withArticle(name: string): string {
  if (/^the\s/i.test(name)) return name;
  const words = name.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean);
  const hasCode = words.some((word) => /\d/.test(word) || /^\p{Lu}{1,2}$/u.test(word));
  return hasCode ? name : `the ${name}`;
}

const FACILITY_OF_EDGE: Partial<Record<EdgeKind, string>> = {
  elevator: 'elevator',
  stairs: 'stairs',
  escalator: 'escalator',
  movingwalkway: 'travelator',
};

/** The connector a group of legs rides, as a place — for its name. */
function connectorPlace(pack: MallPack, legs: RouteLeg[]): Place | null {
  const facility = FACILITY_OF_EDGE[legs[0]!.kind];
  if (!facility) return null;
  const ends = new Set<number>();
  const units = new Set<string>();
  for (const leg of legs) {
    for (const id of [leg.from, leg.to]) {
      ends.add(id);
      const node = pack.network.nodes[id];
      // A lift car is a node of its own; it points at the lift's unit on that floor.
      if (node?.kind === 'lift' && node.ref) units.add(node.ref);
    }
  }
  return (
    pack.places.find(
      (p) => p.facility === facility && ((p.unit_id !== null && units.has(p.unit_id)) || p.nodes.some((n) => ends.has(n))),
    ) ?? null
  );
}

const GENERIC_CONNECTOR: Partial<Record<EdgeKind, { tr: string; en: string }>> = {
  elevator: { tr: 'asansör ile', en: 'the lift' },
  escalator: { tr: 'yürüyen merdivenle', en: 'the escalator' },
  movingwalkway: { tr: 'yürüyen bantla', en: 'the travelator' },
  stairs: { tr: 'merdivenle', en: 'the stairs' },
};

function connectorStep(pack: MallPack, legs: RouteLeg[], fromLevel: number, toLevel: number, side: Side | null): Words {
  const kind = legs[0]!.kind;
  const up = toLevel > fromLevel;
  const icon =
    kind === 'elevator' ? 'elevator'
    : kind === 'escalator' ? (up ? 'escalator-up' : 'escalator-down')
    : kind === 'movingwalkway' ? 'travelator'
    : kind === 'ramp' ? 'ramp'
    : 'stairs';
  if (kind === 'ramp') return { tr: 'Rampadan geçin', en: 'Go along the ramp', icon };
  const generic = GENERIC_CONNECTOR[kind];
  if (!generic) return { tr: 'Basamaklardan geçin', en: 'Take the steps', icon };

  const toTr = trDative(levelName(pack, toLevel, 'tr'));
  const toEn = levelName(pack, toLevel, 'en');
  const place = connectorPlace(pack, legs);
  const nameTr = placeName(place, 'tr');
  const nameEn = placeName(place, 'en');
  const sideTr = side === 'left' ? 'Solunuzdaki ' : side === 'right' ? 'Sağınızdaki ' : '';
  const sideEn = side ? ` on your ${side}` : '';
  const withTr = nameTr ? `${nameTr} ile` : sideTr ? generic.tr : capitalise(generic.tr);
  // "Escalator S (down)" already says which way it goes: not "… (down) down to".
  const way = up ? 'up' : 'down';
  const wayEn = nameEn && new RegExp(`\\b${way}\\b`, 'i').test(nameEn) ? '' : ` ${way}`;
  return {
    tr: `${sideTr}${withTr} ${toTr} ${up ? 'çıkın' : 'inin'}`,
    en: `Take ${nameEn ? withArticle(nameEn) : generic.en}${sideEn}${wayEn} to ${toEn}`,
    icon,
  };
}

export interface InstructionOptions {
  from?: Place | null;
  to?: Place | null;
}

interface Walk {
  steps: RouteStep[];
  /** Side of the door the stretch ends at, when it ends by stepping through one to the left or right. */
  side: Side | null;
}

/**
 * The steps for one walking stretch: legs i … j-1 of the route, all on one
 * floor, between two connectors (or the start and the end of the route).
 */
function walk(pack: MallPack, route: Route, i: number, j: number, options: InstructionOptions): Walk {
  const nodes = pack.network.nodes;
  const points: NetworkNode[] = [];
  for (let k = i; k <= j; k++) points.push(nodes[route.nodes[k]!]!);
  const last = points.length - 1;
  const hop = (a: number, b: number) => Math.hypot(points[b]!.x - points[a]!.x, points[b]!.y - points[a]!.y);
  const along: number[] = [0];
  for (let k = 1; k <= last; k++) along.push(along[k - 1]! + hop(k - 1, k));

  // Stepping out of a door at the start, and into one at the end, are not
  // part of the corridor path: the first gives the direction the walker is
  // facing, the second the side the door is on. A door whose node sits on top
  // of the path (a gate in the building's edge) gives neither — and a step of
  // a few centimetres must not be read as a direction at all.
  const startsAtDoor = route.legs[i]!.kind === 'door' && points[0]!.kind === 'door';
  const endsAtDoor = route.legs[j - 1]!.kind === 'door' && points[last]!.kind === 'door';
  const leaves = startsAtDoor && hop(0, 1) >= DOOR_HOP_M;
  const enters = endsAtDoor && hop(last - 1, last) >= DOOR_HOP_M;
  const first = startsAtDoor ? 1 : 0;
  const end = endsAtDoor ? last - 1 : last;

  // Drop near-duplicate points so half-steps do not read as turns. The
  // stretch still ends where it ends: if its last point is within a step of
  // the last one kept, that one gives way to it.
  const kept: number[] = [first];
  for (let k = first + 1; k <= end; k++) {
    if (hop(kept[kept.length - 1]!, k) >= 1.5) kept.push(k);
  }
  if (kept[kept.length - 1] !== end) {
    if (kept.length > 1) kept[kept.length - 1] = end;
    else kept.push(end);
  }

  // Bends, each measured where it happens; then gathered into turns.
  const bends: Array<{ k: number; angle: number; at: number }> = [];
  {
    const raw: Array<{ k: number; angle: number }> = [];
    if (leaves && kept.length >= 2) raw.push({ k: kept[0]!, angle: turnAngle(points[0]!, points[kept[0]!]!, points[kept[1]!]!) });
    for (let q = 1; q < kept.length - 1; q++) {
      raw.push({ k: kept[q]!, angle: turnAngle(points[kept[q - 1]!]!, points[kept[q]!]!, points[kept[q + 1]!]!) });
    }
    let previousAt = -Infinity;
    for (const bend of raw) {
      if (Math.abs(bend.angle) < 12) continue;
      const at = along[bend.k]!;
      const gap = at - previousAt;
      const open = bends[bends.length - 1];
      const sameWay = open !== undefined && Math.sign(open.angle) === Math.sign(bend.angle);
      if (open && (gap < MIN_STEP_M || (gap < CORNER_M && sameWay && Math.abs(open.angle + bend.angle) <= CORNER_MAX_DEG))) {
        open.angle += bend.angle;
      } else {
        bends.push({ k: bend.k, angle: bend.angle, at });
      }
      previousAt = at;
    }
  }

  // A bend in the first metres is the way to turn on leaving the door — or,
  // with no door behind the walker, nothing that can be put into words.
  let lead: Words | null = null;
  if (bends.length && bends[0]!.at < MIN_STEP_M) {
    const opening = bends.shift()!;
    if (leaves && Math.abs(opening.angle) >= 45) lead = turnWords(opening.angle);
  }

  const steps: RouteStep[] = [];
  const level = points[0]!.level;
  const length = along[end]!;
  let from = 0;
  let fromIndex = i;
  let lastLandmark: string | null = null;
  for (const bend of bends) {
    const words = turnWords(bend.angle);
    if (!words) continue;
    const at = points[bend.k]!;
    const landmark = at.lm !== undefined ? pack.places[at.lm] : undefined;
    // The same shop is not named at two turns in a row.
    const landmarkOk =
      landmark && landmark.id !== options.to?.id && landmark.id !== options.from?.id && landmark.id !== lastLandmark;
    lastLandmark = landmark?.id ?? null;
    const lmTr = landmarkOk ? placeName(landmark, 'tr') : null;
    const lmEn = landmarkOk ? placeName(landmark, 'en') : null;
    const walked = bend.at - from;
    const d = metres(walked);
    const goTr = lead ? `${capitalise(lead.tr)}, ${d} m ilerleyin` : `${d} m ilerleyin`;
    const goEn = lead ? `${capitaliseEn(lead.en)}, go ${d} m` : `Go ${d} m`;
    steps.push({
      kind: 'turn',
      level,
      nodeIndex: fromIndex,
      distance: walked,
      icon: words.icon,
      text: {
        tr: lmTr ? `${goTr}, ${lmTr} hizasında ${words.tr}` : `${goTr}, sonra ${words.tr}`,
        en: lmEn ? `${goEn}, then ${words.en} at ${lmEn}` : `${goEn}, then ${words.en}`,
      },
    });
    lead = null;
    from = bend.at;
    fromIndex = i + bend.k;
  }
  const remaining = length - from;
  if (remaining >= MIN_STEP_M) {
    const d = metres(remaining);
    steps.push(
      lead
        ? {
            kind: 'turn',
            level,
            nodeIndex: fromIndex,
            distance: remaining,
            icon: lead.icon,
            text: { tr: `${capitalise(lead.tr)} ve ${d} m ilerleyin`, en: `${capitaliseEn(lead.en)} and go ${d} m` },
          }
        : {
            kind: 'straight',
            level,
            nodeIndex: fromIndex,
            distance: remaining,
            icon: 'straight',
            text: { tr: `${d} m düz ilerleyin`, en: `Go straight for ${d} m` },
          },
    );
  }

  // Which side is the door on? Judged from at least two metres back, so that
  // a last half-step sideways does not decide it.
  let side: Side | null = null;
  if (enters) {
    let back: NetworkNode | null = leaves ? points[0]! : null;
    for (let q = kept.length - 1; q >= 0; q--) {
      if (hop(kept[q]!, end) >= 2) {
        back = points[kept[q]!]!;
        break;
      }
    }
    if (back && back !== points[end]) {
      const angle = turnAngle(back, points[end]!, points[last]!);
      if (angle > 35 && angle < 160) side = 'left';
      else if (angle < -35 && angle > -160) side = 'right';
    }
  }
  return { steps, side };
}

export function buildInstructions(pack: MallPack, route: Route, options: InstructionOptions = {}): RouteStep[] {
  const nodes = pack.network.nodes;
  const first = nodes[route.nodes[0]!]!;
  const last = nodes[route.nodes[route.nodes.length - 1]!]!;
  const fromName = (lang: Lang) => placeName(options.from, lang);
  const toName = (lang: Lang) => placeName(options.to, lang);
  const unit = options.to?.unit_number ? ` (${options.to.unit_number})` : '';

  if (isAlreadyThere(route)) {
    // Start and destination are the same place, or share a door: nothing to walk.
    const whereTr = [toName('tr') ? `${toName('tr')}${unit}` : null, levelName(pack, last.level, 'tr')].filter(Boolean).join(' · ');
    const whereEn = [toName('en') ? `${toName('en')}${unit}` : null, levelName(pack, last.level, 'en')].filter(Boolean).join(' · ');
    return [
      {
        kind: 'arrive',
        level: last.level,
        nodeIndex: 0,
        distance: 0,
        duration: 0,
        icon: 'arrive',
        text: { tr: `Zaten buradasınız: ${whereTr}`, en: `You are already here: ${whereEn}` },
      },
    ];
  }

  const steps: RouteStep[] = [
    {
      kind: 'start',
      level: first.level,
      nodeIndex: 0,
      icon: 'start',
      text: {
        tr: `Başlangıç: ${fromName('tr') ?? 'seçilen nokta'} · ${levelName(pack, first.level, 'tr')}`,
        en: `Start: ${fromName('en') ?? 'chosen point'} · ${levelName(pack, first.level, 'en')}`,
      },
    },
  ];

  // Walk the legs, grouping walking stretches and connector rides.
  let side: Side | null = null;
  let i = 0;
  while (i < route.legs.length) {
    const leg = route.legs[i]!;
    let j = i;
    if (CONNECTORS.includes(leg.kind)) {
      while (j < route.legs.length && route.legs[j]!.kind === leg.kind) j++;
      const group = route.legs.slice(i, j);
      const fromLevel = nodes[group[0]!.from]!.level;
      const toLevel = nodes[group[group.length - 1]!.to]!.level;
      const words = connectorStep(pack, group, fromLevel, toLevel, side);
      steps.push({
        kind: 'connector',
        level: fromLevel,
        toLevel,
        nodeIndex: i,
        icon: words.icon,
        duration: group.reduce((s, l) => s + l.cost, 0),
        text: { tr: words.tr, en: words.en },
      });
      side = null;
    } else {
      while (j < route.legs.length && !CONNECTORS.includes(route.legs[j]!.kind)) j++;
      const stretch = walk(pack, route, i, j, options);
      steps.push(...stretch.steps);
      side = stretch.side;
    }
    i = j;
  }

  steps.push({
    kind: 'arrive',
    level: last.level,
    nodeIndex: route.legs.length,
    icon: 'arrive',
    text: {
      tr: `Varış: ${toName('tr') ?? 'hedef'}${unit} · ${levelName(pack, last.level, 'tr')}${side ? (side === 'left' ? ' — solunuzda' : ' — sağınızda') : ''}`,
      en: `Arrive: ${toName('en') ?? 'destination'}${unit} · ${levelName(pack, last.level, 'en')}${side ? ` — on your ${side}` : ''}`,
    },
  });
  return steps;
}

/**
 * Walking time in whole minutes: at least one for any walk, and zero only
 * when there is nothing to walk (see `isAlreadyThere`).
 */
export function minutes(seconds: number): number {
  if (!(seconds > 0)) return 0;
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
