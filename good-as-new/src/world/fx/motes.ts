/**
 * Dust that hangs where light is: fluff as big as on a film set. It is stirred by whoever walks through
 * it and by whatever moves the air, and takes a while to come to rest. Outside the light nobody sees it, so there is none.
 */
import { Vector3 } from 'three';
import { Twos, luck } from '../looks/motion/twos.ts';
import { sunDirection } from '../render/daylight.ts';
import type { Daylight } from '../render/daylight.ts';
import type { Opening } from '../render/place.ts';
import type { HandLamp } from '../render/stage.ts';
import { colourIndex } from '../render/vertex.ts';
import type { Cloud, Tuft } from './cloud.ts';
import { TUFTS } from './cloud.ts';

interface Mote extends Tuft {
  vx: number;
  vy: number;
  vz: number;
  salt: number;
  size: number;
  spin: number;
}

/** How many of them hang round a hand lamp, and how far from it. */
const AT_LAMP = 16;
const REACH = 0.9;
const POSE = 1 / 12;

export class Motes {
  readonly #motes: Mote[] = [];
  readonly #twos = new Twos();
  readonly #opening: Opening;
  readonly #lamp: HandLamp;
  readonly #sun = new Vector3();
  #shines = false;
  #count = 0;
  /** Where somebody is, and how fast they go. */
  readonly #body = new Vector3();
  readonly #goes = new Vector3();
  #known = false;

  constructor(opening: Opening, lamp: HandLamp, room: number) {
    this.#opening = opening;
    this.#lamp = lamp;
    const colour = colourIndex('white');
    for (let i = 0; i < room; i++) {
      this.#motes.push({
        x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, salt: i, size: 0.004 + 0.013 * luck(i, 4) ** 2.5, spin: (luck(i, 5) - 0.5) * 1.4,
        big: 0, px: 0, py: 0, pz: 0, turn: luck(i, 6) * 6.28, colour, tile: TUFTS.torn[0] + Math.floor(luck(i, 7) * TUFTS.torn[1]), cut: 1, open: 1,
      });
    }
  }

  get room(): number {
    return this.#motes.length;
  }

  set light({ sun }: Daylight) {
    const shone = this.#shines;
    this.#shines = sun.strength > 0.05;
    if (this.#shines) this.#sun.set(...sunDirection(sun));
    // Those that hung round the lamp are no longer where the light is.
    if (shone !== this.#shines) for (const mote of this.#motes) mote.cut = 1;
  }

  /** 1 in the middle of the light, 0 outside it. */
  #lit(m: Mote): number {
    if (!this.#shines) {
      const { at, to } = this.#lamp;
      const [x, y, z] = [m.x - at.x, m.y - at.y, m.z - at.z], far = Math.hypot(x, y, z);
      const along = (x * to.x + y * to.y + z * to.z) / Math.max(far, 1e-3);
      return this.#lamp.on ? Math.min(1, Math.max(0, (REACH - far) * 4)) * Math.min(1, Math.max(0, (along - 0.6) * 5)) : 0;
    }
    const { left, right, bottom, top, z } = this.#opening, sun = this.#sun;
    if (m.z > z - 0.1 || sun.z < 0.05) return 0;
    const t = (z - m.z) / sun.z, x = m.x + sun.x * t, y = m.y + sun.y * t;
    return Math.min(1, Math.max(0, Math.min(x - left, right - x, y - bottom, top - y) * 6));
  }

  /** Somewhere in the light, at rest. */
  #begin(m: Mote): void {
    const n = this.#count++;
    m.vx = m.vy = m.vz = 0;
    if (this.#shines) {
      const { left, right, bottom, top, z } = this.#opening, sun = this.#sun;
      const [x, y] = [left + luck(n, 11) * (right - left), bottom + (0.06 + 0.94 * luck(n, 12) ** 0.7) * (top - bottom)];
      const far = 0.15 + luck(n, 13) * Math.max(0, (y - 0.08) / Math.max(0.05, sun.y) - 0.15);
      m.x = x - sun.x * far;
      m.y = y - sun.y * far;
      m.z = z - sun.z * far;
    } else {
      const { at, to } = this.#lamp, far = 0.12 + 0.7 * luck(n, 14), wide = far;
      m.x = at.x + to.x * far + (luck(n, 15) - 0.5) * wide;
      m.y = at.y + to.y * far + (luck(n, 16) - 0.5) * wide;
      m.z = at.z + to.z * far + (luck(n, 17) - 0.5) * wide;
    }
    m.cut = 0.9;
  }

  /** Whoever walks here drags the air along. */
  walks(x: number, z: number, dt: number): void {
    const body = this.#body;
    if (this.#known && dt > 0) this.#goes.set((x - body.x) / dt, 0, (z - body.z) / dt).clampLength(0, 3);
    body.set(x, 0, z);
    this.#known = true;
  }

  /** Air moves at `at`, metres a second: a shutter, a door that is slammed. */
  stir(at: Vector3, way: Vector3, wide: number): void {
    for (const m of this.#motes) {
      const near = Math.exp(-((m.x - at.x) ** 2 + (m.y - at.y) ** 2 + (m.z - at.z) ** 2) / (wide * wide));
      m.vx += way.x * near;
      m.vy += way.y * near;
      m.vz += way.z * near;
    }
  }

  /** True if anything has moved. */
  pass(dt: number): boolean {
    const before = this.#twos.step;
    this.#twos.pass(dt, this.#pose);
    return this.#twos.step !== before;
  }

  readonly #pose = (step: number): void => {
    const t = step * POSE, { x, z } = this.#body, goes = this.#goes, fast = Math.hypot(goes.x, goes.z);
    const shown = this.#shines ? this.#motes.length : this.#lamp.on ? AT_LAMP : 0;
    for (let i = 0; i < this.#motes.length; i++) {
      const m = this.#motes[i]!;
      if (i >= shown) {
        m.cut = 1;
        continue;
      }
      if (m.cut >= 1) this.#begin(m);
      if (fast > 0.15) {
        // Taken along beside the body, and round behind it.
        const [dx, dz] = [m.x - x, m.z - z], near = Math.exp(-(dx * dx + dz * dz) / 0.45) * (m.y < 1.9 ? 1 : 0.4);
        m.vx += (goes.x * 0.5 + (dz / 0.6) * fast * 0.5) * near;
        m.vz += (goes.z * 0.5 - (dx / 0.6) * fast * 0.5) * near;
        m.vy += fast * 0.22 * near * luck(m.salt, step);
      }
      const kept = Math.exp(-1.6 * POSE);
      m.vx = m.vx * kept + Math.sin(t * 0.35 + m.salt * 1.9 + m.y * 2) * 0.0035;
      m.vy = m.vy * kept + (Math.sin(t * 0.47 + m.salt * 2.7) * 0.003 - 0.0012);
      m.vz = m.vz * kept + Math.cos(t * 0.31 + m.salt * 1.3 + m.y * 2.2) * 0.0035;
      m.x += m.vx * POSE;
      m.y = Math.max(0.02, m.y + m.vy * POSE);
      m.z += m.vz * POSE;
      m.turn += (m.spin + 5 * Math.hypot(m.vx, m.vz)) * POSE;
      const lit = this.#lit(m);
      m.cut += ((lit > 0 ? 0.26 + (1 - lit) * 0.4 : 1.2) - m.cut) * 0.4;
      m.big = m.size * (this.#shines ? 1 : 0.32);
      m.open = 1;
    }
  };

  /** Lays them out among whatever else there is. */
  readonly lay = (cloud: Cloud): void => {
    for (const mote of this.#motes) cloud.add(mote);
  };
}
