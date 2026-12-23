/** Everything our studio can draw: `press.move({ x, y, scale }, () => pictures.apple(press, tones))`. About 100 × 100 around the origin. */
import type { Press } from '../press';
import { svg } from '../shape';
import * as animals from './animals';
import * as faces from './faces';
import { fish, scales, type FishKind } from './fish';
import * as flowers from './flowers';
import * as fruit from './fruit';
import * as grain from './grain';
import * as land from './land';
import * as table from './table';
import type { Tones } from './tones';
import * as vegetables from './vegetables';

export type Picture = (press: Press, tones: Tones) => void;

const swim = (kind: FishKind): Picture => (press, tones) =>
  press.move({ x: -42 }, () => fish(press, tones, kind, (outline) => kind !== 'mackerel' && scales(press, tones.light, outline)));

const tomato: Picture = (press, tones) => {
  vegetables.tomato(press, tones);
  vegetables.calyx(press, tones.dark);
};

const pod: Picture = (press, tones) => {
  press.move({ turn: -0.3 }, () => {
    press.fill(tones.dark, svg('M-58 4 C-40 -30 40 -30 58 -6 C44 34 -40 34 -58 4 Z'));
    for (const [x, r] of [[-36, 11], [-13, 13.6], [13, 14], [37, 11]] as const) vegetables.pea(press, tones, x, 0, r);
  });
};

const sea: Picture = (press, { main, light }) => {
  const row = { from: -50, to: 50, floor: 40, long: 34 };
  press.inside(svg('M-50 -50 H50 V40 H-50 Z'), () => {
    land.waves(press, main, light, { ...row, y: -6 });
    land.waves(press, main, light, { ...row, y: 8, shift: 17 });
    land.waves(press, main, light, { ...row, y: 22, shift: 4 });
  });
};

const { sunFace, moonFace, laugh, profile } = faces;
const { cob, bean, carrot, mushroom, onion } = vegetables;
const { field, wheel, windmill } = land;

/** By name, so that a product can say `picture: 'apple'`. */
export const pictures = {
  ...fruit,
  tomato, cob, bean, pod, carrot, mushroom, onion,
  ...grain, ...table,
  sardine: swim('sardine'), mackerel: swim('mackerel'), tuna: swim('tuna'),
  ...animals,
  sunFace, moonFace, laugh, profile,
  sea, field, wheel, windmill,
  ...flowers,
} satisfies Record<string, (press: Press, tones: Tones, ...more: never[]) => void>;

export type PictureName = keyof typeof pictures;
