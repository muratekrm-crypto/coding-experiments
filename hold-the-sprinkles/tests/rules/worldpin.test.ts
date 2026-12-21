// The world a seed makes, pinned beside the two version numbers saves record
// (docs/SPEC.md, "Saves": "each save records the version of the world
// generator and of the tables it reads (zone shares, find placement), and after
// release a change to any of them comes with a migration or keeps the old
// generator beside the new one"). A save is rebuilt on its seed's world, so a
// change to that world under an old save must be caught by the version, never
// by a count that does not add up, and never not at all: a save that opens on a
// different world is the worst failure there is. This test fails when what a
// seed makes changes and neither version does, and when a version changes and
// the world does not. Checked back to the first save (M1, 98984c51): every
// commit since made the same world for these seeds and eight more (DXXX, M7-9).

import { describe, expect, it } from 'vitest';
import { HOUSE_SEED, WORLD_TABLE_VERSION } from '../../src/content/zones.ts';
import { crc32, crc32Words } from '../../src/platform/crc32.ts';
import { WORLD_GEN_VERSION, generateWorld, type World } from '../../src/sim/worldgen.ts';

const bytes = (a: ArrayBufferView): Uint8Array => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');

/** What a save stands on: the masks, the zone of every tile, the counts, the last sprinkle, the candy and the finds. */
function digest(w: World): Record<string, string> {
  return {
    masks: hex(crc32(bytes(w.orig))),
    tileZone: hex(crc32(bytes(w.tileZone))),
    tileStart: hex(crc32(bytes(w.tileStart))),
    zoneStart: hex(crc32Words(Array.from(w.zoneStart))),
    last: `${w.lastCell}/${w.lastSlot}`,
    candy: `${hex(crc32(bytes(w.candy)))}/${w.veinCount}/${w.veinCells}`,
    finds: hex(crc32Words(w.finds.flatMap((f) => [f.index, f.cell, f.zone]))),
    tileDist: hex(crc32(bytes(w.tileDist))),
  };
}

/** Pinned with WORLD_GEN_VERSION 1 and WORLD_TABLE_VERSION 1. */
const PINNED = {
  gen: 1,
  table: 1,
  seeds: {
    [HOUSE_SEED]: { masks: '1553bac7', tileZone: '20a0578b', tileStart: '6456618f', zoneStart: 'f246e61a', last: '2134025/2', candy: '0d099beb/224/32256', finds: '55b90494', tileDist: '89e435c8' },
    11: { masks: '7a67ec96', tileZone: 'cd349962', tileStart: '7f725068', zoneStart: 'ae069d17', last: '2134025/1', candy: '5deec7cd/224/33369', finds: 'e7ad0349', tileDist: '85e74a73' },
    22: { masks: '4084f91c', tileZone: '919a57b1', tileStart: '49b80d56', zoneStart: '7c2e0a0d', last: '2134025/1', candy: '8e2f700e/221/33050', finds: 'abd587ab', tileDist: 'f408fc97' },
  } as Record<number, Record<string, string>>,
};

describe('the world under the saves', () => {
  it('a seed makes the world pinned for its versions, and a version moves only with the world', () => {
    const now: Record<number, Record<string, string>> = {};
    for (const seed of [HOUSE_SEED, 11, 22]) now[seed] = digest(generateWorld(seed));
    const versions = { gen: WORLD_GEN_VERSION, table: WORLD_TABLE_VERSION };
    const same = JSON.stringify(now) === JSON.stringify(PINNED.seeds);
    const sameVersions = versions.gen === PINNED.gen && versions.table === PINNED.table;
    if (!same && sameVersions)
      throw new Error(
        'The world a seed makes has changed, but WORLD_GEN_VERSION and WORLD_TABLE_VERSION have not. Every save rebuilds its world from the seed, so ' +
          'an old save would now open on a different donut. Bump WORLD_GEN_VERSION (src/sim/worldgen.ts) for a change to the generator, or ' +
          'WORLD_TABLE_VERSION (src/content/zones.ts) for a change to a table it reads, and then either migrate the old saves (src/sim/serialize.ts) or ' +
          'keep the old generator beside the new one (docs/SPEC.md, "Saves"); during the build a bump may simply refuse the old saves by their version. ' +
          `Then pin the new world here. Now: ${JSON.stringify(now)}`,
      );
    if (same && !sameVersions)
      throw new Error(
        `WORLD_GEN_VERSION or WORLD_TABLE_VERSION changed (${JSON.stringify(versions)}, pinned ${PINNED.gen} and ${PINNED.table}) but the world every seed ` +
          'makes did not: the bump refuses every earlier save for nothing. Undo it, or, if the change is real, show it here with a seed whose world it changes.',
      );
    if (!same) {
      // a new world with new versions: pin it
      throw new Error(`The world changed with its version (${JSON.stringify(versions)}): pin it here. Now: ${JSON.stringify(now)}`);
    }
    expect(now).toEqual(PINNED.seeds);
  });
});
