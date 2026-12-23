/**
 * The soft dark foot of things that stand on the floor. One flat piece per thing, just above the floor, takes light away:
 * most under the thing and right at its edge, less and less beside it. All of them are one draw call. The volume of light
 * knows nothing smaller than a quarter of a metre; this is what is missing.
 */
import {
  BufferAttribute, CustomBlending, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, RawShaderMaterial,
  Sphere, SrcColorFactor, ZeroFactor, type Scene,
} from 'three';

export interface Foot {
  /**
   * Middle, size and heading of what stands there; `strength` is 1 for something whose lower edge touches the floor, less
   * for legs and shoes. `y` is the height of what it stands on, and `round` goes from 0 for corners to 1 for none at all.
   */
  set(x: number, z: number, width: number, depth: number, heading: number, strength: number, y?: number, round?: number): void;
  remove(): void;
}

export interface Feet {
  /** One per thing that stands somewhere. Nothing is drawn before its first set(). */
  add(): Foot;
  dispose(): void;
}

/** Metres beside a thing after which nothing is seen of it. */
const REACH = 0.36;
/** Metres under a thing after which it does not get darker. */
const UNDER = 0.12;
/** Above the floor, or the two would fight for the pixels. */
const LIFT = 0.004;

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
in vec2 position;
in vec4 iAt;       // x, y, z, heading
in vec4 iSize;     // half width, half depth, strength, radius of the corners
out vec2 vAt;
flat out vec4 vSize;
void main() {
  vSize = iSize;
  vAt = position * (iSize.xy + ${REACH.toFixed(3)});
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec3 world = iAt.xyz + vec3(c * vAt.x + s * vAt.y, ${LIFT.toFixed(4)}, c * vAt.y - s * vAt.x);
  gl_Position = projectionMatrix * (viewMatrix * vec4(world, 1.0));
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec2 vAt;
flat in vec4 vSize;
layout(location = 0) out vec4 oLight;
#ifdef SHAPES
layout(location = 1) out vec4 oShape;
#endif
void main() {
  vec2 beside = abs(vAt) - vSize.xy + vSize.w;
  float away = length(max(beside, 0.0)) + min(max(beside.x, beside.y), 0.0) - vSize.w;
  float near = clamp(1.0 - away / ${REACH.toFixed(3)}, 0.0, 1.0);
  float under = smoothstep(0.0, 1.0, -away / ${UNDER.toFixed(3)});
  float near3 = near * near * near;
  float dark = vSize.z * (0.36 * near3 + 0.28 * near3 * near3 * near3 * near3 + 0.2 * under);
  oLight = vec4(1.0 - dark * vec3(0.94, 1.0, 1.0), 1.0);
#ifdef SHAPES
  oShape = vec4(1.0);
#endif
}
`;

/** `hasShapes` says whether the look asks for silhouettes: then every shader writes two colours. */
export function createFeet(world: Scene): Feet & { setShapes(hasShapes: boolean): void } {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = 0;
  // Corners in two dimensions tell three.js nothing about their size.
  geometry.boundingSphere = new Sphere();
  let at = attribute(0);
  let size = attribute(0);

  function attribute(room: number): InstancedBufferAttribute {
    const made = new InstancedBufferAttribute(new Float32Array(room * 4), 4);
    made.setUsage(DynamicDrawUsage);
    return made;
  }

  const material = new RawShaderMaterial({
    name: 'feet', glslVersion: GLSL3, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'feet';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.visible = false;
  // Right after everything solid, before glass.
  mesh.renderOrder = 50;
  world.add(mesh);

  /** Their numbers lie side by side: the last one takes the place of one that goes. */
  const all: { at: number }[] = [];

  function grow(): void {
    const room = Math.max(32, at.count * 2);
    const [oldAt, oldSize] = [at, size];
    at = attribute(room);
    size = attribute(room);
    at.array.set(oldAt.array);
    size.array.set(oldSize.array);
    geometry.setAttribute('iAt', at);
    geometry.setAttribute('iSize', size);
    geometry.dispose();
  }

  function touch(): void {
    at.needsUpdate = true;
    size.needsUpdate = true;
    geometry.instanceCount = all.length;
    mesh.visible = all.length > 0;
  }

  return {
    add() {
      const foot = { at: all.length };
      all.push(foot);
      if (all.length > at.count) grow();
      size.setXYZW(foot.at, 0, 0, 0, 0);
      touch();
      let isGone = false;
      return {
        set(x, z, width, depth, heading, strength, y = 0, round = 0) {
          at.setXYZW(foot.at, x, y, z, heading);
          size.setXYZW(foot.at, width / 2, depth / 2, strength, (round * Math.min(width, depth)) / 2);
          touch();
        },
        remove() {
          if (isGone) return;
          isGone = true;
          const last = all.pop() as { at: number };
          if (last !== foot) {
            at.copyAt(foot.at, at, last.at);
            size.copyAt(foot.at, size, last.at);
            last.at = foot.at;
            all[foot.at] = last;
          }
          touch();
        },
      };
    },
    setShapes(hasShapes) {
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
