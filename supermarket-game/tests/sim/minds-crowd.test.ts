/** Others who want the same: at the tills, and in front of a shelf. */
import { expect, it } from 'vitest';
import { only, openShop, PEAS, playUntil, send, shopOf, TEA, wants } from './minds-helpers';

/**
 * Two who come for tea: to which till each of them goes, how many stood in line at that moment, and whether somebody was
 * on the way to that till already and nearer to it.
 */
function chooseTills(luck: number) {
  const sim = openShop(shopOf([
    { kind: 'dots_counter', x: 3, z: -2.5 },
    { kind: 'wall_shelf', x: 0.5, z: -5.75, goods: { '3:0': [TEA, 20], '3:1': [TEA, 20], '2:0': [TEA, 20], '2:1': [TEA, 20] } },
  ]));
  const people = [0, 1].map((i) => send(sim, { kind: 'commuter', luck: luck + i, needs: wants('tea') }));
  const chosen = new Map<number, { till: number; inLine: number; isAfter: boolean }>();
  const far = (id: number, till: number) => {
    const [body, piece] = [sim.state.bodies[id]!, sim.state.shop.furniture[till]!];
    return Math.hypot(piece.x - body.x, piece.z - body.z);
  };
  playUntil(sim, (all) => only(all, 'shopper.left').length === people.length, 2000, () => {
    for (const { id, doing } of Object.values(sim.state.shoppers)) {
      const goal = sim.state.walking.walks[id]?.goal;
      if (doing !== 'queues' || goal?.to !== 'queue' || chosen.has(id)) continue;
      const isAfter = [...chosen].some(([other, { till }]) => till === goal.piece && sim.state.bodies[other] !== undefined && far(other, till) < far(id, till));
      const inLine = Object.values(sim.state.walking.queues).reduce((sum, { line }) => sum + line.length, 0);
      chosen.set(id, { till: goal.piece, inLine, isAfter });
    }
  });
  return [...chosen.values()];
}

it('with two tills nobody runs after the others: whoever sees somebody head for the nearer one takes the other', () => {
  const pairs = [0, 2, 4, 6, 8, 10].map(chooseTills);
  // Of these pairs, those in which nobody stood in line yet when the second one chose: it is the walking they have seen.
  const seenWalking = pairs.filter(([, second]) => second?.inLine === 0);
  expect(seenWalking.length).toBeGreaterThan(1);
  // Whoever is nearer than the one who set out first will be there first, and goes on.
  for (const [, second] of seenWalking) expect(second!.isAfter).toBe(false);
  expect(new Set(seenWalking.map(([first, second]) => first!.till === second!.till))).toContain(false);
});

it('whoever finds others in front of the shelf does something else first, and comes back for it', () => {
  /** A bus full: ten who come one after the other. There is room for two or three before the tea, and it is the nearest thing for half of them. */
  function unload(luck: number) {
    const sim = openShop(shopOf([
      { kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '3:0': [TEA, 20] } },
      { kind: 'wall_shelf', x: 0.25, z: -2, rot: 1, goods: { '3:0': [PEAS, 20], '3:1': [PEAS, 20] } },
    ]));
    const people = Array.from({ length: 10 }, (_, i) => send(sim, { kind: 'commuter', luck: luck + i, needs: wants('tea', 'tinned_vegetables') }));
    const postponed = new Set<number>();
    const events = playUntil(sim, (all) => only(all, 'shopper.left').length === people.length, 4000, () => {
      for (const { id, needs } of Object.values(sim.state.shoppers)) if (needs.some(({ later }) => later > 0)) postponed.add(id);
    });
    const missed = only(events, 'shopper.left').flatMap(({ id, without }) => without.map(({ why }) => ({ why, isLate: postponed.has(id) })));
    return { postponed: postponed.size, missed };
  }

  const buses = [0, 10, 20].map(unload);
  const postponed = buses.reduce((sum, bus) => sum + bus.postponed, 0);
  const missed = buses.flatMap((bus) => bus.missed);
  expect(postponed).toBeGreaterThanOrEqual(6);
  expect(missed.length).toBeLessThanOrEqual(9);
  for (const { why } of missed) expect(why).toBe('crowded');
  // Many of those who put it off have it in the end.
  expect(missed.filter(({ isLate }) => isLate).length).toBeLessThan(postponed * 0.75);
});
