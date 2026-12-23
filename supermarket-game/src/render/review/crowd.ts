/** Every solid there is, three hundred of them, in rows along the street, with all their parts moving. */
import type { Ink } from '../../data/types';
import type { Feet, Foot } from '../feet';
import type { Solid, Solids } from '../solids/solids';
import type { Tripod } from '../camera';
import type { Exhibit } from './exhibit';

const COUNT = 300;
const COLUMNS = 30;
const INKS: readonly Ink[] = ['milk', 'mint', 'sky', 'butter', 'teal', 'coral', 'mustard', 'paper'];

export function createCrowd(solids: Solids, feet: Feet): Exhibit {
  const names = solids.shapes.names;
  const all: { solid: Solid; foot: Foot; start: number }[] = [];
  for (let i = 0; i < COUNT; i++) {
    const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
    const shape = solids.shapes.get(names[(i * 7 + row * 3) % names.length] as string);
    const [x, z, heading] = [-9 + column * 1.27, 1.25 + row * 1.08, -Math.PI / 2 + ((i * 37) % 11) * 0.03];
    const y = z > 3.5 && z < 9.5 ? -0.12 : 0;
    const solid = solids.add(shape.name, { x, y, z, heading }, { inks: [INKS[i % INKS.length] ?? null, INKS[(i * 3 + 2) % INKS.length] ?? null] });
    const foot = feet.add();
    foot.set(x, z, shape.max.x - shape.min.x, shape.max.z - shape.min.z, heading, 0.8, y);
    all.push({ solid, foot, start: (i * 0.37) % 3 });
  }
  return {
    camera: { pos: [-14.5, 6.4, 6.3], look: [2, -0.4, 6.1], fov: 52 } satisfies Tripod,
    frame(time) {
      for (const { solid, start } of all) {
        const open = 0.5 - 0.5 * Math.cos((time + start) * 2);
        for (const { name, limits: [least, most] } of solid.shape.moving) solid.move(name, least + (most - least) * open);
      }
    },
    dispose() {
      for (const { solid, foot } of all) {
        solid.remove();
        foot.remove();
      }
    },
  };
}
