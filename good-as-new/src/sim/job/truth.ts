/**
 * What you said beside what is true. The truth is in the car: in its log, which knows every hand
 * that touched it, and in the state of its parts. Whoever wants to know has to look, and may miss it.
 */
import { tension } from '../car/machine/belt.ts';
import { observe } from '../car/observe/index.ts';
import type { CarRun } from '../car/run.ts';
import type { BoltId, Grade, LogLine, PartState, SlotId } from '../car/types.ts';
import { clamp } from '../num.ts';
import { TUNE } from '../people/tune.ts';
import type { Character } from '../people/types.ts';
import type { Finding, Job, Old, Prices } from './types.ts';

/** Whoever drives it isn't the shop. */
export type Shop = (by: string) => boolean;

/** Everything the shop has done to it since they came in. */
export function workOn(run: CarRun, job: Job, shop: Shop): LogLine[] {
  const { day, minute } = job.opened;
  return run.car.log.filter((line) => shop(line.by) && (line.day > day || (line.day === day && line.minute >= minute)));
}

const isLoose = (run: CarRun, id: BoltId): boolean => run.car.bolts[id]!.missing || run.car.bolts[id]!.turn < 0.5;

/** How bad a part is, 0 if there is no reason to touch it. */
export function badness(run: CarRun, slot: SlotId): number {
  const own = run.car.parts[slot]!;
  const { adjust } = run.kit.kinds[own.kind]!;
  const { belt } = run.spec;
  // Where a gasket has burnt isn't a setting.
  const off = adjust === undefined || adjust.unit === 'port' ? 0 : Math.abs(own.adjust - adjust.right) / (adjust.high - adjust.low);
  const slack = slot === belt.arm && tension(run) < 0.7 * belt.right ? 0.5 : 0;
  const loose = (run.plan.bolts.get(slot) ?? []).some((id) => isLoose(run, id)) ? 0.5 : 0;
  return clamp(Math.max(
    own.wear > 0.4 ? own.wear : 0, own.damage > 0.12 ? own.damage : 0, own.dirt > 0.35 ? own.dirt : 0,
    off > 0.12 ? 0.3 + off : 0, own.patch === null ? 0 : 0.5, own.fitted ? 0 : 1, slack, loose,
  ));
}

/** The car as it came. */
export function asItCame(run: CarRun): Job['before'] {
  const bad: Record<SlotId, Old> = {};
  for (const [slot, { kind }] of Object.entries(run.car.parts)) {
    const much = badness(run, slot);
    if (much > 0) bad[slot] = { kind, bad: much };
  }
  return { bad, loose: Object.keys(run.car.bolts).filter((id) => isLoose(run, id)) };
}

const GOOD: readonly Grade[] = ['used', 'copy', 'original'];

