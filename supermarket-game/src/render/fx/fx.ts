/** All dust and all scraps of the shop in one draw call. Their numbers are written when they come; after that only the time goes on. */
import {
  BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  RawShaderMaterial, Sphere, ZeroFactor, type Scene,
} from 'three';
import { LIGHT_DEFINES, type WorldUniforms } from '../material/materials';
import { INKS, inkNumber } from '../material/inks';
import type { PassHook } from '../passes';
import { fragmentShader, vertexShader } from './shader';
import type { Fx, Spot3 } from './types';

/** At once. The oldest makes room. */
const ROOM = 96;
/** After everything solid, the glass and the hands. */
const ORDER = 230;

const DUST = { size: 0.16, count: 3, strength: 0.6, lasts: 0.75, drag: 7 } as const;
/** Drag per second, metres per second at which they fall in the end, turns on the way, metres. */
const SCRAPS = { paper: { drag: 5, falls: 0.7, turns: 2, size: 0.03, ink: 'milk' }, card: { drag: 2.4, falls: 2.6, turns: 3, size: 0.024, ink: 'sand' } } as const;
/** Metres across. They hang rather than fall. */
const MOTES = { size: 0.0032, count: 8, loose: 0.05, strength: 0.4, lasts: 1.3, drag: 5, falls: 0.035 } as const;
const STILL: Spot3 = { x: 0, y: 0, z: 0 };

export interface AllFx extends Fx {
  frame(dt: number): void;
  /** Another world: the air is clear. */
  reset(): void;
  setCalm(isCalm: boolean): void;
  dispose(): void;
}

