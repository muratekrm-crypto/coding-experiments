// Tuning aid: what is left of the first zones, minute by minute, for one model player.
// Usage: node tools/balance/zone-left.ts [model] [minutes] [every]
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TILES } from '../../src/sim/geom.ts';
import { runModel } from './sim-run.ts';
import type { PolicyId } from './models.ts';

const model = (process.argv[2] ?? 'steady') as PolicyId;
const minutes = Number(process.argv[3] ?? 60);
const every = Number(process.argv[4] ?? 5);
runModel(HOUSE_SEED, model, minutes * 60, (sim) => {
  const m = sim.s.tick / 3600;
  if (m % every !== 0) return;
  const parts: string[] = [];
  for (let z = 1; z <= 3; z++) {
    let open = 0;
    let small = 0;
    for (let t = 0; t < TILES; t++) {
      if (sim.world.tileZone[t] !== z || sim.s.tileDone[t] !== 0) continue;
      open++;
      if (sim.s.tileRem[t] < 0.25 * sim.world.tileStart[t]) small++;
    }
    parts.push(`z${z} ${sim.s.zoneRem[z]} left (${((100 * sim.s.zoneRem[z]) / sim.world.zoneStart[z]).toFixed(1)}%), ${open} tiles open (${small} under a quarter)`);
  }
  console.log(`${String(m).padStart(3)} min  ${parts.join('; ')}`);
});
