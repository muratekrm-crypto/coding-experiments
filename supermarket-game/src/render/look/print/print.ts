import { Vector4 } from 'three';
import { exposure } from '../../finish';
import { base } from '../base/base';
import type { Look } from '../look';
import { day, turnTo } from './day';
import { finish, shape } from './finish';
import { shades } from './inks';
import { material } from './kinds';
import { contact, shade } from './shade';
import { sky } from './sky';

/** So many lamps draw their light on walls and floor at the same time. */
const LAMPS = 8;
const lamps = Array.from({ length: LAMPS * 2 }, () => new Vector4());
const count = { value: 0 };

/** The shop as a silkscreen poster that moves: light in a few flat shapes, and an ink of its own for the shade. */
export const print: Look = {
  id: 'print', shade, shape, contact, sky, finish, hours: base.hours, shades, material, silhouettes: true,
  uniforms: { ...day, uOwnExposure: exposure, uOwnLampCount: count, uOwnLamps: { value: lamps } },
  follow(now, hour, on) {
    turnTo(hour, now);
    count.value = now.lamps > 0 ? Math.min(LAMPS, on.length) : 0;
    for (let i = 0; i < count.value; i++) {
      const lamp = on[i] as (typeof on)[number];
      lamps[2 * i]?.set(lamp.x, lamp.y, lamp.z, lamp.isOpen ? 1 : 0);
      lamps[2 * i + 1]?.set(lamp.half.x, lamp.half.z, lamp.strength, 0);
    }
  },
};
