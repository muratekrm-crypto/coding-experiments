/** Shaders borrow functions from each other by their text, and no compiler looks at that before a page draws them. */
import { describe, expect, it } from 'vitest';
import * as dust from '../../src/render/fx/shader';
import { finish } from '../../src/render/look/finish';
import { squeezeShader, stretchShader } from '../../src/render/look/squeeze';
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

/** The last line of such a function, `return is ? light * factor : light;`, worked out for grey light. */
function inNumbers(shader: string): (light: number) => number {
  const [, is, factor] = /return (.+) \? light \* (.+) : light;/.exec(shader) as unknown as [string, string, string];
  const run = new Function('peak', 'min', 'uIsMirror', `return ${is} ? peak * ${factor} : peak;`) as (...values: unknown[]) => number;
  return (light) => run(light, Math.min, 0);
}

describe('light is squeezed for the averaging of samples and stretched again for the film', () => {
  const squeezed = inNumbers(squeezeShader);
  const stretched = inNumbers(stretchShader);

  it('one undoes the other, from the dark to the brightest there is', () => {
    for (const light of [0, 0.05, 0.5, 1, 1.001, 1.5, 2, 3.6, 7, 12]) expect(stretched(squeezed(light))).toBeCloseTo(light, 9);
  });

  it('nothing up to 1 is touched, and everything else stays between 1 and 2, in its order', () => {
    expect([0, 0.3, 1].map(squeezed)).toEqual([0, 0.3, 1]);
    const bright = [1, 1.2, 2, 3.6, 12].map(squeezed);
    expect(bright).toEqual(bright.toSorted((a, b) => a - b));
    expect(bright.at(-1)).toBeLessThan(2);
  });

  it('the core of a lamp, written as it is, is read as it is', () => {
    for (const light of [2.01, 3, 5.9]) expect(stretched(light)).toBe(light);
  });

  it('what shines on glass and the brightest behind it are together no core of a lamp', () => {
    const [, less, most] = /max\(oLight\.g, oLight\.b\)\) - (\S+)\) \/ (\S+), 1\.0\)/.exec(solid.fragmentShader) as unknown as [string, string, string];
    for (const shine of [0, 0.3, 0.9, 1, 1.5, 4, 12]) {
      const own = squeezed(shine);
      expect(own + (1 - Math.min(Math.max((own - Number(less)) / Number(most), 0), 1)) * squeezed(12)).toBeLessThan(2);
    }
  });

  it('an edge in the sun has steps: a quarter of a bright frame before the shade is not white yet', () => {
    const quarter = stretched((squeezed(3.6) + 3 * squeezed(0.05)) / 4);
    expect(quarter).toBeLessThan(0.5);
    expect((3.6 + 3 * 0.05) / 4).toBeGreaterThan(0.9);
  });
});
