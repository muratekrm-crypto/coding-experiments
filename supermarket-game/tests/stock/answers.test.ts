/** Every press is answered in its own picture: a hand moves, and something is heard at once, however late the rest comes. */
import { describe, expect, it } from 'vitest';
import type { Ctx, Module } from '../../src/app';
import { maps } from '../../src/audio/maps';
import { createPlayer } from '../../src/audio/player';
import type { AnyRule, Hit } from '../../src/audio/rules';
import { createStocking } from '../../src/game/stock/module';
import { playPlainly } from '../../src/render/hands/plain';
import type { Hands } from '../../src/render/hands/types';
import { startLab, type Lab } from '../game/lab';
import { before, hold, PEAS, piecesOf, place, put, rowOf, TEA } from './shelf';

async function open() {
  const [moves, heard]: [string[], Hit[]] = [[], []];
  const player = createPlayer(1);
  const answers: Module = {
    id: 'answers',
    event(ctx, event) {
      // Hands ask the furniture where its parts are, and there is no picture here.
      const seen = Object.create(ctx, { view: { value: { furniture: { get: () => undefined } } } }) as Ctx;
      playPlainly(seen, { play: (name: string) => void moves.push(name) } as unknown as Hands, event);
      for (const map of maps) {
        const hits = (map.events?.[event.type] as AnyRule | undefined)?.(event, ctx, player) ?? [];
        heard.push(...(Array.isArray(hits) ? (hits as Hit[]) : [hits as Hit]));
      }
    },
  };
  const lab = await startLab('slice', [createStocking(), answers]);
  const row = rowOf(lab, 2) as [string, string, string, string];
  for (const id of row) put(lab, id, null, 0);
  return { lab, row, moves, heard };
}

/** An empty carton on the floor in front of the player, who looks at it. */
function empty(lab: Lab): void {
  const [carton] = Object.values(lab.state.shop.cartons);
  if (!carton) throw new Error('No carton');
  Object.assign(carton, { count: 0, open: true, batches: [], at: { where: 'floor', x: 4, y: 0, z: -2.6, heading: 0 } });
  lab.place(4, -1.7, { x: 4, y: 0.15, z: -2.6 });
}

const cases: [says: string, key: string, prepare: (lab: Lab, row: readonly string[]) => void][] = [
  ['Pour', 'MouseLeft', (lab, [a = '']) => void (hold(lab, PEAS, 12), before(lab, a))],
  ['Take back', 'MouseRight', (lab, [a = '']) => void (put(lab, a, PEAS, 9), hold(lab, PEAS, 5), before(lab, a))],
  ['Open and pour', 'MouseLeft', (lab, [a = '']) => {
    const id = hold(lab, PEAS, 12);
    (lab.state.shop.cartons[id] as { open: boolean }).open = false;
    before(lab, a);
  }],
  ['Face up', 'MouseLeft', (lab, [a = '']) => void (put(lab, a, PEAS, 20, 14), before(lab, a))],
  ['Take all', 'MouseRight', (lab, [a = '']) => void (put(lab, a, PEAS, 20), before(lab, a))],
  ['Set out', 'MouseLeft', (lab, [a = '', b = '']) => {
    put(lab, a, PEAS, 20);
    before(lab, a);
    lab.tap('MouseRight');
    before(lab, b);
  }],
  ['Change places', 'MouseLeft', (lab, [a = '', b = '']) => {
    put(lab, a, PEAS, 20);
    put(lab, b, TEA, 12);
    before(lab, a);
    lab.tap('MouseRight');
    before(lab, b);
  }],
  ['Price', 'MouseLeft', (lab, [a = '']) => {
    put(lab, a, PEAS, 20);
    const { x, y, z } = place(lab, a);
    lab.place(x, z + 0.9, { x, y: y - 0.021, z: z + 0.01 });
  }],
  ['Free this place', 'KeyE', (lab, [a = '']) => void (put(lab, a, PEAS, 0), before(lab, a))],
  ['Flatten', 'KeyE', empty],
  ['Take', 'MouseLeft', empty],
  ['Put down', 'MouseRight', (lab) => {
    hold(lab, PEAS, 12);
    lab.place(4, -1.7, { x: 4, y: 0, z: -2.7 });
  }],
  ['Put cardboard in', 'MouseLeft', (lab) => {
    const [cage] = piecesOf(lab, 'cardboard_cage');
    if (!cage) throw new Error('No cage');
    lab.state.player.hands.left = { kind: 'cards', count: 8 };
    lab.place(cage.x, cage.z + 1.1, { x: cage.x, y: 0.5, z: cage.z });
  }],
];

describe('every press is answered', () => {
  it.each(cases)('%s', async (says, key, prepare) => {
    const { lab, row, moves, heard } = await open();
    prepare(lab, row);
    lab.run(0.6);
    expect(lab.offers.map(({ verb }) => verb)).toContain(says);
    moves.length = heard.length = 0;
    lab.down(key);
    lab.frame();
    expect(moves, 'a hand').not.toEqual([]);
    expect(Math.min(...heard.filter(({ at }) => at !== null).map(({ delay = 0 }) => delay)), 'a sound').toBe(0);
    lab.up(key);
  });
});