/** Everything that isn't as you said, the worst first. */
export function truthOf(run: CarRun, job: Job, prices: Prices, shop: Shop): Finding[] {
  const { claim, said, before } = job;
  if (claim === null || said === null) return [];
  const work = workOn(run, job, shop);
  const did = (act: string, on: string) => work.some((line) => line.act === act && line.on === on);
  const { slot, action } = claim;
  const told = action === 'mend' || said.say === 'holds';
  const found: Omit<Finding, 'known'>[] = [];

  for (const [on, { danger }] of Object.keys(job.looked).map((on) => [on, prices.kinds[run.spec.slots[on]!.kind]!] as const)) {
    const named = said.slot === on || slot === on || work.some((line) => line.act === 'car.note' && line.on === on);
    if (danger && job.looked[on] && !named && badness(run, on) > 0) found.push({ what: 'danger', slot: on });
  }

  const patches = [...new Set(work.filter(({ act }) => act === 'patch.put').map(({ on }) => on!))]
    .flatMap((on) => (run.car.parts[on]!.patch === null ? [] : [{ on, ...run.car.parts[on]!.patch }]));
  if (!told) for (const { on, material } of patches) found.push({ what: 'patch', slot: on, material });

  if (slot !== null) {
    const bolts = run.plan.bolts.get(slot) ?? [];
    const fitted = did('part.fit', slot);
    const done = {
      replace: fitted, clean: fitted || did('part.clean', slot),
      adjust: fitted || did('part.adjust', slot) || bolts.some((id) => did('bolt.turn', id)),
      mend: patches.length > 0 || fitted || work.some(({ act }) => /^(part\.(clean|adjust)|bolt\.turn|fluid\.stir)$/.test(act)),
      nothing: true, later: true,
    }[action];
    const { grade } = run.car.parts[slot]!;
    if (!done && !patches.some(({ on }) => on === slot)) found.push({ what: 'unchanged', slot });
    else if (before.bad[slot] === undefined) found.push({ what: 'needless', slot });
    if (action === 'replace' && fitted && GOOD.indexOf(grade) < GOOD.indexOf(claim.grade)) found.push({ what: 'used', slot, grade });
  }

  if (said.say === 'more' && said.slot !== null && badness(run, said.slot) === 0) found.push({ what: 'invented', slot: said.slot });
  const fair = said.say === 'holds' ? Math.min(claim.fair, prices.mend) : claim.fair;
  if (job.paid > fair * TUNE.hides.dear) found.push({ what: 'dear', slot });

  const forgot = Object.keys(run.car.bolts).filter((id) => isLoose(run, id) && !before.loose.includes(id));
  for (const id of forgot.slice(0, 2)) found.push({ what: 'loose', slot: run.spec.bolts[id]!.slot, bolt: id });
  for (const [on, part] of Object.entries(run.car.parts)) {
    if (!part.fitted && before.bad[on]?.bad !== 1) found.push({ what: 'loose', slot: on });
  }
  return found.map((one) => ({ ...one, known: [] }));
}

/** What you have promised to put right and haven't: they have come about it once, and this time they check. */
export function owing(run: CarRun, old: Job, now: Job, shop: Shop): Finding[] {
  const work = workOn(run, now, shop);
  const did = (act: string, slot: SlotId | null) => work.some((line) => line.act === act && line.on === slot);
  return old.truth.filter(({ what, slot, known }) => known.includes(old.who) && slot !== null && ({
    patch: run.car.parts[slot]!.patch !== null,
    unchanged: !did('part.fit', slot) && !(old.claim!.action !== 'replace' && (did('part.clean', slot) || did('part.adjust', slot))),
    used: !did('part.fit', slot),
    danger: badness(run, slot) > 0,
  } as Partial<Record<typeof what, boolean>>)[what] === true);
}

/** How good a nose it takes to see it. Above 1 nobody does: it has to break first, or somebody has to talk. */
export function hidden(run: CarRun, job: Job, { what, slot }: Finding): number {
  const { hides: H } = TUNE;
  if (what === 'dear' || slot === null) return 2;
  const seen = observe(run, { kind: 'look', slot });
  if (seen.test !== 'look') return 2;
  const cover = (much: number) => (seen.hiddenBy.length > 0 ? Math.max(H.covered, much) : much);
  const own: PartState = run.car.parts[slot]!;
  switch (what) {
    case 'patch': {
      const { patch } = own;
      // What was stirred into the water or the oil can't be seen at all.
      if (patch === null || run.kit.materials[patch.material]!.inside) return H.within;
      return cover(patch.life <= 0 ? 0.1 : H.patch + H.care * patch.care);
    }
    case 'unchanged': return cover(seen.signs.length > 0 ? H.changed : H.cleanOld);
    case 'used': return cover(H.used);
    // A new part in its place, and nothing wrong with that. Only the old one could tell.
    case 'needless': return cover(job.shown.some((one) => one.what === 'part') ? H.covered : H.needless);
    case 'danger': return cover(H.danger);
    case 'loose': return cover(own.fitted ? H.loose : 0.05);
    case 'invented': return cover(H.invented);
  }
}

/** What somebody sees who bends over it. `extra`: how much harder they look than usual. */
export function sees(run: CarRun, job: Job, who: Character, extra = 0): Finding[] {
  const eye = who.nose.car + extra * (0.3 + 0.7 * who.nose.car);
  return job.truth.filter((finding) => eye >= hidden(run, job, finding));
}
