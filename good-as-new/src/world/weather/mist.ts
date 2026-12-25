/**
 * Fog as a puppet film has it: cotton pulled so thin that one sees through it, a few long pieces that drift
 * along the street. The grey between things is the business of the light; this is what one can point at.
 */
import type { WebGLRenderTarget } from 'three';
import { luck } from '../looks/motion/twos.ts';
import { colourIndex } from '../render/vertex.ts';
import type { Stage } from '../render/stage.ts';
import { Cloud } from '../fx/cloud.ts';
import type { Tuft } from '../fx/cloud.ts';

const PIECES = 14;
/** Metres: how far they drift before they begin again, and where. */
const [LEFT, LONG] = [-11, 22];
const POSE = 1 / 12;
/** Nobody walks around with cotton before their eyes. */
const [NEAR, CLEAR] = [1.6, 3.2];

export class Mist {
  much = 0;
  few = false;
  readonly #cloud: Cloud;
  readonly #stage: Stage;
  readonly #tuft: Tuft = { x: 0, y: 0, z: 0, big: 0, px: 0, py: 0, pz: 0, turn: 0, colour: colourIndex('white'), tile: 0, cut: 0, open: 1 };
  #time = 0;

  constructor(stage: Stage, wool: WebGLRenderTarget) {
    this.#stage = stage;
    this.#cloud = new Cloud(stage, wool, PIECES);
    this.#cloud.mesh.visible = false;
  }

  get covers(): number {
    return this.#cloud.mesh.visible ? this.#cloud.covers : 0;
  }

  view(dt: number): void {
    this.#time = (this.#time + dt) % 7200;
    const cloud = this.#cloud, one = this.#tuft, eye = this.#stage.camera.position;
    cloud.begin();
    if (this.much > 0.02) {
      const t = Math.floor(this.#time / POSE) * POSE;
      const pieces = this.few ? PIECES >> 1 : PIECES;
      for (let i = 0; i < pieces; i++) {
        const gone = t * (0.10 + 0.12 * luck(i, 1)) + luck(i, 2) * LONG, share = (gone % LONG) / LONG;
        const turn = Math.floor(gone / LONG);
        one.x = LEFT + share * LONG;
        one.z = 6.8 + 10.5 * luck(i + turn * 31, 3);
        one.y = 0.25 + 1.1 * luck(i + turn * 31, 4) ** 1.5 + 0.08 * Math.sin(t * 0.3 + i);
        one.big = 0.55 + 0.75 * luck(i, 5);
        one.px = 1.1 + 0.4 * Math.sin(t * 0.21 + i * 2);
        one.py = 0.10 * Math.sin(t * 0.17 + i);
        one.turn = 0.25 * Math.sin(t * 0.13 + i * 1.7);
        one.tile = 8 + ((i + turn) % 4);
        const ends = Math.min(1, share * 6, (1 - share) * 6), away = Math.hypot(one.x - eye.x, one.y - eye.y, one.z - eye.z);
        one.cut = 1 - 0.62 * this.much * ends * Math.min(1, Math.max(0, (away - NEAR) / (CLEAR - NEAR)));
        cloud.add(one);
      }
    }
    cloud.end();
  }

  dispose(): void {
    this.#cloud.dispose();
  }
}
