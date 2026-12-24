/**
 * The floor as people have used it today, like boards worn bright by feet: where many walked the lamplight lies on the
 * wood, and where they stopped the boards are polished in small round spots. One flat piece for the whole shop.
 */
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DataTexture, GLSL3, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial,
  RGFormat, Sphere, UnsignedByteType, Vector2, Vector4, type IUniform, type Scene,
} from 'three';
import { exposure } from '../finish';
import { inkColour } from '../material/inks';

export interface Use {
  size: number;
  cells: readonly { x: number; z: number; walked: number; stood: number }[];
}

export interface Floor {
  /** `area`: everything that belongs to us, as x and z from and to. */
  show(use: Use, area: { x: readonly [number, number]; z: readonly [number, number] }): void;
  frame(up: number, seconds: number): void;
  dispose(): void;
}

/** Above the floor and the soft dark feet of what stands on it. */
const LIFT = 0.007;
/** The most used places of all must not outshine the rest: this part of them counts as full. */
const FULL = 0.94;

const vec3 = (rgb: readonly number[]) => `vec3(${rgb.map((part) => part.toFixed(4)).join(', ')})`;

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec4 uArea;   // x and z from, width and depth
in vec2 position;     // 0 to 1
out vec2 vPlace;
void main() {
  vPlace = uArea.xy + position * uArea.zw;
  gl_Position = projectionMatrix * (viewMatrix * vec4(vPlace.x, ${LIFT.toFixed(3)}, vPlace.y, 1.0));
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vPlace;
uniform sampler2D uUse;
uniform vec4 uGrid;   // where the first square begins, its side, and how many there are
uniform vec2 uCells;
uniform vec3 uEye;
uniform float uUp;
uniform float uSeconds;
uniform float uExposure;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShape;

/** Softly between the squares, without their corners showing. */
vec2 useAt(vec2 cell) {
  vec2 at = cell - 0.5;
  vec2 f = fract(at);
  vec2 whole = at - f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f);
  vec2 w2 = 2.0 / 3.0 - 0.5 * (1.0 - f) * (1.0 - f) * (1.0 + f);
  vec2 w3 = f * f * f / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = w2 + w3;
  vec2 a = (whole + w1 / g0 - 0.5) / uCells;
  vec2 b = (whole + 1.5 + w3 / g1) / uCells;
  return g0.y * (g0.x * texture(uUse, a).rg + g1.x * texture(uUse, vec2(b.x, a.y)).rg)
       + g1.y * (g0.x * texture(uUse, vec2(a.x, b.y)).rg + g1.x * texture(uUse, b).rg);
}

void main() {
  vec2 cell = (vPlace - uGrid.xy) / uGrid.z;
  vec2 use = useAt(cell);
  float way = smoothstep(0.04, 0.95, use.x);
  // Polished spots, one for every square somebody stopped on, the larger the longer.
  vec2 middle = floor(cell) + 0.5;
  float stop = texture(uUse, middle / uCells).g;
  float px = fwidth(cell.x) + fwidth(cell.y);
  float radius = 0.1 + 0.3 * sqrt(stop);
  float spot = stop > 0.12 ? 1.0 - smoothstep(radius * 0.35, radius + px, length(cell - middle)) : 0.0;
  float shown = uUp * smoothstep(0.0, 0.35, uSeconds - 0.1 - 0.045 * distance(uEye.xz, vPlace));
  vec3 light = ${vec3(inkColour('lamp'))} * (0.045 * way + 0.12 * spot * (0.35 + 0.65 * stop));
  oLight = vec4(light * shown / uExposure, (0.62 * way + 0.3 * spot) * shown);
  oShape = vec4(0.0);
}
`;

export function createFloor(scene: Scene, uEye: IUniform): Floor {
  const uniforms = {
    uUp: { value: 0 }, uSeconds: { value: 0 }, uEye, uExposure: exposure, uUse: { value: null as DataTexture | null },
    uArea: { value: new Vector4() }, uGrid: { value: new Vector4(0, 0, 1, 0) }, uCells: { value: new Vector2(1, 1) },
  };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.boundingSphere = new Sphere();
  const mesh = new Mesh(geometry, new RawShaderMaterial({
    name: 'worn floor', glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
  }));
  mesh.name = 'worn floor';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 298;
  scene.add(mesh);

  return {
    show({ size, cells }, { x, z }) {
      // One empty square all round, so that nothing ends at the edge.
      const [x0, z0] = [Math.floor(x[0] / size) - 1, Math.floor(z[0] / size) - 1];
      const [across, deep] = [Math.ceil(x[1] / size) + 1 - x0, Math.ceil(z[1] / size) + 1 - z0];
      let texture = uniforms.uUse.value;
      if (texture?.image.width !== across || texture.image.height !== deep) {
        texture?.dispose();
        texture = new DataTexture(new Uint8Array(across * deep * 2), across, deep, RGFormat, UnsignedByteType);
        [texture.name, texture.minFilter, texture.magFilter, texture.unpackAlignment] = ['worn floor', LinearFilter, LinearFilter, 1];
        uniforms.uUse.value = texture;
      }
      const inside = cells.filter((cell) => cell.x > x[0] && cell.x < x[1] && cell.z > z[0] && cell.z < z[1]);
      const full = (of: 'walked' | 'stood', least: number) => {
        const used = inside.map((cell) => cell[of]).filter((many) => many > 0).toSorted((a, b) => a - b);
        return Math.max(least, used[Math.floor(used.length * FULL)] ?? 0);
      };
      const [walked, stood] = [full('walked', 8), full('stood', 12)];
      const data = texture.image.data as Uint8Array;
      data.fill(0);
      for (const cell of inside) {
        const at = 2 * (Math.floor(cell.x / size) - x0 + across * (Math.floor(cell.z / size) - z0));
        data[at] = 255 * Math.min(1, cell.walked / walked) ** 0.75;
        data[at + 1] = 255 * Math.min(1, cell.stood / stood) ** 0.75;
      }
      texture.needsUpdate = true;
      uniforms.uArea.value.set(x[0], z[0], x[1] - x[0], z[1] - z[0]);
      uniforms.uGrid.value.set(x0 * size, z0 * size, size, 0);
      uniforms.uCells.value.set(across, deep);
    },
    frame(up, seconds) {
      uniforms.uUp.value = up;
      uniforms.uSeconds.value = seconds;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
      uniforms.uUse.value?.dispose();
    },
  };
}