export function createFx({ world, uniforms, passes }: { world: Scene; uniforms: WorldUniforms; passes: Set<PassHook> }): AllFx {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), 2));
  geometry.setIndex([0, 2, 1, 0, 3, 2]);
  geometry.instanceCount = ROOM;
  geometry.boundingSphere = new Sphere();
  const row = (name: string) => {
    const made = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
    made.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, made);
    return made;
  };
  const [from, way, look, fall] = [row('iFrom'), row('iWay'), row('iLook'), row('iFall')];
  const rows = [from, way, look, fall];
  const now = { value: 0 };

  const material = new RawShaderMaterial({
    name: 'dust and scraps', glslVersion: GLSL3, vertexShader, fragmentShader, side: DoubleSide, defines: { ...LIGHT_DEFINES, INKS, SUN_TAPS: 1 },
    uniforms: { ...uniforms, uFxInks: uniforms.uInks, uNow: now },
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'dust and scraps';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = ORDER;
  world.add(mesh);
  // Too small for mirrors, and too thin for the sun.
  const hook: PassHook = (_, pass) => void (mesh.visible = pass === 'eye' && now.value < until);
  passes.add(hook);

  let next = 0;
  /** When the last of them is gone. */
  let until = 0;
  let isCalm = false;
  let dice = 1;

  /** −1 to 1. The same shop shows the same dust: nothing here belongs to the simulation. */
  function chance(): number {
    dice = (Math.imul(dice, 1103515245) + 12345) & 0x7fffffff;
    return dice / 0x3fffffff - 1;
  }

  function add(x: number, y: number, z: number, vx: number, vy: number, vz: number, lasts: number): number {
    const at = next;
    next = (next + 1) % ROOM;
    from.setXYZW(at, x, y, z, now.value);
    way.setXYZW(at, vx, vy, vz, lasts);
    until = Math.max(until, now.value + lasts);
    return at;
  }

  function send(first: number, count: number): void {
    for (const each of rows) {
      // Around the end it is simpler to send everything.
      if (first + count > ROOM) each.clearUpdateRanges();
      else each.addUpdateRange(first * 4, count * 4);
      each.needsUpdate = true;
    }
  }

  return {
    puff(at, { ink = 'oat', size = DUST.size, count: wanted = DUST.count, out = STILL, wide = 0, strength = DUST.strength, lasts = DUST.lasts } = {}) {
      const count = isCalm ? 1 : Math.min(6, Math.max(1, Math.round(wanted)));
      const push = isCalm ? 0 : DUST.drag;
      const far = Math.hypot(out.x, out.z);
      const [sideX, sideZ] = far > 1e-6 ? [out.z / far, -out.x / far] : [1, 0];
      const first = next;
      for (let i = 0; i < count; i++) {
        const along = count === 1 ? 0 : ((2 * i) / (count - 1) - 1) * wide;
        const loose = size * 0.22;
        // `out` is how fast it sets off, and the drag stops it at once: so that much further.
        const swell = push * size * 0.3;
        const one = add(
          at.x + sideX * along + chance() * loose, at.y + (0.5 + 0.5 * chance()) * loose, at.z + sideZ * along + chance() * loose,
          (isCalm ? 0 : out.x) + sideX * along * 0.6 + chance() * swell, (isCalm ? 0 : out.y) + (0.6 + 0.4 * chance()) * swell * 0.5, (isCalm ? 0 : out.z) + sideZ * along * 0.6 + chance() * swell,
          lasts * (1 + 0.2 * chance()),
        );
        const own = size * (0.85 + 0.25 * chance());
        look.setXYZW(one, own * 0.35, own, inkNumber(ink), strength);
        fall.setXYZW(one, DUST.drag, -0.015, 1e3, 0);
      }
      send(first, count);
    },

    motes(at, { ink = 'milk', count: wanted = MOTES.count, loose = MOTES.loose, out = STILL, strength = MOTES.strength, lasts = MOTES.lasts } = {}) {
      if (isCalm) return;
      const count = Math.min(16, Math.max(1, Math.round(wanted)));
      const first = next;
      const fast = 0.12 + 0.5 * Math.hypot(out.x, out.y, out.z);
      for (let i = 0; i < count; i++) {
        const share = 0.55 + 0.45 * chance();
        const one = add(
          at.x + chance() * loose, at.y + chance() * loose * 0.4, at.z + chance() * loose,
          out.x * share + chance() * fast, out.y * share + (0.3 + 0.7 * chance()) * fast, out.z * share + chance() * fast, lasts * (1 + 0.35 * chance()),
        );
        const own = MOTES.size * (1 + 0.45 * chance());
        look.setXYZW(one, own, own, inkNumber(ink), strength);
        // Below 0: turns a second, and it lights up at each of them.
        fall.setXYZW(one, MOTES.drag, MOTES.falls, 1e3, -(1.2 + 0.7 * chance()));
      }
      send(first, count);
    },

    scraps(at, { of, ink = SCRAPS[of].ink, count: wanted = 4, size = SCRAPS[of].size, out = STILL, floor, lasts = 1.6 }) {
      if (isCalm) return;
      const count = Math.min(12, Math.max(1, Math.round(wanted)));
      const { drag, falls, turns } = SCRAPS[of];
      const first = next;
      const fast = 0.35 + 0.45 * Math.hypot(out.x, out.y, out.z);
      for (let i = 0; i < count; i++) {
        const up = out.y + (0.4 + 0.6 * chance()) * fast;
        const one = add(at.x + chance() * size, at.y + chance() * size * 0.5, at.z + chance() * size, out.x + chance() * fast, up, out.z + chance() * fast, lasts * (1 + 0.15 * chance()));
        const own = size * (1 + 0.35 * chance());
        look.setXYZW(one, own, own, inkNumber(ink), 1);
        const lies = floor === undefined ? lasts * 1.3 : landing(from.getY(one) - floor, up, drag, falls);
        fall.setXYZW(one, drag, falls, Math.max(0.05, lies), Math.max(0.5, turns * lies * (1 + 0.4 * chance())));
      }
      send(first, count);
    },

    get count() {
      let count = 0;
      for (let i = 0; i < ROOM; i++) if (way.getW(i) > 0 && now.value - from.getW(i) < way.getW(i)) count++;
      return count;
    },

    frame(dt) {
      if (now.value >= until) {
        // Small numbers are exact ones.
        if (now.value > 0) clear();
        return;
      }
      now.value += dt;
    },
    reset: clear,
    setCalm(is) {
      isCalm = is;
    },
    dispose() {
      passes.delete(hook);
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };

  function clear(): void {
    [now.value, until, next] = [0, 0, 0];
    for (let i = 0; i < ROOM; i++) way.setW(i, 0);
    way.clearUpdateRanges();
    way.needsUpdate = true;
    mesh.visible = false;
  }
}

/** Seconds until something that sets off upwards at `up` has come down by `height`, as the shader moves it. */
export function landing(height: number, up: number, drag: number, falls: number): number {
  let [soon, late] = [0, 1];
  const below = (t: number) => {
    const slowed = (1 - Math.exp(-drag * t)) / drag;
    return up * slowed - falls * (t - slowed) < -height;
  };
  while (!below(late) && late < 32) late *= 2;
  for (let i = 0; i < 18; i++) {
    const t = (soon + late) / 2;
    if (below(t)) late = t;
    else soon = t;
  }
  return late;
}
