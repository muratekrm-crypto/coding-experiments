/**
 * How people walk, on the plan:
 *   grid    where one can walk: fat points for everybody, small ones only on foot, crosses only sideways
 *   routes  the way everybody has ahead of them, and where they are going to stand
 *   feet    shoulders from above in the colour of what the legs do: stand, walk green, turn yellow, squeeze red, shuffle blue
 *   queues  the lines in front of the tills with their places, and doors in use
 */
import type { Ink } from '../../data/types';
import type { Point } from '../../shared/grid';
import { forward } from '../../shared/heading';
import { needOf, waysFor } from '../../sim/nav/floor';
import { GROUND, POINTS, pointOf } from '../../sim/nav/grid';
import { lengthOf, lineAt, onLine } from '../../sim/nav/line';
import type { Body, Gait } from '../../sim/state/people';
import type { Derived, WorldState } from '../../sim/types';
import type { PlanLayer } from './layers';
import type { Pen } from './pen';

const GAIT_INK: Record<Gait, Ink> = { stand: 'soot', walk: 'bottle', turn: 'mustard', squeeze: 'tomato', shuffle: 'sea' };
const ROUTE_INKS: Ink[] = ['berry', 'sea', 'bottle', 'tomato', 'cocoa', 'teal', 'plum', 'mustard'];

export const gridLayer: PlanLayer = {
  id: 'grid',
  draw(pen, state, derived) {
    const floor = derived.walkFloor;
    const wide = waysFor(floor, { radius: 0.5, role: 'staff' });
    const slim = waysFor(floor, { radius: 0.28, role: 'staff' });
    for (let node = 0; node < POINTS; node++) {
      if (!slim.cost[node]) continue;
      const at = pointOf(node);
      const isStore = floor.grid.ground[node] === GROUND.storage;
      if (wide.cost[node]) pen.circle(at, 0.045, { fill: isStore ? 'clay' : 'bottle' });
      else if ((floor.clear[node] ?? 0) > needOf(0.28) + 0.06) pen.circle(at, 0.025, { fill: isStore ? 'clay' : 'bottle' });
      else cross(pen, at, 0.04, 'tomato');
    }
  },
};

export const routesLayer: PlanLayer = {
  id: 'routes',
  draw(pen, state) {
    for (const body of Object.values(state.bodies)) {
      const walk = state.walking.walks[body.id];
      if (!walk) continue;
      const ink = ROUTE_INKS[body.id % ROUTE_INKS.length] as Ink;
      const ahead: Point[] = [{ x: body.x, z: body.z }];
      for (let i = 2 * Math.ceil(walk.at); i < walk.route.length; i += 2) ahead.push({ x: walk.route[i] as number, z: walk.route[i + 1] as number });
      if (ahead.length > 1) pen.path(ahead, { line: ink, width: 2, alpha: 0.85, ...(walk.aside ? { dash: [3, 3] as [number, number] } : {}) });
      if (walk.post && !walk.there) cross(pen, walk.post, 0.07, ink);
    }
  },
};

export const feetLayer: PlanLayer = {
  id: 'feet',
  over: true,
  draw: drawFeet,
};

export const queuesLayer: PlanLayer = {
  id: 'queues',
  draw(pen, state, derived) {
    drawLines(pen, state, derived);
    for (const door of derived.walkFloor.grid.doors) {
      const used = state.walking.doors[door.id];
      const at = { x: door.x, z: door.z };
      pen.circle(at, door.width / 2, { line: used?.users.length ? 'tomato' : 'clay', dash: [2, 3] });
      if (used) pen.text(`${Math.round(used.open * 100)} %, ${used.users.map(({ id }) => id).join(' ') || 'nobody'}`, at, { size: 10, on: 'milk' });
    }
  },
};

function drawLines(pen: Pen, state: WorldState, derived: Derived): void {
  const floor = derived.walkFloor;
  for (const piece of Object.values(state.shop.furniture)) {
    const line = lineAt(state, floor, piece.id);
    if (!line) continue;
    pen.path(line.points, { line: 'mustard', width: 3 });
    for (let far = 0; far <= lengthOf(line); far += 0.68) pen.circle(onLine(line, far, 0), 0.05, { fill: 'mustard', line: 'ink' });
    state.walking.queues[piece.id]?.line.forEach(({ far }, place) => {
      pen.text(String(place + 1), onLine(line, Math.min(far, lengthOf(line)), place), { size: 11, bold: true, on: 'butter' });
    });
  }
}

/** Shoulders and basket from above, so that one sees who has turned sideways. */
function drawFeet(pen: Pen, { bodies }: WorldState): void {
  for (const body of Object.values(bodies)) {
    const [wide, deep] = body.radius > 0.35 ? [0.3, 0.5] : [body.radius * 0.85, 0.15];
    pen.circle(body, body.radius, { fill: 'milk', alpha: 0.75 });
    pen.path(oval(body, wide, deep), { fill: GAIT_INK[body.gait], line: 'ink' });
    const nose = forward(body.heading);
    pen.circle({ x: body.x + nose.x * 0.08, z: body.z + nose.z * 0.08 }, 0.07, { fill: 'milk' });
    if (body.waitsFor !== null) pen.text(`waits for ${body.waitsFor || 'player'}`, { x: body.x, z: body.z - 0.4 }, { size: 9, on: 'butter' });
  }
}

function oval({ x, z, heading }: Body, wide: number, deep: number): Point[] {
  const ahead = forward(heading);
  return Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    const [side, front] = [Math.cos(angle) * wide, Math.sin(angle) * deep];
    return { x: x + ahead.x * front + ahead.z * side, z: z + ahead.z * front - ahead.x * side };
  });
}

function cross(pen: Pen, { x, z }: Point, size: number, ink: Ink): void {
  pen.path([{ x: x - size, z: z - size }, { x: x + size, z: z + size }], { line: ink, width: 1.5 });
  pen.path([{ x: x - size, z: z + size }, { x: x + size, z: z - size }], { line: ink, width: 1.5 });
}
