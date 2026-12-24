/**
 * Patches. A patch does its job as well as the material, the hand that put it on and the dirt under
 * it allow. It lives until what it has to bear has used it up: each limit takes its share of the
 * life, little when it is kept well within, a lot when it isn't, like bending a wire to and fro.
 *
 * The ratings of a material run from 0 to 5. The tables below say what a rating means.
 */
import { clamp, line, mix } from '../num.ts';
import { held, part, slotSpec } from './run.ts';
import type { CarRun } from './run.ts';
import { heatAt, jolts, rubbing, shaking, wetAt } from './places.ts';
import type {
  Fluid, Job, Limit, Material, MaterialId, PartState, PatchState, PlaceKind, SlotId, Surroundings,
} from './types.ts';

const LIMITS: readonly Limit[] = ['heat', 'pressure', 'water', 'petrol', 'oil', 'shaking'];

/** What a rating of 0, 1 .. 5 stands: °C, bar, and shares of being soaked or shaken. */
const STANDS: Record<Limit, readonly number[]> = {
  heat: [45, 80, 105, 450, 520, 900],
  pressure: [0.12, 0.45, 0.9, 1.7, 3.5, 60],
  water: [0.03, 0.12, 0.5, 3, 20, 100],
  petrol: [0.03, 0.12, 0.35, 0.8, 1.6, 9],
  oil: [0.05, 0.2, 0.5, 0.9, 1.6, 9],
  shaking: [0.04, 0.12, 0.22, 0.4, 0.7, 2],
};

/** Hours a patch lives when it bears exactly its limit, and how steeply that changes around it. */
const LIFE: Record<Limit, { hours: number; steep: number }> = {
  heat: { hours: 5, steep: 4 },
  pressure: { hours: 8, steep: 4 },
  water: { hours: 4, steep: 1 },
  petrol: { hours: 600, steep: 2 },
  oil: { hours: 300, steep: 2 },
  shaking: { hours: 60, steep: 3 },
};

/** How much of the manifold joint an hour of all the engine's shaking costs, handed on by something quite stiff. */
const CRACKS = 0.25;

/** Acid creeps up at a furred battery pole, and whatever lies there is always a little wet. */
const ACID = 0.09;

/** How hard a sheet of tin that has come loose works at whatever keeps it from buzzing. */
const BUZZES = 0.28;

/** Which rating counts when a place asks for a job. */
const PLACES: Record<PlaceKind, readonly Job[]> = {
  tube: ['seal', 'insulate', 'bind'],
  hole: ['seal', 'fill'],
  link: ['tension', 'bind', 'conduct'],
  joint: ['seal', 'fill', 'bind'],
  gap: ['fill', 'hush'],
  contact: ['conduct', 'insulate', 'bind'],
};

function between(table: readonly number[], rating: number): number {
  const at = clamp(rating, 0, 5);
  const low = Math.floor(at);
  return mix(table[low]!, table[Math.min(5, low + 1)]!, at - low);
}

function materialOf(run: CarRun, id: MaterialId): Material {
  const found = run.kit.materials[id];
  if (found === undefined) throw new Error(`There is no material '${id}'`);
  return found;
}

/**
 * How well a patch is held down: 1 with wire, less with something softer, 0 once that has let go.
 * Between two flanges, or under a lid, the bolts see to that.
 */
function tied(run: CarRun, { tie, place }: PatchState): number {
  if (place === 'joint') return 1;
  return tie === null || tie.life <= 0 ? 0 : clamp(materialOf(run, tie.material).does.bind / 4);
}

/** How much of what the material can do is really there. */
function quality(run: CarRun, patch: PatchState): number {
  const { fussy, sets, sudden } = materialOf(run, patch.material);
  const hold = patch.care * mix(1 - fussy, 1, patch.clean);
  const hard = sets === undefined ? 1 : clamp(patch.hours / sets);
  // Something that gives up suddenly is as good as new until it isn't there any more.
  const left = patch.life <= 0 ? 0 : mix(Math.sqrt(patch.life), 1, sudden);
  return hold * hard * left;
}

/** How well a patch on this part does a job: 0 not at all, 1 like the real thing. */
export function mend(run: CarRun, slot: SlotId, job: Job): number {
  const { patch } = part(run, slot);
  if (patch === null || patch.life <= 0 || !PLACES[patch.place].includes(job)) return 0;
  const { does, inside } = materialOf(run, patch.material);
  const good = 1 - (1 - does[job] / 5) ** 2;
  // An egg on the outside of a hose is an egg on the outside of a hose.
  return clamp(good * quality(run, patch) * (inside === true ? 0.15 : 1));
}

/** What somebody stirred into a fluid does its job wherever that fluid gets to. */
export function within(run: CarRun, fluid: Fluid, job: Job): number {
  let does = 0;
  for (const [id, amount] of Object.entries(run.car.fluids[fluid].stirred)) {
    does = Math.max(does, Math.min(1, amount) * (1 - (1 - materialOf(run, id).does[job] / 5) ** 2));
  }
  return does;
}

/** How much shaking a link hands on that ought to swallow it: nothing if it is soft, or the right part. */
export function handsOn(run: CarRun, slot: SlotId): number {
  const { patch } = part(run, slot);
  return patch === null ? 0 : (materialOf(run, patch.material).harms.stiff ?? 0) * mend(run, slot, 'tension');
}

