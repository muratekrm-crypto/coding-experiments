// The glaze as something to be seen in: the colour it has under the player and under the Pass, in the light that falls
// on it. Whatever shines and looks down shows it (solid.ts): the belly of the tweezers is pink over Pink Frosting and
// brown over the chocolate, which is most of what makes a polished thing belong where it is.

import { Vector3, type IUniform } from 'three';
import { PLATES, type PlateDef } from '../content/plates.ts';
import { R_TUBE, V_MAX, ringAt, tileAt } from '../sim/geom.ts';
import type { World } from '../sim/worldgen.ts';
import { linearRgb } from './build.ts';
import type { Light } from './daylight.ts';
import { lightOn } from './rig.ts';

/** Each zone's frosting, linear RGB, by its number (three each; none at 0). */
const frostingOf = (plate: PlateDef): Float64Array => new Float64Array([0, 0, 0, ...plate.zones.flatMap((z) => linearRgb(z.frosting))]);
/** How far round the player its colour is taken from, metres. */
const STEP = 1.2;
const UP = [0, 1, 0] as const;
/** How much of the glaze's colour the tool in the hand and the things on the Pass show (1: all of it). */
const HAND_TINT = 0.4;
const PASS_TINT = 0.6;

/** Some of a colour taken out of it, its lightness kept: with all of it, chrome near the glaze would pass for pink plastic. */
function pale(c: Vector3, tint: number): void {
  const grey = (c.x + c.y + c.z) / 3;
  c.set(grey + (c.x - grey) * tint, grey + (c.y - grey) * tint, grey + (c.z - grey) * tint);
}

export class UnderLight {
  /** Under the player; the same for the tool in the hand, paler; and under the Pass (the first zone's), a little paler. */
  readonly here: IUniform<Vector3> = { value: new Vector3() };
  readonly hand: IUniform<Vector3> = { value: new Vector3() };
  readonly pass: IUniform<Vector3> = { value: new Vector3() };
  private readonly falls = new Vector3();
  private frosting = frostingOf(PLATES[0]);

  /** Another plate is on the counter (the light on it comes next: light, update). */
  serve(plate: PlateDef): void {
    this.frosting = frostingOf(plate);
  }

  /** The light has changed: what falls on the glaze from above, before the exposure. */
  light(l: Light): void {
    const [r, g, b] = lightOn(l, UP);
    this.falls.set(r, g, b).multiplyScalar(1 / l.exposure);
    pale(this.pass.value.set(this.frosting[3], this.frosting[4], this.frosting[5]).multiply(this.falls), PASS_TINT);
  }

  /** The player stands at (u, v): the frosting there and a step away each way, so that it changes softly from one zone to the next. */
  update(world: World, u: number, v: number): void {
    const to = this.here.value.set(0, 0, 0);
    const frosting = this.frosting;
    for (let i = 0; i < 5; i++) {
      const du = i === 1 ? STEP : i === 2 ? -STEP : 0;
      const dv = i === 3 ? STEP : i === 4 ? -STEP : 0;
      const z = world.tileZone[tileAt(u + du / ringAt(v), Math.max(-V_MAX, Math.min(V_MAX - 1e-6, v + dv / R_TUBE)))] * 3;
      to.x += frosting[z] * 0.2;
      to.y += frosting[z + 1] * 0.2;
      to.z += frosting[z + 2] * 0.2;
    }
    to.multiply(this.falls);
    // The tool lies against the very glaze it shows: with all of its colour the steel would melt into it.
    pale(this.hand.value.copy(to), HAND_TINT);
  }
}
