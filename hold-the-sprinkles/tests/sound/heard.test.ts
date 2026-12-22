// Where an effect is heard from (job M6-16, found by the feedback table's browser test, tests/e2e/feedback.spec.ts):
// a colony that moves itself is heard where its box is picked up. The rules put the colony at its new place at
// once (the renderer carries the box there); at Last Call that place can be far off, and measured from there the
// player standing beside the box heard nothing. And the feedback table's sound caps that merge a burst into one
// (VER-045): plaques that go up together, busbots' beeps, colonies moving together.

import { describe, expect, it } from 'vitest';
import type { AudioEngine, LoopHandle, PlayOptions } from '../../src/audio/engine.ts';
import { BURST_MERGE, PLAQUE_GAP, Sfx, colonyGain } from '../../src/audio/sfx.ts';
import { R_MAJOR, ringAt } from '../../src/sim/geom.ts';
import { applyCommand } from '../../src/sim/index.ts';
import { newSim } from '../rules/helpers.ts';

/** A recording engine: every one-shot asked for, with its options. */
function recording(): { engine: AudioEngine; played: { name: string; opts: PlayOptions }[] } {
  const played: { name: string; opts: PlayOptions }[] = [];
  const engine = {
    play: (name: string, opts: PlayOptions = {}) => void played.push({ name, opts }),
    loop: (): LoopHandle => ({ setGain: () => undefined, setRate: () => undefined, stop: () => undefined }),
  } as unknown as AudioEngine;
  return { engine, played };
}

describe('where an effect is heard from', () => {
  it('hears a colony that moves itself where its box is picked up, not where the rules have already put it', () => {
    const { engine, played } = recording();
    const sfx = new Sfx(engine);
    const sim = newSim();
    const p = sim.s.p;
    // a colony 3 m from the player, seen in a display frame
    sim.s.colonies.push({ u: p.u + 3 / ringAt(p.v), v: p.v } as (typeof sim.s.colonies)[number]);
    sfx.frame(sim, 1 / 60, true);
    // it moves itself 60 m off (the rules have it there at once), then the event
    sim.s.colonies[0].u = p.u + 63 / R_MAJOR;
    sfx.event({ t: 'colonyMoved', index: 0 }, sim);
    const pick = played.filter((x) => x.name === 'pickup');
    expect(pick).toHaveLength(1);
    expect(pick[0].opts.gain).toBeCloseTo(colonyGain(3), 2);
    // a colony first seen at its new place, far off: not heard
    sfx.frame(sim, 1 / 60, true);
    sim.s.colonies[0].u = p.u + 123 / R_MAJOR;
    sfx.event({ t: 'colonyMoved', index: 0 }, sim);
    expect(played.filter((x) => x.name === 'pickup')).toHaveLength(1);
  });

  it('hears it from its own place when a colony before it in the list was picked up since the last frame (job M7-16)', () => {
    // the places are kept by place in the rules' list: a pickup moves each one after it down a place
    for (const [first, second] of [
      [3, 60],
      [60, 3],
    ]) {
      const { engine, played } = recording();
      const sfx = new Sfx(engine);
      const sim = newSim();
      const p = sim.s.p;
      sim.s.colonies.push(
        { u: p.u + first / ringAt(p.v), v: p.v } as (typeof sim.s.colonies)[number],
        { u: p.u + second / ringAt(p.v), v: p.v } as (typeof sim.s.colonies)[number],
      );
      sfx.frame(sim, 1 / 60, true);
      // the first picked up (the player's own pick-up is heard), and the second, at place 0 now, moves itself 30 m on
      expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 0 })).toBe(true);
      for (const ev of sim.ev) sfx.event(ev, sim);
      sim.ev.length = 0;
      expect(played.filter((x) => x.name === 'pickup' && x.opts.bus !== 'ambience')).toHaveLength(1);
      sim.s.colonies[0].u = p.u + (second + 30) / ringAt(p.v);
      sfx.event({ t: 'colonyMoved', index: 0 }, sim);
      // heard where its box stood, `second` metres off: near, at its gain; 60 m off, not at all
      const moved = played.filter((x) => x.name === 'pickup' && x.opts.bus === 'ambience');
      if (second === 3) {
        expect(moved, 'the near one heard').toHaveLength(1);
        expect(moved[0].opts.gain).toBeCloseTo(colonyGain(3), 2);
      } else expect(moved, 'the far one not heard').toHaveLength(0);
    }
  });
});

describe('a burst heard as one (the feedback table\'s caps)', () => {
  it('hears plaques that go up together as one, and one again after the gap', () => {
    const { engine, played } = recording();
    const sfx = new Sfx(engine);
    const sim = newSim();
    sfx.frame(sim, 1 / 60, true);
    for (let i = 0; i < 5; i++) sfx.event({ t: 'achievement', index: i }, sim);
    sfx.frame(sim, PLAQUE_GAP / 2, true);
    sfx.event({ t: 'achievement', index: 5 }, sim);
    expect(played.filter((x) => x.name === 'plaque')).toHaveLength(1);
    sfx.frame(sim, PLAQUE_GAP + 0.1, true);
    sfx.event({ t: 'achievement', index: 6 }, sim);
    expect(played.filter((x) => x.name === 'plaque')).toHaveLength(2);
  });

  it("asks for the busbots' beeps and the colonies' moves with the burst merge, so the engine folds a run into one voice", () => {
    const { engine, played } = recording();
    const sfx = new Sfx(engine);
    const sim = newSim();
    const p = sim.s.p;
    for (let i = 0; i < 4; i++) sim.s.colonies.push({ u: p.u + (2 + i) / ringAt(p.v), v: p.v } as (typeof sim.s.colonies)[number]);
    sfx.frame(sim, 1 / 60, true);
    for (let i = 0; i < 6; i++) sfx.event({ t: 'assign', bot: i, block: i, planner: true }, sim);
    for (let i = 0; i < 6; i++) sfx.event({ t: 'botDone', bot: i, block: i }, sim);
    for (let i = 0; i < 4; i++) sfx.event({ t: 'colonyMoved', index: i }, sim);
    const burst = played.filter((x) => x.name === 'beep' || x.name === 'pickup');
    expect(burst).toHaveLength(16);
    // (the engine folds a sound asked for with a merge window into the voice already playing: tests/sound/mix.test.ts
    // 'folds the same sound starting within 40 ms into one voice, a little louder, and no louder than 1.6 times')
    for (const x of burst) expect(x.opts.merge, x.name).toBe(BURST_MERGE);
    // the player's own order is not merged: it is information
    sfx.event({ t: 'assign', bot: 0, block: 9, planner: false }, sim);
    expect(played.at(-1)).toMatchObject({ name: 'beep' });
    expect(played.at(-1)!.opts.merge).toBeUndefined();
  });
});
