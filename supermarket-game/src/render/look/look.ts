/**
 * A look is a way to draw the whole game: how surfaces answer to light, what the finished picture looks like, how the
 * light changes over the day, what materials are like. One folder next to this file and one line in list.ts.
 * Only one look is on at a time, and it can be changed while the game runs.
 */
import type { IUniform } from 'three';
import type { Ink, MaterialSpec } from '../../data/types';
import type { Lamps } from '../lamps';
import type { GrainSet } from '../material/grain';
import type { HourCurves, HourNow } from './hours';

export interface Look {
  /** Lower snake case: ?look=<id>, `ctx.view.useLook(id)`. */
  id: string;
  /**
   * GLSL: `vec3 shade(Surface s, Light l)` and `vec4 shadeGlass(Surface s, Light l)`. Both structs are described in
   * material/shaders/fragment.ts. The result is linear light, for glass multiplied with the opacity in w.
   */
  shade: string;
  /** GLSL: `vec3 sky(vec3 direction)`, linear light. The uniforms are described in sky/sky.ts. */
  sky: string;
  /**
   * GLSL: `vec3 finish(vec2 at)`, the colour of a pixel on the screen from 0 to 1, still linear. `sceneAt(at)` gives the
   * light of the scene, `softAt(at, level)` the same out of focus, `shapeAt(at)` what `shape` has left. See finish.ts.
   */
  finish: string;
  /**
   * GLSL: `vec4 shape(Surface s, float distance)`, four half floats for shapeAt(). Unless given they are the normal, from
   * 0 to 1, and the distance in metres. The sky leaves (0.5, 0.5, 0.5, 10000), glass what is behind it.
   */
  shape?: string;
  /**
   * GLSL: `vec3 contact(vec3 left)`, what is left of the light under and right beside what stands on a floor or a board, and
   * between goods, from 0 to 1; what is drawn there is multiplied with it. Unless given it is soft. No uniforms.
   */
  contact?: string;
  /** Uniforms of its own, for all of the above. Their names begin with uOwn, and the GLSL declares them. */
  uniforms?: Record<string, IUniform>;
  /** Runs whenever it is turned on, for pictures it needs in its uniforms. They may arrive later. */
  start?(): void;
  /** Runs when another one is turned on: free what start() has made. */
  stop?(): void;
  /** Sun, sky, exposure and lamps from morning to night. */
  hours: HourCurves;
  /** Runs before every picture, for uniforms of its own that change with the day: the light of the moment, its hour, and the lamps of the shop that are on. */
  follow?(now: HourNow, hour: number, lamps: Lamps['on']): void;
  /** Changes materials: another grain, more varnish, other inks. */
  material?(spec: MaterialSpec): MaterialSpec;
  /** What an ink turns into in the shade, as "#RRGGBB". Then `Surface.shadeInk` holds the partner of the ink; otherwise the ink itself. */
  shades?: Readonly<Record<Ink, string>>;
  /** Grain pictures of its own, for all or some of the grains; those of art/textures unless given. */
  grain?: GrainSet;
  /** Asks for `shape` and shapeAt(): lines around things, haze, a blurred far and near. Costs a second target. */
  silhouettes?: boolean;
  /** Asks for softAt(): a shine around lamps, a blurred far and near. Costs a row of smaller pictures. */
  softened?: boolean;
  /** Asks for `Surface.own`: a structure worked out from it goes with the thing, however it moves and bends. */
  rides?: boolean;
  /** People, hands and goods move in this many steps per second; smoothly unless given. */
  steps?: number;
}
