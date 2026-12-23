/** The pictures of the grains belong together with the table of materials, and stay small. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'public/tex/grain');
const { grains, materials } = JSON.parse(readFileSync(join(root, 'src/data/specs/materials.json'), 'utf8'));

describe('grains', () => {
  it('have a picture each, and there are no others', () => {
    expect(readdirSync(folder).toSorted()).toEqual(grains.map((name) => `${name}.webp`).toSorted());
  });

  it('are there for every material', () => {
    expect(Object.values(materials).filter(({ grain }) => !grains.includes(grain))).toEqual([]);
  });

  it('are 1024 × 1024 pictures and take 3 MB together at most', () => {
    let sum = 0;
    for (const name of grains) {
      const file = readFileSync(join(folder, `${name}.webp`));
      sum += statSync(join(folder, `${name}.webp`)).size;
      expect([file.toString('latin1', 0, 4), file.toString('latin1', 8, 12)]).toEqual(['RIFF', 'WEBP']);
      expect([name, ...sizeOf(file)]).toEqual([name, 1024, 1024]);
    }
    expect(sum).toBeLessThan(3_000_000);
  });
});

/** Width and height from the first block of a WebP file: lossy, lossless or extended. */
function sizeOf(file) {
  const kind = file.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = file.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
}
