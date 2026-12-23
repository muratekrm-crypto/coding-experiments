/** Everybody within reach. Nothing can be done with them yet but to talk, once they have something to say. */
import type { Thing } from '../interact/things';
import { placeOf, type Crowd } from '../move/crowd';
import { partly } from '../player';

/** Metres around the player within which somebody can be pointed at. */
const NEAR = 3.5;

export function createPeople(crowd: Crowd): Thing<'person'> {
  return {
    kind: 'person',
    asked: 'frame',
    *boxes(ctx, alpha) {
      const { sim: { state }, player: { pose } } = ctx;
      const drawn = partly(ctx).view?.people;
      for (const body of Object.values(state.bodies)) {
        if (Math.abs(body.x - pose.x) > NEAR || Math.abs(body.z - pose.z) > NEAR) continue;
        const { x, z } = placeOf(crowd, body, alpha, drawn);
        yield { target: { kind: 'person', body: body.id }, x, y: body.height / 2, z, heading: body.heading, halfW: 0.24, halfH: body.height / 2, halfD: 0.16 };
      }
    },
  };
}
