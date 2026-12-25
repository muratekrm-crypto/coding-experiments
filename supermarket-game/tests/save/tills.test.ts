/** Shops that were saved while somebody was being served: in this build, and in one that no longer knows some of the goods. */
import { describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { usualClerk } from '../../src/data/tills';
import { worthOf } from '../../src/shared/coins';
import { hashState, loadSim } from '../../src/sim/kernel';
import { servedAt, standAt, totalOf, type Stage, type TillState } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import type { Sim, WorldState } from '../../src/sim/types';
import { encode, encodeNow } from '../../src/save/codec';
import { fit } from '../../src/save/fit';
import { revive } from '../../src/save/revive';
import { audit } from '../../src/test/audit';
import { must } from '../sim/shop-helpers';
import { BISCUITS, JAM, join, openShop, PEAS, setOdds, shopFor, stand, SUGAR, TEA, TOMATOES } from '../sim/till-helpers';
import { headerFor } from './helpers';

const STAGES: Stage[] = ['goods', 'purse', 'cash', 'card', 'laid', 'signing', 'signed', 'goodbye'];
const none = { products: {}, furniture: {}, others: {} };
const copy = (state: WorldState): WorldState => JSON.parse(JSON.stringify(state));
/** The same shop from a build in which these had other ids. */
const renamed = (state: WorldState, ids: string[]): WorldState =>
  JSON.parse(ids.reduce((json, id) => json.replaceAll(`"${id}"`, `"old_${id}"`), JSON.stringify(state)));
const tillOf = (state: WorldState): TillState | undefined => Object.values(state.tills)[0];

/** One tick of a trade that depends on nothing but the state: who is next moves up, whoever serves makes no mistakes. */
function serve(sim: Sim): void {
  const till = tillOf(sim.state);
  const visit = till && servedAt(till);
  if (till && visit) {
    const [body, place] = [sim.state.bodies[visit.customer]!, standAt(sim.state.shop.furniture[till.id]!, 'customer')];
    // Whoever is put there again and again never stands still.
    if (Math.hypot(body.x - place.x, body.z - place.z) > 0.1) stand(sim, visit.customer, 'customer');
    const move = nextMove(sim.state, till);
    if (move && till.operator === 0 && sim.state.tick % 5 === 0) sim.do(move);
  }
  sim.tick();
}

/** One pays with notes and the other by card. `moments` has a copy from each of the steps, in both visits. */
function trade() {
  setOdds({ torn: 0.2, secondThoughts: 0.2, tips: 0.5, easesChange: 0.5 });
  const { sim, till } = openShop({ seed: 41 });
  must(sim, { type: 'till.enter', till: till.id });
  join(sim, shopFor(sim, [PEAS, PEAS, JAM, TEA]), { way: 'round', generous: 1 });
  join(sim, shopFor(sim, [PEAS, SUGAR, BISCUITS, TOMATOES], { at: 'queue' }), { way: 'card' });
  const moments = new Map<string, WorldState>();
  while (till.visits.length > 0) {
    const visit = till.visits[0]!;
    // In the middle of it: with something in the bag.
    if (visit.rung.length > 0) {
      const moment = `${visit.payer.way}, ${visit.stage}`;
      if (!moments.has(moment)) moments.set(moment, copy(sim.state));
    }
    serve(sim);
    if (sim.state.tick > 3000) throw new Error('They do not leave');
  }
  return { moments, end: sim.state.tick, hash: hashState(sim.state), sim };
}

const { moments, end, hash, sim: whole } = trade();

/** Everybody gets away from the counter, and everything adds up. */
function livesOn(state: WorldState): void {
  const { cash } = state.money;
  const sim = loadSim(state);
  expect(audit(sim)).toEqual([]);
  const from = sim.state.tick;
  while ((tillOf(sim.state)?.visits.length ?? 0) > 0) {
    serve(sim);
    if (sim.state.tick > from + 600) throw new Error('Somebody is stuck');
  }
  expect(audit(sim)).toEqual([]);
  expect(sim.state.money.cash).toBeGreaterThanOrEqual(cash);
}

describe('a shop with customers at the counter', () => {
  it('was seen in every step', () => {
    expect(audit(whole)).toEqual([]);
    const seen = new Set([...moments.keys()].map((moment) => moment.split(', ')[1]));
    expect([...seen].toSorted()).toEqual(STAGES.toSorted());
  });

  it.each([...moments])('goes on as if it had never been closed: %s', async (_, state) => {
    const json = JSON.stringify(state);
    for (const text of [await encode(headerFor(state), json), encodeNow(headerFor(state), json)]) {
      const { state: opened, returned } = await revive(text);
      expect(returned).toBeNull();
      const sim = loadSim(opened);
      while (sim.state.tick < end) serve(sim);
      expect(hashState(sim.state)).toBe(hash);
    }
  });
});

describe('goods that are gone', () => {
  const ALL = [PEAS, JAM, TEA, SUGAR, BISCUITS, TOMATOES];

  it.each([...moments].flatMap(([moment, state]) => [[PEAS], [JAM, TEA], ALL].map((gone) => ({ moment, state, gone }))))(
    'go back from belt, bag and basket: $moment, without $gone',
    ({ state, gone }) => {
      const old = renamed(state, gone);
      const before = copy(old);
      const units = Object.entries(old.stats.ever).reduce((sum, [id, { arrived, sold, lost }]) => sum + (products.has(id) ? 0 : arrived - sold - lost), 0);
      const returned = fit(old, { ...none, products: Object.fromEntries(gone.map((id) => [`old_${id}`, null])) });
      expect(returned).toMatchObject({ units });
      expect(JSON.stringify(old.tills)).not.toContain('old_');
      for (const [i, visit] of tillOf(old)!.visits.entries()) {
        const was = tillOf(before)!.visits[i]!;
        const isSame = was.rung.length === visit.rung.length;
        expect(visit.stage).toBe(isSame || was.stage === 'goodbye' ? was.stage : 'goods');
        if (!['goods', 'goodbye'].includes(visit.stage)) expect(visit.record.total).toBe(totalOf(visit));
        // Not a cent of what lay on the tray is lost.
        const purse = (at: WorldState, { customer, tendered }: typeof visit) => worthOf(at.bodies[customer]!.purse!) + worthOf(tendered);
        expect(purse(old, visit)).toBe(purse(before, was));
      }
      livesOn(old);
    },
  );

  it('leave no divider behind for nobody', () => {
    const { sim, till } = openShop({ seed: 5 });
    setOdds();
    join(sim, shopFor(sim, [TEA, TEA]));
    join(sim, shopFor(sim, [PEAS, PEAS], { at: 'queue' }));
    for (let i = 0; i < 40; i++) sim.tick();
    expect(till.divider).not.toBeNull();
    const old = renamed(sim.state, [PEAS]);
    fit(old, { ...none, products: { [`old_${PEAS}`]: null } });
    expect(tillOf(old)).toMatchObject({ divider: null, belt: [{ unit: { product: TEA } }, { unit: { product: TEA } }] });
    livesOn(old);
  });

  it('that lie in the basket on the counter go back, too', () => {
    const { sim, till } = openShop({ seed: 5 });
    const id = shopFor(sim, [PEAS, JAM]);
    join(sim, id);
    must(sim, { type: 'till.quit', by: id });
    expect(till.returns).toHaveLength(2);
    const old = renamed(sim.state, [PEAS]);
    fit(old, { ...none, products: { [`old_${PEAS}`]: null } });
    expect(tillOf(old)!.returns).toMatchObject([{ product: JAM }]);
    livesOn(old);
  });

  it('may have a successor: then nobody notices anything', () => {
    for (const state of moments.values()) {
      const old = renamed(state, ALL);
      expect(fit(old, { ...none, products: Object.fromEntries(ALL.map((id) => [`old_${id}`, id])) })).toBeNull();
      expect(hashState(old)).toBe(hashState(state));
    }
  });

  it('get dates if they go off now', () => {
    const peas = products.get(PEAS) as { keeps: number | null };
    peas.keeps = 6;
    try {
      for (const state of moments.values()) {
        const old = copy(state);
        expect(fit(old)).toBeNull();
        const { belt, visits } = tillOf(old)!;
        for (const { unit } of [...belt, ...visits.flatMap(({ rung }) => rung)]) expect(unit.best).toBe(unit.product === PEAS ? old.clock.day + 6 : null);
        livesOn(old);
      }
    } finally {
      peas.keeps = null;
    }
  });
});

describe('a counter that is gone', () => {
  it.each([...moments])('takes its visits with it: %s', (_, state) => {
    const old = renamed(state, ['dots_counter']);
    const visits = tillOf(old)!.visits.map((visit) => ({ ...visit, money: worthOf(old.bodies[visit.customer]!.purse!) + worthOf(visit.tendered) }));
    expect(fit(old)).toMatchObject({ pieces: 1 });
    expect(old.tills).toEqual({});
    for (const { customer, stage, money, rung } of visits) {
      const { hands, purse } = old.bodies[customer]!;
      if (stage === 'goodbye') expect(hands.left).toMatchObject({ kind: 'bag', goods: rung.map(({ unit }) => unit) });
      else expect(worthOf(purse!)).toBe(money);
    }
    livesOn(old);
  });

  it('or has no till any more, and one that has one now gets it', () => {
    const [state] = moments.values();
    const old = renamed(state!, ['dots_counter']);
    fit(old, { ...none, furniture: { old_dots_counter: 'wall_shelf' } });
    expect(old.tills).toEqual({});
    const sim = loadSim(old);
    expect(audit(sim)).toEqual([]);
    // The other way round: the counter was a table once.
    const table = copy(state!);
    const { id } = tillOf(table)!;
    fit(Object.assign(table, { tills: {} }));
    expect(table.tills[id]).toMatchObject({ id, visits: [], belt: [] });
  });

  it('is no trouble for a shop from before there were tills', () => {
    const [state] = moments.values();
    const { tills: _, ...rest } = copy(state!);
    const old = { ...rest, bodies: {}, systems: (rest as unknown as { systems: string[] }).systems.filter((id) => id !== 'tills') } as unknown as WorldState;
    fit(old);
    const sim = loadSim(old);
    sim.tick();
    expect(tillOf(sim.state)).toMatchObject({ visits: [] });
  });
});

it('a clerk goes on serving', () => {
  const [state] = moments.values();
  const sim = loadSim(copy(state!));
  const { id } = must(sim, { type: 'body.place', body: { role: 'staff' } });
  must(sim, { type: 'till.leave' });
  stand(sim, id, 'operator');
  must(sim, { type: 'till.enter', till: tillOf(sim.state)!.id, by: id, clerk: usualClerk });
  for (let i = 0; i < 20; i++) serve(sim);
  const old = renamed(sim.state, [PEAS]);
  fit(old, { ...none, products: { [`old_${PEAS}`]: null } });
  livesOn(old);
  expect(old.money.book.lines.some(({ category }) => category === 'sales')).toBe(true);
});
