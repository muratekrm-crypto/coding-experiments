/** Makes the volume of light visible: white balls in the air of the rooms, and slices that show its cells. */
import { InstancedBufferAttribute, InstancedBufferGeometry, GLSL3, Mesh, PlaneGeometry, RawShaderMaterial, Sphere, SphereGeometry, Vector3 } from 'three';
import { CEILING } from '../../data/index';
import { LIGHT_DEFINES } from '../material/materials';
import { lightShader } from '../material/shaders/light';
import type { Exhibit } from '../review/exhibit';
import type { View } from '../view';
import { CELL } from './scene';

const RADIUS = 0.055;
/** Metres between two balls: to the side, up and into the room. */
const STEPS = [0.5, 0.45, 0.5] as const;

const defines = () => ({ ...LIGHT_DEFINES, SUN_TAPS: 1 });
const head = /* glsl */ `
precision highp float;
${lightShader}
layout(location = 0) out vec4 oLight;
#ifdef SHAPES
layout(location = 1) out vec4 oShape;
#endif
`;
const tail = /* glsl */ `
#ifdef SHAPES
  oShape = vec4(0.0);
#endif
`;

const ballVertex = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
in vec3 position;
in vec3 normal;
in vec3 iAt;
out vec3 vNormal;
flat out vec3 vAt;
void main() {
  vNormal = normal;
  vAt = iAt;
  gl_Position = projectionMatrix * (viewMatrix * vec4(iAt + position, 1.0));
}
`;

/** A ball is lit with what is in its middle, from all sides. */
const ballFragment = /* glsl */ `${head}
in vec3 vNormal;
flat in vec3 vAt;
void main() {
  oLight = vec4(0.8 * lightFrom(volumeAt(vAt, vec3(0.0)), normalize(vNormal)), 1.0);
  ${tail}
}
`;

const sliceVertex = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform vec3 uFrom;
uniform vec3 uTo;
in vec2 uv;
out vec3 vAt;
void main() {
  vAt = vec3(mix(uFrom.x, uTo.x, uv.x), mix(uFrom.y, uTo.y, uv.y), mix(uFrom.z, uTo.z, uFrom.y == uTo.y ? uv.y : uv.x));
  gl_Position = projectionMatrix * (viewMatrix * vec4(vAt, 1.0));
}
`;

/** The mean of all directions, cell by cell. */
const sliceFragment = /* glsl */ `${head}
in vec3 vAt;
void main() {
  ivec3 cell = ivec3(((vAt - uVolumeMin) * uVolumeScale).xzy * vec3(textureSize(uVolumeRed, 0)));
  oLight = vec4(0.8 * vec3(texelFetch(uVolumeRed, cell, 0).w, texelFetch(uVolumeGreen, cell, 0).w, texelFetch(uVolumeBlue, cell, 0).w), 1.0);
  ${tail}
}
`;

function put({ world, materials, look }: View, name: string, geometry: InstancedBufferGeometry | PlaneGeometry, material: RawShaderMaterial): () => void {
  if (look.silhouettes) material.defines.SHAPES = 1;
  Object.assign(material.uniforms, materials.uniforms);
  geometry.boundingSphere = new Sphere();
  const mesh = new Mesh(geometry, material);
  Object.assign(mesh, { name, matrixAutoUpdate: false, frustumCulled: false, renderOrder: 1000 });
  world.add(mesh);
  return () => {
    mesh.removeFromParent();
    geometry.dispose();
    material.dispose();
  };
}

/** Balls in all rooms, in the middle of cells. */
export function createBalls(view: View): Exhibit {
  const places: number[] = [];
  for (const { spec } of view.house.rooms) {
    for (let x = spec.x[0] + 1.5 * CELL; x < spec.x[1]; x += STEPS[0]) {
      for (let z = spec.z[0] + 1.5 * CELL; z < spec.z[1]; z += STEPS[2]) for (let y = 0.2; y < CEILING; y += STEPS[1]) places.push(x, y, z);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.copy(new SphereGeometry(RADIUS, 16, 10) as unknown as InstancedBufferGeometry);
  geometry.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(places), 3));
  geometry.instanceCount = places.length / 3;
  const material = new RawShaderMaterial({ name: 'light_balls', glslVersion: GLSL3, defines: defines(), vertexShader: ballVertex, fragmentShader: ballFragment });
  return { camera: { pos: [7.4, 1.62, -0.7], look: [2.4, 1.2, -4.4] }, dispose: put(view, 'light_balls', geometry, material) };
}

/** Seen from above at this height, or from the street at this depth. Nothing hides it. */
export function createSlice(view: View, way: 'lying' | 'standing', at: number): Exhibit {
  const specs = view.house.rooms.map(({ spec }) => spec);
  const [x0, x1] = [Math.min(...specs.map((room) => room.x[0])) - 0.5, Math.max(...specs.map((room) => room.x[1])) + 0.5];
  const [z0, z1] = [Math.min(...specs.map((room) => room.z[0])) - 0.5, Math.max(...specs.map((room) => room.z[1])) + 2.5];
  const [from, to] = way === 'lying' ? [new Vector3(x0, at, z1), new Vector3(x1, at, z0)] : [new Vector3(x0, 0, at), new Vector3(x1, CEILING, at)];
  const material = new RawShaderMaterial({
    name: 'light_slice', glslVersion: GLSL3, defines: defines(), vertexShader: sliceVertex, fragmentShader: sliceFragment, depthTest: false, depthWrite: false,
    uniforms: { uFrom: { value: from }, uTo: { value: to } },
  });
  const middle = from.clone().add(to).multiplyScalar(0.5);
  const far = Math.max((x1 - x0) / 1.7, way === 'lying' ? z1 - z0 : CEILING) * 1.05;
  const pos: [number, number, number] = way === 'lying' ? [middle.x, at + far, middle.z + 0.01] : [middle.x, middle.y, at + far];
  return { camera: { pos, look: [middle.x, middle.y, middle.z], fov: 52 }, dispose: put(view, 'light_slice', new PlaneGeometry(), material) };
}
