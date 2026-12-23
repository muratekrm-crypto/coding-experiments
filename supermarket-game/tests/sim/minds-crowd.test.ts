/** Others who want the same: at the tills, and in front of a shelf. */
import { expect, it } from 'vitest';
import { only, openShop, PEAS, playUntil, send, shopOf, TEA, wants } from './minds-helpers';

/** Two who come for tea: to which till each of them goes, and how many stood in line at that moment. */
function chooseTills(luck: number) {
  const sim = openShop(shopOf([
    { kind: 'dots_counter', x: 3, z: -2.5 },
    { kind: 'wall_shelf', x: 0.5, z: -5.75, goods: { '3:0': [TEA, 20], '3:1': [TEA, 20], '2:0': [TEA, 20], '2:1': [TEA, 20] } },
  ]));
  const people = [0, 1].map((i) => send(sim, { kind: 'commuter', luck: luck + i, needs: wants('tea') }));
  const chosen = new Map<number, { till: number; inLine: number }>();
  playUntil(sim, (all) => only(all, 'shopper.left').length === people.length, 2000, () => {
    for (const { id, doing } of Object.values(sim.state.shoppers)) {
      const goal = sim.state.walking.walks[id]?.goal;
      if (doing !== 'queues' || goal?.to !== 'queue' || chosen.has(id)) continue;
      chosen.set(id, { till: goal.piece, inLine: Object.values(sim.state.walking.queues).reduce((sum, { line }) => sum + line.length, 0) });
    }
  });
  return [...chosen.values()];
}

it('with two tills nobody runs after the others: whoever sees somebody head for the nearer one takes the other', () => {
  const pairs = [0, 2, 4, 6, 8, 10].map(chooseTills);
  // Of these pairs, those in which nobody stood in line yet when the second one chose: it is the walking they have seen.
  const seenWalking = pairs.filter(([, second]) => second?.inLine === 0);
  expect(seenWalking.length).toBeGreaterThan(1);
  for (const [first, second] of seenWalking) expect(second!.till).not.toBe(first!.till);
});

it('whoever finds others in front of the shelf does something else first, and comes back for it', () => {
  // There is room for two or three before the tea, and it is the nearest thing for half of these ten.
  const sim = openShop(shopOf([
    { kind: 'wall_shelf', x: 2.5, z: -5.75, goods: { '3:0': [TEA, 20] } },
    { kind: 'wall_shelf', x: 0.25, z: -2, rot: 1, goods: { '3:0': [PEAS, 20], '3:1': [PEAS, 20] } },
  ]));
  const people = Array.from({ length: 10 }, (_, luck) => send(sim, { kind: 'commuter', luck, needs: wants('tea', 'tinned_vegetables') }));
  const postponed = new Set<number>();
  const events = playUntil(sim, (all) => only(all, 'shopper.left').length === people.length, 4000, () => {
    for (const { id, needs } of Object.values(sim.state.shoppers)) if (needs.some(({ later }) => later > 0)) postponed.add(id);
  });
  const missed = only(events, 'shopper.left').flatMap(({ id, without }) => without.map(({ why }) => ({ id, why })));
  expect(postponed.size).toBeGreaterThanOrEqual(2);
  expect(missed.length).toBeLessThanOrEqual(1);
  for (const { why } of missed) expect(why).toBe('crowded');
  // Most of those who put it off have it in the end.
  expect(missed.filter(({ id }) => postponed.has(id)).length).toBeLessThan(postponed.size);
});
