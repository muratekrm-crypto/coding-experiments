/**
 * What happened to a car while it was away, one line for each trouble. The bare facts, for bots and
 * for whoever writes what an owner makes of them.
 */
import type { Mishap, Reaction, Trouble } from '../../sim/car/age.ts';
import type { CarSpec, SlotId } from '../../sim/car/types.ts';
import { materials } from '../materials.ts';
import { things } from '../things.ts';

const FLUIDS = { coolant: 'water', oil: 'oil', fuel: 'petrol', brake: 'brake fluid' };

const THEN: Record<Reaction, string> = {
  'drove on': 'they drove on', stopped: 'they stopped and let it cool down', 'got help': 'somebody had to push',
  stranded: 'they went no further',
};

function happened(what: Mishap, name: (slot: SlotId) => string): string {
  switch (what.type) {
    case 'engine.started': return 'The engine started';
    case 'engine.died': return 'The engine died';
    case 'engine.boiled': return 'It boiled over';
    case 'gasket.blown': return `${name(what.slot)}: blown`;
    case 'hose.burst': return `${name(what.slot)}: burst`;
    case 'belt.thrown': return `${name(what.slot)}: thrown off`;
    case 'cylinder.dead': return `Cylinder ${what.cylinder} went dead, its plug soaked`;
    case 'patch.failed': return `${name(what.slot)}: the ${materials[what.material]!.name} ${materials[what.material]!.dies[what.why]}`;
    case 'thing.struck': return `${name(what.slot)}: hit by ${things[what.what]!.name}`;
    case 'thing.lost': return `They lost ${things[what.what]!.name} on the road`;
    case 'start.failed': return what.cranks ? "It turned over but wouldn't catch" : "The starter wouldn't turn";
    case 'fluid.topped': return `They poured in ${what.litres.toFixed(1)} litres of ${FLUIDS[what.fluid]}`;
  }
}

/** "Plug lead 2: the insulating tape let go in the wet, on day 3 after 11 km, in the rain; they drove on." */
export function recount({ what, day, km, rain, times, last, then }: Trouble, car: CarSpec): string {
  const when = `on day ${day}${km < 0.5 ? '' : ` after ${km.toFixed(0)} km`}${rain ? ', in the rain' : ''}`;
  const again = times === 1 ? '' : `, ${times} times until day ${last}`;
  const story = `${happened(what, (slot) => car.slots[slot]!.name)}, ${when}${again}`;
  return what.type === 'fluid.topped' ? `${story}.` : `${story}; ${THEN[then]}.`;
}
