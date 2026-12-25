/** The strangers of the pack: enough of every kind, each with a wardrobe, and what the player sees of them in a week of whole days. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { kinds } from '../../src/data/kinds';
import { strangers } from '../../src/data/strangers';
import { createLooks, dress, outfits } from '../../src/render/people/looks';
import { loadSim } from '../../src/sim/kernel';
import { APART } from '../../src/sim/state/faces';
import { readPack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';
import { labShop, playDay, quietGoods, startShop } from '../sim/minds-lab';
import { must } from '../sim/shop-helpers';

const { people } = readPack(readFileSync(join(ROOT, 'public/packs/people.wasm'))).meta;
const kindOf = Object.fromEntries(Object.entries(strangers).flatMap(([kind, names]) => names.map((name) => [name, kind])));

it('knows every stranger of the pack by their kind, enough of each', () => {
  const inPack = (kind) => Object.keys(people).filter((name) => people[name]?.kind === kind);
  for (const { id } of kinds.all) {
    expect([...strangers[id]].toSorted(), id).toEqual(inPack(id).toSorted());
    expect(strangers[id].length, id).toBeGreaterThan(APART);
  }
});

it.each(Object.values(strangers).flat())('leaves nobody with a single way to dress: %s', (who) => {
  const { parts: own, vary = [] } = people[who];
  expect(vary.length).toBeGreaterThan(2);
  // At least one row does more than to dip something in another ink.
  expect(vary.some((row) => row.flat().some(([, how, pattern]) => how === null || how === true || pattern !== undefined))).toBe(true);
  const seen = outfits(vary).map((choice) => JSON.stringify(dress({ parts: own, vary }, choice)));
  expect(new Set(seen).size).toBe(seen.length);
  expect(seen.length).toBeGreaterThan(11);
});

it('dresses nobody like the man in red and white stripes and round spectacles whom children look for in picture books', () => {
  const has = (inks, ...wanted) => inks.some((ink) => wanted.includes(ink));
  for (const who of Object.values(strangers).flat()) {
    const { parts: own, vary = [] } = people[who];
    for (const choice of outfits(vary)) {
      const worn = dress({ parts: own, vary }, choice);
      const isStriped = worn.some((one) => /band|stripe/.test(one?.pattern ?? '') && has(one.inks, 'tomato', 'berry', 'coral') && has(one.inks, 'milk', 'oat'));
      const hasGlasses = own.some(({ part }, k) => part === 'spectacles' && worn[k]);
      expect(isStriped && hasGlasses, `${who}, ${choice}`).toBe(false);
    }
  }
});

describeOnce('a week of faces', [...SIM, 'src/render/people', 'public/packs/people.wasm', 'tests/sim', 'tests/people/looks-pack.test.mjs'], () => {
  it.each(Array.from({ length: 12 }, (_, k) => 31 + k * 17))('brings nobody back too soon, and nobody twice in the same clothes: seed %i', (seed) => {
    const sim = startShop(labShop(quietGoods()), { seed });
    const looks = createLooks(people);
    const lately = {};
    const known = new Set();
    let strangersSeen = 0;
    for (let day = 0; day < 7; day++) {
      const today = new Set();
      playDay(sim, 'average', () => {
        for (const [id, face] of Object.entries(sim.state.faces.of)) {
          const body = sim.state.bodies[Number(id)];
          if (!body || known.has(body.id)) continue;
          known.add(body.id);
          strangersSeen++;
          const look = looks.of(body, face);
          const kind = kindOf[look.who];
          expect(body.look.startsWith(`${kind}-`)).toBe(true);
          const last = (lately[kind] ??= []);
          expect(last.slice(-APART), `day ${day}, ${look.who}`).not.toContain(look.who);
          last.push(look.who);
          expect([...today], `day ${day}`).not.toContain(JSON.stringify(look));
          today.add(JSON.stringify(look));
        }
      });
      for (const { person, id } of Object.values(sim.state.bodies)) expect(person !== null || id in sim.state.faces.of).toBe(true);
      must(sim, { type: 'day.end' });
    }
    expect(strangersSeen).toBeGreaterThan(200);
  });

  it('knows everybody again when the game is loaded in the middle of the day', () => {
    const sim = startShop(labShop(quietGoods()), { seed: 5 });
    must(sim, { type: 'shop.open' });
    for (let tick = 0; tick < 2500; tick++) sim.tick();
    const again = loadSim(JSON.parse(JSON.stringify(sim.state)));
    const [before, after] = [sim, again].map(({ state }) => {
      const looks = createLooks(people);
      return Object.values(state.bodies).map((body) => looks.of(body, state.faces.of[body.id]));
    });
    expect(before?.length).toBeGreaterThan(3);
    expect(after).toEqual(before);
    for (let tick = 0; tick < 600; tick++) for (const one of [sim, again]) one.tick();
    expect(again.state.faces).toEqual(sim.state.faces);
  });
});
