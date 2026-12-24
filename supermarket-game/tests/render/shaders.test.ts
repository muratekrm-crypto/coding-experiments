/** Shaders borrow functions from each other by their text, and no compiler looks at that before a page draws them. */
import { describe, expect, it } from 'vitest';
import * as dust from '../../src/render/fx/shader';
import { finish } from '../../src/render/look/finish';
import * as solid from '../../src/render/material/shaders/fragment';
import { vertexShader } from '../../src/render/material/shaders/vertex';

const OWN = new Set(`if for while return layout defined float int uint bool vec2 vec3 vec4 ivec2 ivec3 ivec4 mat2 mat3 mat4 mat3x4 mat4x3
  abs all any asin acos atan ceil clamp cos cross dFdx dFdy degrees distance dot equal exp exp2 floor fract fwidth greaterThan inverse inversesqrt
  length lessThan log log2 max min mix mod normalize notEqual pow radians reflect refract round sign sin smoothstep sqrt step tan texelFetch texture
  textureGrad textureLod textureSize transpose trunc not`.split(/\s+/));

/** Functions that are called in this text and that nobody has written down before. */
function missing(shader: string): string[] {
  const code = shader.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  const known = new Set([...code.matchAll(/(?:#define|struct)\s+(\w+)/g), ...code.matchAll(/^\s*(?:\w+\s+)?\w+\s+(\w+)\s*\([^()]*\)\s*\{/gm)].map((found) => found[1]));
  const called = [...code.matchAll(/\b([a-zA-Z_]\w*)\s*\(/g)].map((found) => found[1] as string);
  return [...new Set(called)].filter((name) => !OWN.has(name) && !known.has(name));
}

describe('every function a shader calls is written in it', () => {
  it.each([
    ['everything solid', solid.fragmentShader], ['its points', vertexShader], ['dust and scraps', dust.vertexShader], ['their fragments', dust.fragmentShader],
    ['the film', finish],
  ])('%s', (name, shader) => {
    // The film is given the picture by render/finish.ts.
    expect(missing(shader).filter((one) => name !== 'the film' || one !== 'sceneAt')).toEqual([]);
  });

  it('and one that is not is found', () => {
    expect(missing('float a(float x) { return b(x); }')).toEqual(['b']);
  });
});
