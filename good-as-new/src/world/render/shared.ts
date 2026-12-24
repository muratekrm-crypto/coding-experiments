/** The uniforms all materials of the scene hold together. Setting one here changes every material. */
import { Matrix4, Vector2, Vector3, Vector4 } from 'three';
import type { IUniform, Texture } from 'three';
import type { Book } from './book.ts';

const vectors = (n: number): Vector3[] => Array.from({ length: n }, () => new Vector3());

/** Most moving things that can darken what is around them, whatever the quality. */
export const MAX_SHADES = 8;

export function sharedUniforms(book: Book) {
  const texture = (): IUniform<Texture | null> => ({ value: null });
  return {
    uBook: { value: book.texture as Texture },
    uCraft: texture(),
    uGrimeLayer: { value: 0 },
    uDirt: { value: new Vector3(0.030, 0.023, 0.017) },
    uDust: { value: new Vector3(0.30, 0.245, 0.18) },
    uRain: { value: 0 },

    uRoomLow: { value: new Vector3() },
    uRoomHigh: { value: new Vector3() },
    uFade: { value: 0.5 },
    uOpening: { value: new Vector4(0, 0, 0, 0) },
    uOpeningAt: { value: 0 },
    uGlowIn: { value: vectors(4) },
    uGlowOut: { value: vectors(4) },
    uVolumeIn: texture(),
    uVolumeOut: texture(),
    uVolumeLowIn: { value: new Vector3() },
    uVolumeSizeIn: { value: new Vector3(1, 1, 1) },
    uVolumeReachIn: { value: new Vector4(0, 0, 0, 0) },
    uVolumeLowOut: { value: new Vector3() },
    uVolumeSizeOut: { value: new Vector3(1, 1, 1) },
    uVolumeReachOut: { value: new Vector4(0, 0, 0, 0) },

    uMirrorIn: texture(),
    uMirrorOut: texture(),
    uMirrorAtIn: { value: new Vector3() },
    uMirrorAtOut: { value: new Vector3() },
    uMirrorBoxIn: { value: vectors(2) },
    uMirrorBoxOut: { value: vectors(2) },
    uMirrorKnown: { value: new Vector4(0, 0, 0, 0) },

    uSunTo: { value: new Vector3(0, 1, 0) },
    uSunRight: { value: new Vector3(1, 0, 0) },
    uSunUp: { value: new Vector3(0, 0, 1) },
    uSunColour: { value: new Vector3() },
    uLeaves: { value: 0 },
    uSunMatrix: { value: new Matrix4() },
    uSunMap4: { value: new Vector4(0.01, 1, 1, 0) },
    uSunMap: texture(),
    uSunNear: texture(),
    uSunWide: texture(),

    uLampAt: { value: new Vector3() },
    uLampTo: { value: new Vector3(0, -1, 0) },
    uLampColour: { value: new Vector3() },
    uLampCone: { value: new Vector3(0.9, 0.8, 6) },
    uLampMatrix: { value: new Matrix4() },
    uLampMap2: { value: new Vector2(0.001, 0.001) },
    uLampMap: texture(),

    uShade: { value: new Float32Array(MAX_SHADES * 12) },
    uShadeCount: { value: 0 },

    uAirColour: { value: new Vector3() },
    uAirDensity: { value: 0 },
    uAirInside: { value: 0.07 },

    uSkyTop: { value: new Vector3() },
    uSkyRim: { value: new Vector3() },
    uSkyGround: { value: new Vector3() },
    uSkyHaze: { value: 0 },
    uClouds: { value: 0 },

    uExposure: { value: 1 },
    uSqueeze: { value: 1 },
    uClock: { value: 0 },
  };
}

export type SharedUniforms = ReturnType<typeof sharedUniforms>;
