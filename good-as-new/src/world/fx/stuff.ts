/**
 * What cotton, water and rain have in common: they are lit like everything else on the set and share
 * its numbers, but each lies on small cards that turn to the eye, by the hundred in one call. So light
 * is gathered at the corners of a card, shadows too, and a pixel has little left to work out.
 */
import { CustomBlending, DoubleSide, GLSL3, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { SHADE } from '../looks/shade.ts';
import { LIGHT } from '../render/glsl/light.ts';
import { SCENE, VOLUME_VERTEX } from '../render/glsl/scene.ts';
import { SURFACE, TINT } from '../render/glsl/surface.ts';
import type { Uniforms } from '../render/screen.ts';
import type { Stage } from '../render/stage.ts';

const PASSED = /* glsl */ `
varying vec3 vPos;
varying vec3 vLit;      // share of the sun and of the hand lamp that arrives, and how far inside the room
`;

const VERTEX = /* glsl */ `
${SCENE}
${TINT}
${VOLUME_VERTEX}
uniform vec3 uSunTo;
uniform vec3 uSunColour;
uniform mat4 uSunMatrix;
uniform vec4 uSunMap4;
uniform highp sampler2DShadow uSunMap;
uniform vec3 uLampAt;
uniform vec3 uLampColour;
uniform mat4 uLampMatrix;
uniform vec2 uLampMap2;
uniform highp sampler2DShadow uLampMap;
uniform float uClock;
uniform float uPixel;    // of the picture, as a share of the distance
varying vec4 vRed;
varying vec4 vGreen;
varying vec4 vBlue;
${PASSED}

/** Four looks through a soft pane, reach texels apart. */
float through(highp sampler2DShadow map, vec3 at, float reach) {
  if (any(lessThan(at, vec3(0.0))) || any(greaterThan(at, vec3(1.0)))) return 1.0;
  float lit = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0;
    lit += texture(map, vec3(at.xy + o * reach, at.z - 0.0008));
  }
  return lit * 0.25;
}

/** Gathers all light at p. A card is as wide as big; its shadows can't be sharper than that. */
void lightUp(vec3 p, float big) {
  float inside = insideRoom(p);
  gatherLight(p, inside, vRed, vGreen, vBlue);
  float sun = most(uSunColour) > 0.0 ? through(uSunMap, (uSunMatrix * vec4(p, 1.0)).xyz, max(1.0, big * 0.3 / uSunMap4.x) * uSunMap4.y) : 0.0;
  float lamp = 0.0;
  if (most(uLampColour) > 0.0) {
    vec4 q = uLampMatrix * vec4(p, 1.0);
    float texel = max(0.05, distance(p, uLampAt)) * uLampMap2.x;
    lamp = q.w > 0.0 ? through(uLampMap, q.xyz / q.w, max(1.0, big * 0.3 / texel) * uLampMap2.y) : 1.0;
  }
  vPos = p;
  vLit = vec3(sun, lamp, inside);
}

float luck(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }

/** Two directions across the way to the eye. They hang on the world and not on the head, so nothing rolls along with whoever looks around. */
void facing(vec3 toEye, out vec3 side, out vec3 up) {
  vec3 hold = vec3(0.0, 1.0, 0.0) + vec3(0.0, 0.0, -3.0) * smoothstep(0.7, 0.95, abs(toEye.y));
  side = normalize(cross(hold, toEye));
  up = cross(toEye, side);
}
`;

const FRAGMENT = /* glsl */ `
precision highp sampler2DArray;
${SCENE}
${TINT}
${SURFACE}
${LIGHT}
uniform float uExposure;
uniform float uSqueeze;
${PASSED}
layout(location = 0) out vec4 oColour;
${SHADE}

/** Light as the lens wants it, from a thing at vPos: with the air before it, and turned down in the street as everything is there. */
vec3 shown(vec3 light) {
  light *= mix(pow(min(0.8 / uExposure, 1.0), 0.8), 1.0, vLit.z);
  light += hangingLight(vPos) * mix(0.2, 1.0, vLit.z);
  vec3 c = min(max(vec3(0.0), throughAir(light, vPos, vLit.z) * uExposure), vec3(3e4));
  return c / (1.0 + most(c) * uSqueeze);
}
`;

/** A material of its own that shares all numbers of the scene. It covers what is behind it as far as its alpha says. */
export function stuff(stage: Stage, vertex: string, fragment: string, own: Uniforms = {}): ShaderMaterial {
  const one = stage.materials.set();
  const uniforms = { ...one.uniforms, uPixel: { value: 0.001 }, ...own };
  one.dispose();
  return new ShaderMaterial({
    glslVersion: GLSL3, uniforms, vertexShader: VERTEX + vertex, fragmentShader: FRAGMENT + fragment,
    // The same on every quality, or a change of it would have these translated again for nothing.
    defines: { SHADOW_TAPS: 3, SHADES: 0 },
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
}
