/**
 * How goods stand in a paper bag, so that whoever packs it sees them. They stand side by side for as long as there is room
 * for them, shoved together if need be, and with their tops near the rim: what is under them nobody sees. Only when nothing
 * more fits beside them does the next one go on top, where it hides least, and what is under it sinks. The bag is
 * art/goods/bag_paper.py. No three.js here.
 */
import { BAG, CALM, isTight, lightAt, lie, WAYS, type Lying, type Size } from './contents';

type Box = Lying['box'];
type Spot = Pick<Box, 'x' | 'z' | 'w' | 'd'>;
/** A way to stand, with the room it takes and what speaks against it. */
interface Stance {
  way: (typeof WAYS)[number];
  w: number;
  d: number;
  high: number;
  against: number;
}
/** How all of them could stand: those that are there already in their order, and the new one behind them. */
interface Plan {
  boxes: Box[];
  stance: Stance;
  worth: number;
  /** One that was to be seen would not be any more, or the new one is not. */
  isHiding: boolean;
}

/** Half the room inside, at most: with a belly it is as wide as that. */
const HALF = { x: 0.1232, z: 0.078 };
/** So high is the top of everything that is not too tall for it; and nothing is higher than that while it is packed. */
const LEVEL = 0.235;
const HIGHEST = 0.345;
/** One looks down on it at 45°, and from there it is so many cells wide and high; what is lower than the first of them is behind the paper. */
const VIEW = { cell: 0.0125, columns: 20, rows: 21, from: BAG.h - BAG.d / 2 };
/** So much of what one could see of a thing is enough to know it by, and with less than this one would not know it. */
const ENOUGH = 0.36;
const LITTLE = 0.15;
/** Metres from one place that is tried to the next. */
const STEP = 0.024;
/** Places that are tried before goods are said not to fit beside each other, and ways to do it that are looked at. */
const TRIES = 1500;
const FOUND = 24;
/** Two that touch are not in each other. */
const TOUCH = 0.0008;
/** What it costs, against one thing that is out of sight: a metre that the others are shoved; to turn one; to stand on others; and to have a side in common with something that is in the same place. */
const COSTS = { shove: 1.2, turn: 0.15, top: 0.1, flush: 0.3 };
const FLUSH = 0.0015;

const isApart = (a: Spot, b: Spot): boolean => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - TOUCH || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - TOUCH;

function stancesOf(size: Size): Stance[] {
  const isBottle = size.h > 1.9 * Math.max(size.w, size.d);
  return WAYS.map((way) => {
    const [w, high, d] = way.take(size) as [number, number, number];
    const lies = way.kind === 'up' ? 0 : isBottle ? 0.6 : way.kind === 'flat' ? 0.1 : 0.14;
    // Whoever packs sees the broad side of it, if there is room for that.
    return { way, w, d, high, against: lies + w * d * 3 + Math.max(0, d - w) * 0.4 + Math.max(0, high - 0.3) * 4 };
  }).filter(({ w, d }) => w <= 2 * HALF.x + TOUCH && d <= 2 * HALF.z + TOUCH);
}

/** What is under something else is no higher than that lets it, unless it is on the floor already. From the last one to the first. */
function settle(boxes: readonly Box[]): void {
  for (let k = boxes.length - 1; k >= 0; k--) {
    const box = boxes[k] as Box;
    let { top } = box;
    for (let i = k + 1; i < boxes.length; i++) if (!isApart(box, boxes[i] as Box)) top = Math.min(top, (boxes[i] as Box).foot);
    lift(box, Math.max(BAG.floor - box.foot, top - box.top));
  }
  // Two that are pressed onto the floor in the same place are not as high as each other: one would see stripes of both.
  for (const [k, box] of boxes.entries()) for (const other of boxes.slice(0, k)) if (Math.abs(other.top - box.top) < FLUSH && !isApart(box, other)) lift(box, 2 * FLUSH);
}

