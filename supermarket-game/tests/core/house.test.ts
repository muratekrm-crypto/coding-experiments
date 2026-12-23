import { describe, expect, it } from 'vitest';
import { CEILING, rooms, walls } from '../../src/data/index';
import { wallBlocks, type Block, type Owned } from '../../src/data/plot';
import type { RoomId } from '../../src/data/types';
import { isInside } from '../../src/shared/grid';

const ours = (...ids: RoomId[]): Owned => (room) => ids.includes(room);
const everything: Owned = () => true;
const atStart = ours('shop', 'back');

function isSolid(blocks: Block[], x: number, y: number, z: number): boolean {
  return blocks.some((block) => isInside(block, { x, z }) && y > block.y[0] && y < block.y[1]);
}

describe('walls', () => {
  it('are open at a door, up to its top', () => {
    const blocks = wallBlocks(atStart);
    expect([0.1, 2.2, 2.4].map((y) => isSolid(blocks, 6.5, y, 0.25))).toEqual([false, false, true]);
    expect(isSolid(blocks, 5.5, 1, 0.25)).toBe(true);
  });

  it('are solid below and above a window', () => {
    const blocks = wallBlocks(atStart);
    expect([0.3, 1.5, 2.8].map((y) => isSolid(blocks, 3, y, 0.25))).toEqual([true, false, true]);
  });

  it('open to a neighbour only when both rooms are ours', () => {
    const passage = (owned: Owned) => !isSolid(wallBlocks(owned), 8.25, 1, -3);
    expect([atStart, ours('tailor'), ours('shop', 'tailor'), everything].map(passage)).toEqual([false, false, true, true]);
  });

  it('are cut into parts that neither overlap nor lose anything', () => {
    const volume = ({ x, z, y }: Block) => (x[1] - x[0]) * (z[1] - z[0]) * (y[1] - y[0]);
    const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);
    const whole = sum(walls.all.map((wall) => volume({ ...wall, y: [0, CEILING] })));
    const holes = sum(walls.all.flatMap((wall) => wall.openings.map(({ from, to, sill, top }) => (to - from) * (top - sill) * 0.5)));
    expect(sum(wallBlocks(everything).map(volume))).toBeCloseTo(whole - holes, 9);
  });

  it('let nobody out of a room except through its openings', () => {
    const blocks = wallBlocks(everything);
    for (const room of rooms.all.filter(({ use }) => use !== 'outside')) {
      const openings = walls.all.flatMap((wall) => wall.openings).filter(({ joins }) => joins.includes(room.id));
      expect(openings.length, room.id).toBeGreaterThan(0);
      for (const z of room.z) {
        const beyond = z === room.z[0] ? z - 0.25 : z + 0.25;
        for (let x = room.x[0] + 0.05; x < room.x[1]; x += 0.1) {
          const isOpening = openings.some(({ from, to }) => x > from && x < to);
          if (!isSolid(blocks, x, 1.2, beyond)) expect(isOpening, `${room.id} at x ${x}, z ${beyond}`).toBe(true);
        }
      }
    }
  });
});