/** What a place asks of whatever is stuck on it, limit by limit. */
function stress(run: CarRun, slot: SlotId, own: PartState, around: Surroundings): Record<Limit, number> {
  const { live, car } = run;
  const press = around.pressure;
  const from = press === undefined ? 0 : {
    coolant: live.water,
    oil: live.oil,
    fuel: live.mean.rpm > 100 ? 0.25 : 0,
    brake: 30 * live.controls.brake,
    exhaust: 0.35 * live.mean.fill * Math.min(1, live.mean.rpm / 2500),
    // Suction pulls a patch on to the hole. All it can do is work it into the hole, bit by bit.
    intake: live.mean.rpm > 100 ? 0.4 * (1 - live.manifold) : 0,
  }[press.of] * press.share;
  const { place, material } = own.patch!;
  // A small hole is easier to keep shut than a big one.
  const wide = 0.7 + 0.6 * own.damage;
  const bends = run.kit.kinds[own.kind]!.bends === true && materialOf(run, material).brittle === true;
  const oily = car.grime[slotSpec(run, slot).region]!.oil * 0.5;
  // Whatever ties two ends together wears by how hard they pull, and most of all round a pulley.
  // Whatever fills a gap between moving things is ground between them.
  const turns = slotSpec(run, slot).spins === true ? line(live.mean.rpm, 300, 1800) : 0;
  const buzzes = run.spec.tins.some((tin) => tin.slot === slot) && live.mean.rpm > 100 ? BUZZES * line(run.bolts.has(slot) ? held(run, slot) : 1 - own.damage, 0.85, 0.45) : 0;
  const works = place === 'link' ? (around.pull ?? 0) * (line(live.mean.rpm, 100, 1500) * 0.3 + turns * 0.55)
    : place === 'gap' ? turns * 0.5 : 0;
  // No rain gets under a lid.
  const dry = slotSpec(run, slot).under.some((one) => part(run, one).fitted);
  const acid = run.spec.electric.clamps.includes(slot) ? ACID * own.dirt : 0;
  return {
    // Between the balls it is much hotter than on the housing.
    heat: heatAt(run, around) + rubbing(run, slot) * (place === 'gap' ? 1.5 : 1),
    pressure: from * wide,
    water: dry ? 0 : wetAt(run, slot) + acid,
    petrol: around.petrol * (live.mean.rpm > 30 ? 1 : 0.3),
    oil: Math.max(oily, live.mean.rpm > 30 ? around.oil : around.oil * 0.3),
    shaking: around.shake * (shaking(run) + 0.02 * live.speed * jolts(run)) * (bends ? 6 : 1) + works + buzzes,
  };
}

/** How much of its life a material loses in `hours` at one limit. More than its limit, and it goes fast. */
function costs(limit: Limit, bears: number, rating: number, hours: number): number {
  const { hours: life, steep } = LIFE[limit];
  const stands = between(STANDS[limit], rating);
  // Degrees have no natural zero here: what counts is how far above a warm day.
  const load = limit === 'heat' ? Math.max(0, bears - 25) / (stands - 25) : bears / stands;
  return (hours / life) * Math.min(200, load) ** steep;
}

/** Lets every patch bear what it has to bear for a while, and reports the ones that let go. */
export function wearPatches(run: CarRun, dt: number): void {
  const hours = dt / 3600;
  for (const slot of run.patched) {
    const own = part(run, slot);
    const { patch } = own;
    if (patch === null || patch.life <= 0) continue;
    const material = materialOf(run, patch.material);
    const bears = stress(run, slot, own, slotSpec(run, slot).around);
    // A sloppy job on greasy metal gives up three times as fast.
    const firm = mix(0.35, 1, patch.care * mix(1 - material.fussy, 1, patch.clean));
    const down = tied(run, patch);
    let worst: Limit = 'heat';
    for (const limit of LIMITS) {
      const alone = material.stands[limit];
      const spent = costs(limit, bears[limit], mix(alone, material.tied?.[limit] ?? alone, down), hours) / firm;
      patch.spent[limit] += spent;
      patch.life -= spent;
      if (patch.spent[limit] > patch.spent[worst]) worst = limit;
    }
    patch.hours += hours;
    if (patch.tie !== null) {
      const { stands } = materialOf(run, patch.tie.material);
      for (const limit of ['heat', 'water', 'shaking'] as const) patch.tie.life -= costs(limit, bears[limit], stands[limit], hours);
      patch.tie.life = Math.max(0, patch.tie.life);
    }
    harm(run, slot, own, material, hours);
    if (patch.life > 0) continue;
    patch.life = 0;
    own.dirt = clamp(own.dirt + (material.harms.smears ?? 0));
    own.damage = clamp(own.damage + (material.harms.tears ?? 0));
    run.tell({ type: 'patch.failed', slot, material: patch.material, why: worst });
  }
}

/** What some materials do to their neighbourhood as long as they are there. */
function harm(run: CarRun, slot: SlotId, own: PartState, { harms }: Material, hours: number): void {
  const { spec, live } = run;
  if (harms.glazes !== undefined && slot === spec.belt.slot && live.mean.rpm > 100) {
    own.wear = clamp(own.wear + harms.glazes * hours);
  }
  if (harms.stiff === undefined || run.kit.kinds[own.kind]!.bends !== true) return;
  own.damage = clamp(own.damage + harms.stiff * 0.02 * hours * shaking(run));
  if (!spec.exhaust.hangers.some((one) => one.slot === slot)) return;
  // An exhaust tied fast at one end shakes at the other, where it is bolted to the engine. The last port gets most of it.
  const gasket = part(run, spec.exhaust.gasket);
  gasket.adjust ||= run.cylinders.length;
  gasket.damage = clamp(gasket.damage + CRACKS * handsOn(run, slot) * shaking(run) * hours);
}