function lift(box: Box, by: number): void {
  box.top += by;
  box.foot += by;
}

/** How much one sees of each of them from behind the counter, against what there would be to see without the others and the paper. */
function seen(boxes: readonly Box[]): number[] {
  const counts = boxes.map(() => 0);
  const { cell, columns, rows, from } = VIEW;
  for (let column = 0; column < columns; column++) {
    const x = (column + 0.5 - columns / 2) * cell;
    const there: number[] = [];
    for (const [k, box] of boxes.entries()) if (Math.abs(x - box.x) < box.w / 2) there.push(k);
    if (there.length === 0) continue;
    for (let row = 0; row < rows; row++) {
      // The height of a line of sight where it is over the middle of the bag.
      const up = from + (row + 0.5) * cell;
      let [nearest, least] = [-1, Infinity];
      for (const k of there) {
        const { z, d, top, foot } = boxes[k] as Box;
        const near = z - d / 2;
        if (up < foot + near || up > top + near + d) continue;
        const far = up < top + near ? 2 * near - up : up - 2 * top;
        if (far < least) [nearest, least] = [k, far];
      }
      if (nearest >= 0) (counts[nearest] as number)++;
    }
  }
  return boxes.map(({ w, d, top, foot }, k) => ((counts[k] as number) * cell * cell) / (w * (d + Math.min(0.05, top - foot))));
}

export class Bagful {
  private readonly lying: Lying[] = [];

  clear(): void {
    this.lying.length = 0;
  }

  /** Something else was taken out: this one still lies here. */
  keep(one: Lying): void {
    this.lying.push(one);
  }

  /** A place for one more. There is always one: others may be shoved aside for it, or sink. */
  add(size: Size): Lying | null {
    const { lying } = this;
    const stances = stancesOf(size);
    if (stances.length === 0) return null;
    const boxes = lying.map(({ box }) => box);
    const better = (one: Plan | null, other: Plan | null) => (other && (!one || other.worth > one.worth) ? other : one);
    let plan = better(this.besides(stances, boxes), this.shoved(stances));
    // On top only if somebody would be out of sight otherwise.
    if (!plan || plan.isHiding) plan = better(plan, this.onTop(stances, boxes)) as Plan;
    for (const [k, one] of lying.entries()) moveTo(one, plan.boxes[k] as Box);
    const { x, z, foot } = plan.boxes.at(-1) as Box;
    const one = lie(size, plan.stance.way, { x, y: foot, z }, BAG);
    lying.push(one);
    const shares = seen(plan.boxes);
    for (const [k, each] of lying.entries()) each.isHidden = (shares[k] as number) < LITTLE;
    return one;
  }

  /** The bag is lifted, and the cords come together over it: whatever is in their way sinks. */
  shut(): void {
    for (const one of this.lying) {
      const { box } = one;
      let least = Math.abs(box.x) - box.w / 2 < BAG.arm.half ? BAG.arm.under : Infinity;
      for (const part of [-0.5, 0, 0.5]) for (const other of [-0.5, 0, 0.5]) least = Math.min(least, BAG.roomAbove(box.x + part * box.w, box.z + other * box.d));
      const to = { ...box };
      lift(to, -Math.min(box.foot - BAG.floor, Math.max(0, box.top - least)));
      moveTo(one, to);
    }
    const boxes = this.lying.map(({ box }) => ({ ...box }));
    settle(boxes);
    for (const [k, one] of this.lying.entries()) moveTo(one, boxes[k] as Box);
  }

  /** The others stay as they are, and it is not over any that is to be seen. */
  private besides(stances: readonly Stance[], boxes: readonly Box[]): Plan | null {
    const shown = this.lying.filter(({ isHidden }) => !isHidden).map(({ box }) => box);
    return this.best(stances, boxes, 0, (spot) => shown.every((box) => isApart(box, spot)));
  }

