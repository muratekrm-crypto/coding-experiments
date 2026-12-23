// What the view shows of a trip (src/app/game.ts): the place it starts from, then the place it goes to, and nothing
// between them. The rules set the player down at the far end on the trip's last tick; a frame drawn between two ticks
// eases from the one to the next, which for that one tick would be a sweep over half the donut, and a tube's picture
// that lifts before it would show the place left behind. The real game runs here on a stub page (stubpage.ts), drawn
// at 144 Hz, so that most frames fall between two ticks.

import { beforeAll, describe, expect, it } from 'vitest';
import { TRAVEL } from '../../src/content/travel.ts';
import { surfDist } from '../../src/sim/geom.ts';
import { applyCommand, neutralInput, zipAnchor, type Command, type Sim } from '../../src/sim/index.ts';
import { goodSpot, newSim, own } from './helpers.ts';
import { openGame, openStubPage } from './stubpage.ts';

const HZ = 144;

interface Seen {
  u: number;
  v: number;
  trip: number;
  t: number;
}

/** Everything the renderer is asked to draw from the frame before `cmd` until a while after the trip it starts is over. */
async function ride(sim: Sim, cmd: Command, set: { tubeFade?: boolean; reducedMotion?: boolean }): Promise<{ seen: Seen[]; from: Seen; to: { u: number; v: number } }> {
  const g = await openGame(sim);
  Object.assign(g.settings.s, set);
  const seen: Seen[] = [];
  const draw = g.renderer.frame.bind(g.renderer);
  g.renderer.frame = (s, view, dt): void => {
    seen.push({ u: view.u, v: view.v, trip: view.trip, t: view.tripT });
    draw(s, view, dt);
  };
  g.game.autopilot = (out) => void Object.assign(out, neutralInput());
  for (let k = 0; k < 6; k++) g.game.frame(1 / HZ);
  const from = seen[seen.length - 1];
  g.controls.queue(cmd);
  g.game.frame(1 / 60);
  const p = sim.s.p;
  expect(p.travelT, 'the trip did not start').toBeGreaterThan(0);
  const to = { u: p.travelU, v: p.travelV };
  for (let k = 0; k < 2000 && p.travelT > 0; k++) g.game.frame(1 / HZ);
  expect(p.travelT, 'the trip did not end').toBe(0);
  for (let k = 0; k < 12; k++) g.game.frame(1 / HZ);
  return { seen, from, to };
}

/** A shift with the tube pass and the zipline, and an inlet across the first zone, where the player stands. */
function shift(): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 1, 'legs.permits': 1, 'legs.tubePass': 1, 'legs.zipline': 1 });
  const at = goodSpot(sim, 'inlet', 14);
  expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: at.u, v: at.v })).toBe(true);
  Object.assign(sim.s.p, at);
  sim.ev.length = 0;
  return sim;
}

/** To the Pass. */
const TUBE: Command = { t: 'tube', to: 0 };
const ZIP: Command = { t: 'zip' };

/** Trips by how they are shown: the view's kind (View.trip), the command, whether it starts at a tower of the zipline, and the settings. */
const TRIPS: [name: string, kind: number, cmd: Command, zip: boolean, set: { tubeFade?: boolean; reducedMotion?: boolean }][] = [
  ['a tube', 1, TUBE, false, {}],
  ['a tube as a plain fade', 3, TUBE, false, { tubeFade: true }],
  ['a tube with reduced motion', 3, TUBE, false, { reducedMotion: true }],
  ['the zipline', 2, ZIP, true, {}],
  ['the zipline with reduced motion', 3, ZIP, true, { reducedMotion: true }],
];

describe('the view of a trip', () => {
  beforeAll(openStubPage);

  it.each(TRIPS)('shows where %s starts and where it goes, and no place between', async (_name, kind, cmd, zip, set) => {
    const sim = shift();
    if (zip) Object.assign(sim.s.p, zipAnchor(0));
    const { seen, from, to } = await ride(sim, cmd, set);
    expect(surfDist(from.u, from.v, to.u, to.v)).toBeGreaterThan(5);
    const at = (x: Seen): string => (x.u === from.u && x.v === from.v ? 'start' : x.u === to.u && x.v === to.v ? 'end' : `u ${x.u}, v ${x.v}`);
    const under = seen.filter((x) => x.trip !== 0);
    expect(new Set(under.map((x) => x.trip))).toEqual(new Set([kind]));
    // drawn from end to end, a frame at least every hundredth of the way
    const secs = (cmd === TUBE ? TRAVEL.tubeTicks : TRAVEL.zipTicks) / 60;
    expect(under.length).toBeGreaterThan(secs * HZ * 0.95);
    // every frame, before, under way and after, is at the one end or at the other
    expect(new Set(seen.map(at))).toEqual(new Set(['start', 'end']));
    // and it goes over once: in the middle, where a tube or a fade hides the world; the zipline's camera crosses by
    // itself, from the place the view has, so that stays until the player is set down
    const over = seen.findIndex((x) => at(x) === 'end');
    expect(seen.slice(over).every((x) => at(x) === 'end')).toBe(true);
    if (kind === 2) expect(seen[over].trip).toBe(0);
    else expect(seen[over].t).toBeCloseTo(0.5, 1);
  });
});
