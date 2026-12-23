/** What every golden save has to do in every later build. */
import { loadSim, STATE_VERSION } from '../../src/sim/kernel';
import type { Sim } from '../../src/sim/types';
import { revive } from '../../src/save/revive';
import { audit } from '../../src/test/audit';
import { playDay } from './play';
import { newInShape, shapeOf } from './shape';

/**
 * Opens a golden save of version `from`, compares what it is made of with `today`, a shop that this build has begun
 * itself, and plays it to the next morning. Returns what is wrong, one sentence each.
 */
export async function checkGolden(name: string, text: string, from: number, today: Sim): Promise<string[]> {
  const { state } = await revive(text);
  const sim = loadSim(state);
  const news = newInShape(shapeOf(sim.state), shapeOf(today.state));
  if (news.length > 0) {
    const next =
      from === STATE_VERSION
        ? `Raise STATE_VERSION in src/sim/kernel.ts to ${STATE_VERSION + 1} and write migration ${STATE_VERSION} in src/save/migrations.ts, which gives it to them.`
        : `The migrations from version ${from} on in src/save/migrations.ts have to give it to them.`;
    return news.map((what) => `${what}, and shops like ${name} do not have it that way. ${next} How: docs/architecture.md, 10.`);
  }
  playDay(sim);
  const stuck = Object.values(sim.state.tills).flatMap(({ visits }) => visits).map(({ customer }) => `${customer} still stands at the till`);
  return [...audit(sim), ...stuck].map((mistake) => `${name}, a day later: ${mistake}`);
}