  /** It is over others. */
  private onTop(stances: readonly Stance[], boxes: readonly Box[]): Plan | null {
    return this.best(stances, boxes, COSTS.top, (spot) => boxes.some((box) => !isApart(box, spot)));
  }

  private best(stances: readonly Stance[], boxes: readonly Box[], costs: number, isMeant: (spot: Spot) => boolean): Plan | null {
    let best: Plan | null = null;
    for (const stance of stances) {
      for (const [x, z] of placesFor(stance)) {
        const spot = { x, z, w: stance.w, d: stance.d };
        if (!isMeant(spot)) continue;
        const plan = this.judge(boxes, spot, stance, costs, best?.worth);
        if (plan) best = plan;
      }
    }
    return best;
  }

  /** The others close ranks for it, or are turned if that is not enough. */
  private shoved(stances: readonly Stance[]): Plan | null {
    const { lying } = this;
    const shown = lying.flatMap(({ isHidden }, k) => (isHidden ? [] : [k]));
    if (shown.length === 0) return null;
    const own = stances.filter(({ way }) => way.kind === 'up');
    let best: Plan | null = null;
    for (const [mayTurn, half] of [[false, CALM], [true, CALM], [false, HALF], [true, HALF]] as const) {
      const ways = shown.map((k) => {
        const { box: { w, d } } = lying[k] as Lying;
        return mayTurn ? [{ w, d }, { w: d, d: w }] : [{ w, d }];
      });
      closeRanks([own, ...ways], half, (spots) => {
        const boxes = lying.map(({ box }) => ({ ...box }));
        let moved = 0;
        for (const [i, k] of shown.entries()) {
          const [box, spot] = [boxes[k] as Box, spots[i + 1] as Spot];
          moved += Math.hypot(spot.x - box.x, spot.z - box.z) * COSTS.shove + (Math.abs(spot.w - box.w) > TOUCH ? COSTS.turn : 0);
          Object.assign(box, spot);
        }
        const [mine] = spots as [Spot];
        const stance = own.find(({ w }) => Math.abs(w - mine.w) < TOUCH) as Stance;
        best = this.judge(boxes, mine, stance, moved, best?.worth) ?? best;
      });
      if (best) return best;
    }
    return best;
  }

  /** What it would look like, and how good that is. null: not better than `least`. */
  private judge(others: readonly Box[], { x, z, w, d }: Spot, { high, against, ...rest }: Stance, costs: number, least = -Infinity): Plan | null {
    // To one end and to the far side: there it leaves most room for others, and hides none of them.
    let worth = z * 0.5 - (HALF.x - Math.abs(x) - w / 2) * 0.35 - (isTight({ x, z, w, d }) ? 0.12 : 0) - against - costs;
    // What was there first is what one has seen for longest.
    const weightOf = (k: number) => 1 + (0.1 * k) / (others.length + 1);
    if (worth + others.reduce((sum, _, k) => sum + weightOf(k) + 0.2, weightOf(others.length) + 0.2) <= least) return null;
    const boxes = others.map((box) => ({ ...box }));
    const mine: Box = { x, z, w, d, top: 0, foot: 0 };
    const under = boxes.reduce((most, box) => (isApart(box, mine) ? most : Math.max(most, box.top)), BAG.floor);
    mine.top = Math.max(BAG.floor + high, Math.min(HIGHEST, Math.max(LEVEL, under + high)));
    mine.foot = mine.top - high;
    boxes.push(mine);
    settle(boxes);
    worth -= Math.max(0, mine.top - LEVEL) * 0.5;
    for (const box of boxes) if (box !== mine && box.top > mine.foot + TOUCH && sharesSide(box, mine)) worth -= COSTS.flush;
    const shares = seen(boxes);
    for (const [k, share] of shares.entries()) worth += weightOf(k) * Math.min(1, share / ENOUGH) + 0.2 * Math.min(1, share);
    if (worth <= least) return null;
    const isHiding = this.lying.some(({ isHidden }, k) => !isHidden && (shares[k] as number) < LITTLE) || (shares.at(-1) as number) < LITTLE;
    return { boxes, stance: { high, against, ...rest }, worth, isHiding };
  }
}

