/** What is wrong with a car goes away under these hands: the bad part comes off, a new one goes on, and it is as good as new. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { runFor } from '../../src/sim/index.ts';
import type { SlotId } from '../../src/sim/index.ts';
import { badness } from '../../src/sim/job/truth.ts';
import { arrived, lab } from './lab.ts';
import { mechanic } from './mechanic.ts';

/** What is changed for each fault, once somebody has found it. */
const NEW: Readonly<Record<string, readonly SlotId[]>> = {
  belt_slack: ['belt'],
  alt_bearing: ['alternator'],
  pump_bearing: ['water_pump'],
  lead_cracked: ['lead_1', 'lead_2', 'lead_3', 'lead_4'],
  vacuum_leak: ['vac_pipe'],
  hose_split: ['hose_top', 'hose_bottom', 'hose_heater'],
  cap_weak: ['rad_cap'],
};

describe('with a mouse and a new part', () => {
  for (const [cause, slots] of Object.entries(NEW)) test(`${cause} is mended`, async () => {
    const l = await lab({ game: arrived(cause), shows: 4 });
    const { off, on, order, tension } = mechanic(l);
    const bad = (slot: SlotId) => badness(runFor(l.rules.car, cars), slot);
    const [worst] = slots.toSorted((a, b) => l.rules.part(b).damage + l.rules.part(b).wear - l.rules.part(a).damage - l.rules.part(a).wear);
    const heard = () => l.work.notes.slice(-12).map(({ what, on: where }) => `${what} ${where}`).join(', ');
    assert.ok(bad(worst!) > 0.4, `${worst} is what is wrong with it`);

    assert.ok(off(worst!), `${worst} doesn't come off: ${heard()}`);
    l.parts.bring(worst!, 'original');
    l.step(0.2);
    for (const slot of order.toReversed()) assert.ok(l.fitted(slot) || on(slot), `${slot} doesn't go on again: ${heard()}`);
    if (order.includes('belt')) assert.ok(tension(), `the belt can't be set: ${heard()}`);

    assert.equal(l.rules.part(worst!).grade, 'original');
    assert.equal(bad(worst!), 0, 'nobody has a reason to touch it any more');
    for (const slot of order) assert.ok(l.fitted(slot), `${slot} is on`);
  });
});
