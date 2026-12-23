/** Where the lanes of the street end: a wall with an arch, and the dark covered way behind it that people turn into. */
import { street } from '../../data/index';
import type { Ink, LaneId } from '../../data/types';
import { ROWS } from './lie';
import { buildArch, dice, type Site } from './parts';
import type { Paint, Range, Writer } from './writer';

/** Height of the wall, of its opening, and of what one sees of the ceiling behind it. */
const HIGH = 3.5;
const OPEN = 2.5;
const CEILING = 2.75;
const WALLS: Record<LaneId, { material: Paint['material']; ink: Ink; stone: Ink }> = {
  left: { material: 'brick', ink: 'oat', stone: 'steel' },
  right: { material: 'plaster', ink: 'ice', stone: 'steel' },
  far_left: { material: 'brick', ink: 'sand', stone: 'oat' },
  far_right: { material: 'plaster', ink: 'milk', stone: 'steel' },
};

export function buildWay(w: Writer, id: LaneId): void {
  const { x, z, arch, way } = street.lanes[id];
  const isNear = way.z[0] < z[0];
  const { material, ink, stone } = WALLS[id];
  const row = ROWS[isNear ? 'near' : 'far'];
  const thick = isNear ? z[0] - way.z[1] : way.z[0] - z[1];
  const back = -thick - (way.z[1] - way.z[0]);
  w.on({ ...row, at: [0, 0, isNear ? z[0] : z[1]] }, () => {
    const wall: Paint = {
      material, ink, second: (_a, y) => (y < 0.9 ? 'moss' : 'soot'), grain: 'a',
      worn: (a, y) => 0.12 + 0.4 * Math.max(0, 1 - y / 0.9) + 0.2 * Math.max(0, 1 - (HIGH - y) / 0.6) + 0.1 * dice(Math.round(a * 2) + Math.round(y * 2) * 3),
      open: (_a, y) => 0.55 + 0.35 * Math.min(1, y / 1.4),
    };
    const site: Pick<Site, 'w' | 'wall' | 'stone' | 'dirt'> = { w, wall, stone, dirt: 0.6 };
    const y: Range = [0, OPEN];
    w.sheet(x, [-0.1, HIGH], 0, wall, { holes: [{ a: arch, y }], cuts: { a: [arch[0] - 0.3, arch[1] + 0.3], y: [0.45, 0.9, HIGH - 0.6] } });
    const inside: Paint = { ...wall, worn: 0.3, open: 0.4 };
    w.reveal(arch, y, [-thick, 0], inside);
    buildArch(site, arch, OPEN, 0.42, inside);
    w.box(x, [HIGH, HIGH + 0.1], [-thick - 0.05, 0.06], { material: 'stone', ink: stone, second: 'moss', worn: 0.35 }, { chamfer: 0.015, back: true });

    // It gets darker with every step.
    const dark: Paint = { material: 'plaster', ink: 'steel', second: 'soot', faded: 0.5, open: (_a, _y, d) => 0.62 - 0.5 * Math.min(1, (-d - thick) / 1.8), grain: 'd' };
    const [left, right] = [x[0] + 0.02, x[1] - 0.02];
    w.shape([[left, 0, -thick], [left, 0, back], [left, CEILING, back], [left, CEILING, -thick]], dark);
    w.shape([[right, 0, back], [right, 0, -thick], [right, CEILING, -thick], [right, CEILING, back]], dark);
    w.shape([[left, CEILING, back], [right, CEILING, back], [right, CEILING, -thick], [left, CEILING, -thick]], dark);
    w.sheet([left, right], [0, CEILING], back + 0.01, { ...dark, grain: 'a' });
    w.shape([[left, 0.004, -0.02], [right, 0.004, -0.02], [right, 0.004, back], [left, 0.004, back]], { ...dark, material: 'paving', ink: 'steel' });
  });
}
