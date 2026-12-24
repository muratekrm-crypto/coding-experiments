/** The sky behind everything, and the sea under it. They are drawn where nothing else was, so they cost only the pixels one sees of them. */
import type { BufferGeometry, IUniform, Mesh, RawShaderMaterial } from 'three';
import { uniforms as look } from '../look/look';
import { sky } from '../look/sky';
import { squeezeShader } from '../look/squeeze';
import type { WorldUniforms } from '../material/materials';
import { createScreen } from '../screen';
import { SEA, sea } from './sea';

/**
 * What `vec3 sky(vec3 direction)` in look/sky.ts can use: uSun (direction towards the sun), uSunColour, uZenith, uHorizon,
 * uStars (0 to 1), uEye, and uTime in seconds. It is also asked for what the water mirrors.
 */
const fragmentShader = /* glsl */ `
precision highp float;
precision highp int;
in vec3 vDirection;
layout(location = 0) out vec4 oLight;
uniform vec3 uSun;
uniform vec3 uSunColour;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform float uStars;
uniform float uTime;
uniform vec3 uEye;
uniform float uAir;
uniform float uWind;
uniform float uSea;

${sky}

${sea}

${squeezeShader}
void main() {
  vec3 direction = normalize(vDirection);
  float down = uEye.y > uSea ? -direction.y : 0.0;
  oLight = vec4(squeezed(min(down > 0.0 ? sea(direction) : sky(direction), vec3(12.0))), 0.0);
}
`;

const vertexShader = /* glsl */ `
precision highp float;
in vec2 position;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
out vec3 vDirection;
void main() {
  // At the very back of the picture.
  gl_Position = vec4(position, 1.0, 1.0);
  vec4 far = inverse(projectionMatrix * mat4(mat3(viewMatrix))) * gl_Position;
  vDirection = far.xyz / far.w;
}
`;

export interface Sky {
  readonly mesh: Mesh<BufferGeometry, RawShaderMaterial>;
  readonly stars: IUniform<number>;
  dispose(): void;
}

export function createSky(world: WorldUniforms): Sky {
  const stars: IUniform<number> = { value: 0 };
  const { uSun, uSunColour, uZenith, uHorizon, uTime, uEye, uAir, uWind } = world;
  const mesh = createScreen('sky', { uSun, uSunColour, uZenith, uHorizon, uTime, uEye, uAir, uWind, uStars: stars, uIsMirror: look.uIsMirror, uSea: { value: SEA } });
  const { material, geometry } = mesh;
  Object.assign(material, { vertexShader, fragmentShader });
  material.depthTest = true;
  // After everything that hides it, before glass.
  mesh.renderOrder = 100;

  return {
    mesh,
    stars,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
