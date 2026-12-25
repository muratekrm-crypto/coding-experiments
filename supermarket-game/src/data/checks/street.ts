import type { Content } from '../content';
import { flag, keyed, list, number, object, oneOf, optional, rows, steps, text, type Report, type Rule } from '../rules';
import { PLACES, type TownHouse } from '../types';

/** Places whose lamp stands somewhere else than in the street. */
const ELSEWHERE = new Set(['lighthouse']);
/** What has to stay free on each pavement beside whatever stands there, in metres. A pram needs one. */
const PASSAGE = 1.5;
/** Between these metres in front of our houses people go, with their shoulders. */
const WALKED = [0.8, 3.15] as const;

interface Hole { at: string; x: [number, number]; y: [number, number] }

/** The town: every house in its row, every window in its wall, nothing in anybody's way, and no two houses alike. */
export function checkStreet(content: Content, report: Report): void {
  const ink = oneOf(Object.keys(content.palette), 'ink');
  const material = oneOf(Object.keys(content.materials), 'material');
  const place = oneOf(PLACES, 'place');
  const along = number(-120, 60);
  const span = list(along, 2, 2);
  const hours = list(number(0, 24), 2, 2);
  const share = number(0, 1);
  const behind = oneOf(['dark', 'open', 'drawn', 'half', 'net', 'blind', 'cafe', 'boards', 'bricked']);
  const inks = optional(list((value, at, tell) => value !== null && ink(value, at, tell), 0, 3));
  const point = list(number(-120, 60), 3, 3);
  const size = optional(number(0.2, 3));

  rows({
    row: oneOf(['far', 'near', 'hill_left', 'hill_right', 'hill_end', 'side', 'lane', 'backs', 'lane_end', 'end']), place: optional(place), x: span,
    before: optional(number(-1, 2)), ground: optional(number(-4, 4)), wall: material, ink, dirt: share, trim: ink,
    base: object({ h: number(0, 1.5), ink }), top: number(2, 12), sides: optional(list(number(0, 20), 2, 2)), depth: optional(number(0.3, 14)),
    edge: oneOf(['cornice', 'gutter', 'parapet', 'plain']), bands: optional(list(number(1, 10))), corners: optional(ink), pipes: optional(list(along)),
    patches: optional(list(list(along, 3, 3))), gaps: optional(list(list(along, 3, 3))),
    windows: list(object({
      at: along, y: number(0.3, 12), w: number(0.3, 2), h: number(0.3, 3), style: optional(oneOf(['sash', 'casement', 'cottage', 'round'])),
      head: optional(oneOf(['flat', 'lintel', 'arch', 'hood'])), behind, ink: optional(ink), shutters: optional(ink), isLoose: optional(flag), box: optional(flag), lit: optional(hours),
    })),
    doors: optional(list(object({ at: along, w: number(0.7, 4), h: number(1.8, 3.4), ink, style: optional(oneOf(['panels', 'planks', 'gate'])), fanlight: optional(flag), hood: optional(flag) }))),
    shop: optional(object({
      x: span, top: number(1.8, 3.4), fascia: number(0.3, 1), riser: number(0.1, 1.2), door: along, doorWidth: number(0.7, 2.4), lights: steps(1, 1, 8), ink, board: ink,
      sign: optional(text(24)), signSize: size, shut: oneOf(['boards', 'paper', 'shutter']), tiles: optional(ink), awning: optional(ink),
    })),
    fixed: optional(list(object({ shape: text(24), at: along, y: number(0, 12), out: optional(number(-12, 3)), turn: optional(number(-180, 180)), size, inks }))),
    roof: object({
      style: oneOf(['eaves', 'gable', 'steps', 'mansard', 'flat']), rise: number(0, 6), material: oneOf(['roof_tile', 'roof_slate']), ink,
      dormers: optional(list(object({ at: along, behind, ink: optional(ink), lit: optional(hours) }))),
      chimneys: optional(list(object({ at: along, back: number(0, 8), pots: steps(1, 1, 6), aerial: optional(flag) }))),
    }),
  })(content.town.houses, 'town.houses', report);

  const post: Record<string, Rule> = { x: along, z: number(-24, 60), y: optional(number(-3, 6)), heading: optional(number(-180, 360)) };
  rows({ place: oneOf(['shop', ...PLACES], 'place'), ...post, broken: optional(flag) })(content.town.lamps, 'town.lamps', report);
  list(object({ shape: text(24), ...post, size, inks, floats: optional(flag), solid: optional(list(number(0.05, 2), 2, 2)) }))(content.town.things, 'town.things', report);
  list(object({
    from: point, to: point, sag: number(0, 3), bulbs: optional(steps(1, 1, 40)), missing: optional(list(steps(1, 0, 39))),
    washing: optional(list(object({ at: share, w: number(0.2, 2), h: number(0.2, 2), ink, kind: optional(oneOf(['sheet', 'shirt'])) }))),
  }))(content.town.wires, 'town.wires', report);
  list(list(number(-120, 60), 3, 3))(content.town.weeds, 'town.weeds', report);
  list(list(number(-120, 60), 3, 3))(content.town.litter, 'town.litter', report);
  keyed(list(ink, 1, 3))(content.town.paints, 'town.paints', report);
  list(object({ from: number(0, 24), x: along, y: number(0, 6), z: number(-4, 14), heading: number(-360, 360), narrow: optional(flag) }), 1)(content.town.cat, 'town.cat', report);

  checkHouses(content.town.houses, report);
  checkLamps(content, report);
  checkPavements(content, report);
  checkCat(content, report);
}

