/** The switches beside the doors: one press for every lamp of the room. */
import { describe, expect, it } from 'vitest';
import { rooms } from '../../src/data/index';
import type { RoomId } from '../../src/data/types';
import { createSwitches } from '../../src/game/switches';
import { lampsIn, switchOf } from '../../src/render/building/fittings';
import type { Piece } from '../../src/sim/state/shop';
import { startLab, type Lab } from './lab';

const lampsOf = (lab: Lab, room: RoomId): Piece[] => lampsIn(rooms.get(room), Object.values(lab.state.shop.furniture));
const wordsOf = (lab: Lab) => lab.offers.map(({ verb }) => verb);

/** Stands before the switch of a room and looks at it. */
function face(lab: Lab, room: RoomId): void {
  const place = switchOf(rooms.get(room), Object.values(lab.state.shop.furniture));
  if (!place) throw new Error(`No switch in ${room}`);
  const { side: { axis, sign, at }, along, y } = place;
  const before = at + sign * 0.6;
  const [x, z] = axis === 2 ? [along, before] : [before, along];
  lab.place(x, z, axis === 2 ? { x: along, y: y + 0.04, z: at } : { x: at, y: y + 0.04, z: along });
}

describe('the switches beside the doors', () => {
  it('put out all lamps of their room and no other, and light them again', async () => {
    const lab = await startLab('slice', [createSwitches()]);
    for (const [room, other, count] of [['shop', 'back', 3], ['back', 'shop', 1]] as const) {
      face(lab, room);
      expect(lab.player.aim?.target).toEqual({ kind: 'switch', room });
      expect(lampsOf(lab, room).map(({ on }) => on)).toEqual(Array.from({ length: count }, () => true));
      for (const [words, isOn] of [['Switch off', false], ['Switch on', true]] as const) {
        expect(wordsOf(lab)).toContain(words);
        lab.events.length = 0;
        lab.tap('KeyE');
        expect(lampsOf(lab, room).every(({ on }) => on === isOn)).toBe(true);
        expect(lampsOf(lab, other).every(({ on }) => on)).toBe(true);
        expect(lab.events.filter(({ type }) => type === 'furniture.switched')).toHaveLength(count);
      }
    }
  });

  it('put out the rest while one lamp burns', async () => {
    const lab = await startLab('slice', [createSwitches()]);
    const [first] = lampsOf(lab, 'shop') as [Piece];
    lab.app.ctx.do({ type: 'furniture.switch', piece: first.id, on: false });
    face(lab, 'shop');
    expect(wordsOf(lab)).toContain('Switch off');
    lab.tap('KeyE');
    expect(lampsOf(lab, 'shop').some(({ on }) => on)).toBe(false);
  });

  it('say so where no lamp hangs', async () => {
    const lab = await startLab('slice', [createSwitches()]);
    const [lamp] = lampsOf(lab, 'back') as [Piece];
    lab.app.ctx.do({ type: 'furniture.sell', piece: lamp.id });
    expect(lampsOf(lab, 'back')).toEqual([]);
    face(lab, 'back');
    expect(lab.player.aim?.target.kind).toBe('switch');
    expect(lab.offers).toMatchObject([{ verb: 'Switch on', unless: 'No lamp hangs here' }]);
  });
});
