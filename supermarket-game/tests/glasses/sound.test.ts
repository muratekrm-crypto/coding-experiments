/** What one hears of the glasses: themselves, close by, and the sea. */
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/app';
import { glasses } from '../../src/audio/map/glasses';
import { createPlayer } from '../../src/audio/player';
import type { Hit } from '../../src/audio/rules';
import type { UiCueName } from '../../src/ui/cues';

const hear = (name: UiCueName, value = 0): Hit[] => {
  const hits = glasses.cues?.[name]?.({ name, value, pan: 0 }, {} as Ctx, createPlayer(1)) ?? [];
  return Array.isArray(hits) ? hits : [hits as Hit];
};
const loops = (isUp: boolean) => glasses.loops?.({ glasses: { isUp } } as Ctx) ?? [];

describe('the sound of the glasses', () => {
  it('is at the ear, where the veil over the room does not reach it', () => {
    for (const name of ['glasses.up', 'glasses.down', 'glasses.into', 'glasses.out', 'glasses.notices'] as const) {
      const hits = hear(name);
      expect(hits.length, name).toBeGreaterThan(0);
      for (const { bus, at } of hits) expect([bus, at], name).toEqual(['interface', undefined]);
      // The first of it answers at once.
      expect(hits[0]?.delay ?? 0, name).toBe(0);
    }
  });

  it('what somebody wants rings higher and louder than what they only notice', () => {
    const [plain, wanted] = [hear('glasses.notices', 0)[0], hear('glasses.notices', 1)[0]];
    expect(wanted?.pitch).toBeGreaterThan(plain?.pitch ?? 0);
    expect(wanted?.db).toBeGreaterThan(plain?.db ?? 0);
  });

  it('leaves the sea, for as long as they are up', () => {
    expect(loops(true).map(({ sound }) => sound)).toEqual(['sea']);
    expect(loops(false)).toEqual([]);
    expect(glasses.loops?.({} as Ctx)).toEqual([]);
  });
});
