/**
 * How the day went, on the plan. It is the day that runs, or the last one until somebody has come:
 *   looks  a dot for every slot, the lowest board nearest to its shelf: the bigger, the more often noticed; red if nobody
 *          has, green if something was sold. The shelves seen from the front are as bright as people have noticed them
 *   paths  the floor the darker the more people walked there, with rings where they stood
 */
import { groups, products } from '../../data/index';
import { misses, type Miss } from '../../sim/state/looks';
import type { World } from '../../sim/look/heights';
import { darkestCorner, dayInTalk, floorUse, missedGoods, mostLookedAtNeverBought } from '../../sim/look/report';
import { daySheet } from '../../sim/state/daysheet';
import { formatMoney } from '../../shared/money';
import { headingOfTurn, forward } from '../../shared/heading';
import { slotAt } from '../../sim/state/displays';
import type { DayStats } from '../../sim/state/stats';
import type { PlanLayer } from './layers';

const mostNoticed = ({ slots }: DayStats) => Math.max(1, ...Object.values(slots).map(({ noticed }) => noticed));

export const looksLayer: PlanLayer = {
  id: 'looks',
  draw(pen, state, derived) {
    const { stats } = dayInTalk({ state, derived });
    const most = mostNoticed(stats);
    for (const place of derived.slots.values()) {
      if (!slotAt(state.shop, place)?.product) continue;
      const { noticed = 0, sold = 0 } = stats.slots[place.id] ?? {};
      const ahead = forward(headingOfTurn(place.front.rot));
      const row = Math.round((place.front.y - 0.14) / 0.38);
      const far = 0.1 + row * 0.17;
      const at = { x: place.front.x + ahead.x * far, z: place.front.z + ahead.z * far };
      pen.circle(at, 0.03 + 0.07 * Math.sqrt(noticed / most), { fill: noticed === 0 ? 'tomato' : sold > 0 ? 'bottle' : 'mustard', line: 'soot', width: 0.5 });
    }
  },
  front(state, derived) {
    const { stats } = dayInTalk({ state, derived });
    const most = mostNoticed(stats);
    return (pen, { id, area }) => {
      const place = derived.slots.get(id);
      if (!place || !slotAt(state.shop, place)?.product) return;
      const { noticed = 0, sold = 0 } = stats.slots[id] ?? {};
      pen.rect(area, { fill: 'soot', alpha: 0.82 * (1 - Math.sqrt(noticed / most)) });
      const at = { x: (area.x[0] + area.x[1]) / 2, z: (area.z[0] + area.z[1]) / 2 };
      const isWide = (area.x[1] - area.x[0]) * pen.scale > 40;
      pen.text(sold > 0 && isWide ? `${noticed} › ${sold}` : String(noticed), at, { size: isWide ? 11 : 9, bold: true, on: noticed === 0 ? 'tomato' : sold > 0 ? 'bottle' : 'mustard' });
    };
  },
  notes: (state, derived) => ['How the day went', ...wordsAbout({ state, derived })],
};

/** A summary like the one the day sheet makes of it. */
function wordsAbout(world: World): string[] {
  const { looks } = dayInTalk(world);
  const { visits } = looks;
  if (visits.count === 0) return ['Nobody has been here yet.'];
  const part = (sum: number) => Math.round(sum / visits.count);
  const missed = new Map<Miss, number>();
  for (const { why, count } of missedGoods(world)) missed.set(why, (missed.get(why) ?? 0) + count);
  const got = Object.values(looks.lists).reduce((sum, row) => sum + (row.got ?? 0), 0);
  const wanted = [...missed.values()].reduce((sum, count) => sum + count, got);
  const reasons = misses.filter((why) => missed.has(why)).toSorted((a, b) => (missed.get(b) ?? 0) - (missed.get(a) ?? 0));
  const worst = missedGoods(world)[0];
  const [unsold, corner] = [mostLookedAtNeverBought(world), darkestCorner(world)];
  const takings = daySheet(world.state, looks.day)?.takings ?? 0;
  return [
    'On the shelves: how many noticed it › units sold. Dark is what few have noticed.',
    `${visits.count} visits, takings ${formatMoney(takings)}. ${visits.good} went well, ${visits.bad} badly${visits.turnedAway > 0 ? `, ${visits.turnedAway} did not get in` : ''}.`,
    `Score ${part(visits.score)}: found ${part(visits.found)}, price ${part(visits.price)}, waiting ${part(visits.waiting)}, service ${part(visits.service)}, shop ${part(visits.shop)}.`,
    `Found ${got} of the ${wanted} things on their lists.`,
    ...(worst ? [`The rest: ${reasons.map((why) => `${why.replaceAll('_', ' ')} ${missed.get(why)}`).join(', ')}.`] : []),
    ...(worst ? [`Missed most: ${groups.get(worst.group).name.toLowerCase()} (${worst.why.replaceAll('_', ' ')}).`] : []),
    ...(unsold ? [`Most looked at, never bought: ${products.get(unsold.product).name.toLowerCase()}, ${unsold.looks} looks, ${unsold.verdict.replaceAll('_', ' ')}.`] : []),
    ...(corner ? [`Darkest: shelf ${corner.piece}, light ${corner.light.toFixed(2)}.`] : []),
  ];
}

export const pathsLayer: PlanLayer = {
  id: 'paths',
  draw(pen, state, derived) {
    const { size, cells } = floorUse({ state, derived });
    for (const { x, z, part } of partsOf(cells, 'walked')) {
      pen.rect({ x: [x - size / 2, x + size / 2], z: [z - size / 2, z + size / 2] }, { fill: 'sea', alpha: 0.1 + 0.6 * part });
    }
    for (const { x, z, part } of partsOf(cells, 'stood')) pen.circle({ x, z }, (size / 2) * Math.sqrt(part), { line: 'berry', width: 2, alpha: 0.9 });
  },
  notes: () => ['Where people were', 'The bluer the floor, the more walked there.', 'Rings show where they stood, and how long.'],
};

/** The part is 1 where most people were, leaving out the busiest places, which are the till and the door. */
function partsOf(cells: ReturnType<typeof floorUse>['cells'], how: 'walked' | 'stood'): { x: number; z: number; part: number }[] {
  const used = cells.filter((cell) => cell[how] > 0);
  const most = used.map((cell) => cell[how]).toSorted((a, b) => b - a)[Math.floor(used.length / 20)] ?? 1;
  return used.map((cell) => ({ x: cell.x, z: cell.z, part: Math.min(1, cell[how] / most) }));
}