/** Those who walk by do not know of the cat, so on our pavement it sits where nobody walks: by the wall or at the kerb. */
function checkCat({ town: { cat } }: Content, report: Report): void {
  const [from, to] = WALKED;
  cat.forEach(({ y, z }, i) => {
    if (y < 0.3 && z > from && z < to) report(`town.cat[${i}]`, `sits where people walk: from ${from} to ${to} metres`);
  });
}

function checkHouses(houses: readonly TownHouse[], report: Report): void {
  const faces = new Map<string, string>();
  houses.forEach((house, i) => {
    const at = `town.houses.${house.id}`;
    const { x, row, top, roof, shop, wall, ink } = house;
    for (const other of houses.slice(0, i)) if (other.row === row && other.x[0] < x[1] - 1e-6 && other.x[1] > x[0] + 1e-6) report(at, `stands in ${other.id}`);

    const face = [wall, ink, roof.style, roof.material].join(' ');
    if (faces.has(face)) report(at, `looks like ${faces.get(face)}: the same wall, ink and roof`);
    faces.set(face, house.id);

    const holes: Hole[] = [
      ...house.windows.map((window, k): Hole => ({ at: `${at}.windows[${k}]`, x: [window.at - window.w / 2, window.at + window.w / 2], y: [window.y, window.y + window.h] })),
      ...(house.doors ?? []).map((door, k): Hole => ({ at: `${at}.doors[${k}]`, x: [door.at - door.w / 2, door.at + door.w / 2], y: [0, door.h] })),
      ...(house.gaps ?? []).map(([middle, w, h], k): Hole => ({ at: `${at}.gaps[${k}]`, x: [middle - w / 2, middle + w / 2], y: [0, h] })),
      ...(house.patches ?? []).map(([middle, y, size], k): Hole => ({ at: `${at}.patches[${k}]`, x: [middle - size * 1.15, middle + size * 1.15], y: [y - size * 0.95, y + size * 0.95] })),
      ...(shop ? [{ at: `${at}.shop`, x: shop.x, y: [0, shop.top + shop.fascia] } satisfies Hole] : []),
    ];
    const high = top + (roof.style === 'gable' || roof.style === 'steps' ? roof.rise : 0);
    holes.forEach((hole, k) => {
      if (hole.x[0] < x[0] + 0.05 || hole.x[1] > x[1] - 0.05 || hole.y[1] > high - 0.1) report(hole.at, 'does not lie in the wall of its house');
      for (const other of holes.slice(0, k)) if (hole.x[0] < other.x[1] && hole.x[1] > other.x[0] && hole.y[0] < other.y[1] && hole.y[1] > other.y[0]) report(hole.at, `overlaps ${other.at.slice(at.length + 1)}`);
    });
    if (shop && (shop.door - shop.doorWidth / 2 < shop.x[0] || shop.door + shop.doorWidth / 2 > shop.x[1])) report(`${at}.shop.door`, 'does not lie in the front of its shop');
  });
}

function checkLamps({ town: { houses, lamps } }: Content, report: Report): void {
  if (lamps.filter((lamp) => lamp.place === 'shop').length !== 1) report('town.lamps', 'should have exactly one that is ours');
  for (const id of PLACES) {
    if (!ELSEWHERE.has(id) && !lamps.some((lamp) => lamp.place === id)) report('town.lamps', `should have one for ${id}`);
    if (houses.filter((house) => house.place === id).length > 1) report('town.houses', `has more than one ${id}`);
  }
}

/** Whoever comes along a pavement gets past everything on it. */
function checkPavements({ street, town: { things } }: Content, report: Report): void {
  things.forEach(({ shape, x, z, solid }, i) => {
    if (!solid) return;
    for (const [from, to] of [street.pavement, street.farPavement]) {
      if (z <= from || z >= to) continue;
      if (Math.max(z - solid[1] - from, to - z - solid[1]) < PASSAGE) report(`town.things[${i}]`, `(${shape}) leaves less than ${PASSAGE} metres of the pavement`);
      for (const [k, other] of things.entries()) {
        if (k >= i || !other.solid || other.z <= from || other.z >= to || Math.abs(other.x - x) > other.solid[0] + solid[0] + 0.5) continue;
        const free = Math.abs(other.z - z) - other.solid[1] - solid[1];
        if (free < PASSAGE && free > 0) report(`town.things[${i}]`, `(${shape}) and town.things[${k}] (${other.shape}) leave less than ${PASSAGE} metres between them`);
      }
    }
  });
}