/** Both would be seen at once in the same place, a stripe of this one and a stripe of that. */
function sharesSide(a: Box, b: Box): boolean {
  if (isApart(a, b)) return false;
  return [a.x - a.w / 2 - b.x + b.w / 2, a.x + a.w / 2 - b.x - b.w / 2, a.z - a.d / 2 - b.z + b.d / 2].some((gap) => Math.abs(gap) < FLUSH);
}

/** Its box is there now, and it with that. */
function moveTo(one: Lying, to: Box): void {
  const { box } = one;
  if (Math.abs(to.w - box.w) > TOUCH) {
    // A quarter of a turn around the middle of it.
    const [a, b, c, e] = one.turn;
    const s = Math.SQRT1_2;
    one.turn = [s * (a + c), s * (b + e), s * (c - a), s * (e - b)];
    [one.x, one.z] = [box.x + (one.z - box.z), box.z - (one.x - box.x)];
  }
  one.x += to.x - box.x;
  one.y += to.top - box.top;
  one.z += to.z - box.z;
  Object.assign(box, to);
  one.openness = lightAt(BAG, box.foot, box.top);
}

/** Places all over the bag for it, along the walls too, and not against the sides if it need not be. */
function* placesFor({ w, d }: { w: number; d: number }): Generator<[number, number]> {
  const toX = Math.max(0, (w <= 2 * CALM.x ? CALM.x : HALF.x) - w / 2);
  const toZ = Math.max(0, (d <= 2 * CALM.z ? CALM.z : HALF.z) - d / 2);
  const [columns, rows] = [Math.ceil((2 * toX) / STEP), Math.ceil((2 * toZ) / STEP)];
  for (let i = 0; i <= columns; i++) for (let k = 0; k <= rows; k++) yield [columns ? -toX + (2 * toX * i) / columns : 0, rows ? -toZ + (2 * toZ * k) / rows : 0];
}

/**
 * Places for all of these beside each other, each in one of its ways. Whatever fits at all still fits when everything is
 * pushed into one corner, so only the edges of walls and neighbours are tried; and what fits there fits in any other corner.
 */
function closeRanks(ways: readonly (readonly { w: number; d: number }[])[], half: { x: number; z: number }, tell: (spots: Spot[]) => void): void {
  const area = (one: readonly { w: number; d: number }[] | undefined) => (one?.[0] ? one[0].w * one[0].d : 0);
  if (ways.reduce((sum, one) => sum + area(one), 0) > 4 * half.x * half.z) return;
  const placed = new Map<number, Spot>();
  let [tries, found] = [0, 0];
  const next = (left: readonly number[]) => {
    if (left.length === 0) {
      found++;
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        tell(ways.map((_, k) => {
          const spot = placed.get(k) as Spot;
          return { ...spot, x: spot.x * sx, z: spot.z * sz };
        }));
      }
      return;
    }
    const there = [...placed.values()];
    for (const k of left) {
      for (const { w, d } of ways[k] ?? []) {
        for (const x of [-half.x, ...there.map((one) => one.x + one.w / 2)]) {
          for (const z of [-half.z, ...there.map((one) => one.z + one.d / 2)]) {
            const spot = { x: x + w / 2, z: z + d / 2, w, d };
            if (tries++ > TRIES || found >= FOUND) return;
            if (x + w > half.x + TOUCH || z + d > half.z + TOUCH || there.some((one) => !isApart(one, spot))) continue;
            placed.set(k, spot);
            next(left.filter((one) => one !== k));
            placed.delete(k);
          }
        }
      }
    }
  };
  next(ways.map((_, k) => k).toSorted((a, b) => area(ways[b]) - area(ways[a])));
}
