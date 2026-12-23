/**
 * The dark around goods in a shelf, where the goods themselves cannot show it: soft on the board where a tin touches it,
 * and between and behind the rows down to the back of the shelf. Flat pieces that take light away, all in one draw call.
 */
import {
  BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor,
  RawShaderMaterial, Sphere, SrcColorFactor, ZeroFactor, type Scene,
} from 'three';
import { shelfShader } from '../material/shaders/shelf';
import type { Bunch } from './crowd';

/**
 * Numbers of one of them: x, y, z, heading; half width, half depth or height, kind, strength; depth, ceiling, cover, reach.
 * Curtains have in place of the strength how closed it is at both sides, see closedOf(). Those on the highest board end in the air.
 */
export const SHADE = 12;
export const KIND = { box: 0, round: 1, curtain: 2, topCurtain: 3 } as const;

/** Two shares in one number. */
export const closedOf = (left: number, right: number): number => Math.round(left * 15) + 16 * Math.round(right * 15);

/** Metres beside a package after which nothing is seen of its shade on the board. */
const REACH = 0.03;

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
in vec2 position;
in vec4 iAt;
in vec4 iSize;
in vec4 iGap;
out vec2 vAt;
flat out vec4 vSize;
flat out vec4 vGap;
void main() {
  vSize = iSize;
  vGap = iGap;
  bool isCurtain = iSize.z > 1.5;
  vAt = position * (iSize.xy + (isCurtain ? 0.0 : ${REACH.toFixed(3)}));
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  // A curtain hangs above its middle, the others lie on the board.
  vec3 local = isCurtain ? vec3(vAt.x, vAt.y + iSize.y, 0.0) : vec3(vAt.x, 0.0012, vAt.y);
  vec3 world = iAt.xyz + vec3(c * local.x + s * local.z, local.y, c * local.z - s * local.x);
  gl_Position = projectionMatrix * (viewMatrix * vec4(world, 1.0));
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vSize;
flat in vec4 vGap;
layout(location = 0) out vec4 oLight;
#ifdef SHAPES
layout(location = 1) out vec4 oShape;
#endif
${shelfShader}
void main() {
  float light;
  // What little there is behind the goods has met wood and card, and is warm.
  vec3 tint = vec3(1.0);
  if (vSize.z > 1.5) {
    float height = vAt.y + vSize.y;
    light = gapLight(vec2(1.0, 0.0), vGap.x, vGap.y - height, vGap.z - height, vGap.w);
    vec2 closed = vec2(mod(vSize.w, 16.0), floor(vSize.w / 16.0)) / 15.0;
    // From a free place beside it light falls in, and what comes in from the front is thrown back and forth.
    float beside = 1.0 - mix(closed.x, closed.y, 0.5 + 0.5 * vAt.x / vSize.x);
    light = max(light, beside * beside);
    tint = mix(vec3(1.25, 0.95, 0.68), vec3(1.0), light);
    light = 0.12 + 0.88 * light;
    // Above the goods light comes in again, and the light of the room knows already how dark a shelf is inside. On the
    // highest board nothing may be seen of the edge of this.
    float above = max(height - vGap.z, 0.0);
    light = vSize.z > 2.5
      ? mix(light, 1.0, smoothstep(0.0, 1.0, above / clamp(vGap.y - vGap.z, 0.001, 0.09)))
      : mix(light, 0.68 + 0.32 * light, smoothstep(0.0, 0.07, above));
    tint = mix(tint, vec3(1.0), light);
  } else {
    vec2 beside = abs(vAt) - vSize.xy;
    float away = vSize.z > 0.5 ? length(vAt) - vSize.x : length(max(beside, 0.0)) + min(max(beside.x, beside.y), 0.0);
    float near = clamp(1.0 - away / ${REACH.toFixed(3)}, 0.0, 1.0);
    light = 1.0 - vSize.w * near * near;
  }
  oLight = vec4(tint * light, 1.0);
#ifdef SHAPES
  oShape = vec4(1.0);
#endif
}
`;

export interface Shades {
  /** Those of all bunches one sees. */
  write(bunches: readonly Bunch[]): void;
  show(isShown: boolean): void;
  /** Whether the look asks for silhouettes: then every shader writes two colours. */
  setShapes(hasShapes: boolean): void;
  dispose(): void;
}

export function createShades(world: Scene): Shades {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  geometry.boundingSphere = new Sphere();
  const names = ['iAt', 'iSize', 'iGap'] as const;
  let room = 0;
  let rows: InstancedBufferAttribute[] = [];
  let count = 0;
  let shapes = false;

  const material = new RawShaderMaterial({
    name: 'shades of goods', glslVersion: GLSL3, vertexShader, fragmentShader, side: DoubleSide,
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'shades of goods';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.visible = false;
  // Right after everything solid, before glass.
  mesh.renderOrder = 51;
  world.add(mesh);

  function makeRoom(wanted: number): void {
    room = Math.max(64, Math.ceil(wanted * 1.5));
    geometry.dispose();
    rows = names.map((name) => {
      const row = new InstancedBufferAttribute(new Float32Array(room * 4), 4);
      row.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, row);
      return row;
    });
  }

  return {
    write(bunches) {
      count = 0;
      for (const { state, shades } of bunches) if (state > 0) count += shades.length / SHADE;
      if (count > room) makeRoom(count);
      let at = 0;
      for (const { state, shades } of bunches) {
        if (state === 0) continue;
        for (let i = 0; i < shades.length; i += SHADE, at += 4) {
          for (let k = 0; k < 3; k++) {
            const { array } = rows[k] as InstancedBufferAttribute;
            for (let n = 0; n < 4; n++) array[at + n] = shades[i + k * 4 + n] as number;
          }
        }
      }
      for (const row of rows) {
        row.clearUpdateRanges();
        row.addUpdateRange(0, count * 4);
        row.needsUpdate = true;
      }
      geometry.instanceCount = count;
    },
    show(isShown) {
      mesh.visible = isShown && count > 0;
    },
    setShapes(hasShapes) {
      if (hasShapes === shapes) return;
      shapes = hasShapes;
      material.dispose();
      material.defines = hasShapes ? { SHAPES: 1 } : {};
      material.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
