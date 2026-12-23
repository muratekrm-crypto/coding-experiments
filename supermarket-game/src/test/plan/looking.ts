/**
 * What people see at this moment, on the plan: a line from every pair of eyes to what they are on, thick while they
 * think about it; a ring round what they are after; what each one is doing, and how much of the list they have.
 */
import type { Ink } from '../../data/types';
import type { Rect } from '../../shared/grid';
import { views } from '../../sim/look/report';
import { shelvesOf } from '../../sim/look/shelves';
import type { Shopper } from '../../sim/state/shoppers';
import type { WorldState } from '../../sim/types';
import type { PlanLayer } from './layers';
import type { Pen } from './pen';

const KIND_INK: Record<Shopper['kind'], Ink> = { commuter: 'sea', pensioner: 'plum', parent: 'bottle', schoolchild: 'tomato' };

export const gazeLayer: PlanLayer = {
  id: 'gaze',
  over: true,
  draw(pen, state, derived) {
    const { byId } = shelvesOf({ state, derived });
    for (const { id, from, to, isThinking } of views({ state, derived })) {
      const shopper = state.shoppers[id] as Shopper;
      const ink = KIND_INK[shopper.kind];
      if (to) {
        pen.path([from, to], { line: ink, width: isThinking ? 3 : 1.5, alpha: isThinking ? 0.9 : 0.7, ...(isThinking ? {} : { dash: [4, 3] as [number, number] }) });
        pen.circle(to, isThinking ? 0.09 : 0.05, { fill: ink });
      }
      const aim = shopper.aim && byId.get(shopper.aim.slot);
      if (aim) pen.circle(aim, 0.13, { line: ink, width: 2 });
    }
    drawCaptions(pen, state);
  },
  front(state, derived) {
    const all = views({ state, derived });
    return (pen, { id: slot, area }) => {
      const eyes = all.filter((view) => view.slot === slot);
      eyes.forEach(({ id }, i) => {
        const ink = KIND_INK[(state.shoppers[id] as Shopper).kind];
        const inset = (1 + 3 * i) / pen.scale;
        pen.rect({ x: [area.x[0] + inset, area.x[1] - inset], z: [area.z[0] + inset, area.z[1] - inset] }, { line: ink, width: 3 });
        pen.text(String(id), { x: area.x[0] + (14 + 26 * i) / pen.scale, z: area.z[0] + 9 / pen.scale }, { size: 10, bold: true, on: ink });
      });
    };
  },
  notes: () => [
    'What people see',
    'A line runs from the eyes to what they are on; it is thick while they think about it.',
    'The same slots have a frame on the shelves, with the number of whoever looks.',
    'A ring is round what they are after.',
    'Captions: what they do, how much of the list they have, + for a treat.',
    'Blue commuter, purple pensioner, green parent, red schoolchild.',
  ],
};

/** Every caption stands where it covers no other one, and nobody. */
function drawCaptions(pen: Pen, { bodies, shoppers }: WorldState): void {
  const pixel = 1 / pen.scale;
  const people = Object.values(bodies);
  // The number that is drawn below everybody.
  const taken: Rect[] = people.map(({ x, z, radius }) => rectAt(x, z + radius + 9 * pixel, 24 * pixel, 14 * pixel));
  for (const shopper of Object.values(shoppers)) {
    const body = bodies[shopper.id];
    if (!body) continue;
    const caption = captionOf(shopper);
    const [w, h] = [(caption.length * 5.3 + 6) * pixel, 15 * pixel];
    const [beside, below] = [body.radius + w / 2 + 0.05, body.radius + 16 * pixel + h / 2];
    const above = body.radius + 0.08 + h / 2;
    const places: [number, number][] = [
      [0, below], [0, -above], [beside, 0], [-beside, 0], [0, below + h], [0, -above - h], [beside, below], [-beside, below], [beside, -above], [-beside, -above], [0, below + 2 * h],
    ];
    const covered = (place: Rect) =>
      20 * taken.filter((other) => overlap(place, other)).length + 8 * people.filter((other) => other !== body && overlap(place, rectAt(other.x, other.z, 1.5 * other.radius, 1.5 * other.radius))).length;
    const [free] = places
      .map(([dx, dz], i) => ({ x: body.x + dx, z: body.z + dz, price: covered(rectAt(body.x + dx, body.z + dz, w, h)) + i, isFar: i > 3 }))
      .toSorted((a, b) => a.price - b.price);
    if (!free) continue;
    taken.push(rectAt(free.x, free.z, w, h));
    if (free.isFar) pen.path([body, free], { line: KIND_INK[shopper.kind], width: 1, alpha: 0.6 });
    pen.text(caption, free, { size: 10, on: KIND_INK[shopper.kind] });
  }
}

function captionOf({ doing, needs, record }: Shopper): string {
  const got = needs.filter(({ end }) => end === 'got').length;
  return `${doing} ${got}/${needs.length}${record.whims > 0 ? '+' : ''}`;
}

const rectAt = (x: number, z: number, w: number, h: number): Rect => ({ x: [x - w / 2, x + w / 2], z: [z - h / 2, z + h / 2] });
const overlap = (a: Rect, b: Rect) => a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1];
