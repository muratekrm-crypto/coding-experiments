/**
 * Mixes on the graphics card what the world is lit with: daylight between two hours, lamps, and for a moment what was
 * there before. Every layer of cells is one small picture, and three targets take all colours at once.
 */
import {
  BufferAttribute, BufferGeometry, Camera, Data3DTexture, GLSL3, HalfFloatType, LinearFilter, Mesh, NoBlending, RawShaderMaterial, RGBAFormat, Scene,
  Sphere, Vector4, WebGL3DRenderTarget, type WebGLRenderer,
} from 'three';
import type { WorldUniforms } from '../material/materials';
import type { Colours } from './harmonics';

/** Cells along x, z and y, in the order of the lists. */
export type Cells = readonly [x: number, z: number, y: number];

/** One solution on the graphics card. */
export type Textures = readonly [red: Data3DTexture, green: Data3DTexture, blue: Data3DTexture];

export interface Mixture {
  /** Daylight of two hours, and of the lamps, with the share of each. That of the lamps is the least they have: see GLOOM. */
  parts: readonly [Textures, Textures, Textures];
  shares: readonly [number, number, number];
}

export interface Mixer {
  /** Another house: what was mixed before does not fit any more. */
  setCells(cells: Cells): void;
  /** What is shown now becomes what the next mixtures come out of. */
  turn(): void;
  /** Mixes so many layers, those first that have waited longest. `before` is the share of what was shown at the last turn(). */
  mix(mixture: Mixture, before: number, layers: number): void;
  /** Cells along y. */
  readonly layers: number;
  dispose(): void;
}

/** Daylight, as the luminance of all directions together, below which a lamp counts in full by day too, and above which only by its share. */
export const GLOOM = [0.05, 0.2] as const;

const fragmentShader = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D uBefore[3];
uniform sampler3D uFrom[3];
uniform sampler3D uTo[3];
uniform sampler3D uLamps[3];
uniform vec4 uShares;
uniform int uLayer;
layout(location = 0) out vec4 oRed;
layout(location = 1) out vec4 oGreen;
layout(location = 2) out vec4 oBlue;

#define DAY(i) (uShares.y * texelFetch(uFrom[i], at, 0) + uShares.z * texelFetch(uTo[i], at, 0))
#define MIX(i, day) (uShares.x * texelFetch(uBefore[i], at, 0) + day + lamps * texelFetch(uLamps[i], at, 0))

void main() {
  ivec3 at = ivec3(gl_FragCoord.xy, uLayer);
  vec4 red = DAY(0), green = DAY(1), blue = DAY(2);
  // The share of all this in what is shown: less than 1 while it comes out of what was there before.
  float now = max(uShares.y + uShares.z, 1e-4);
  float light = dot(vec3(red.a, green.a, blue.a), vec3(0.2126, 0.7152, 0.0722)) / now;
  // By day nobody notices a lamp, except where the day does not get to.
  float lamps = max(uShares.w, now * (1.0 - smoothstep(${GLOOM[0]}, ${GLOOM[1]}, light)));
  oRed = MIX(0, red);
  oGreen = MIX(1, green);
  oBlue = MIX(2, blue);
}
`;

const vertexShader = /* glsl */ `
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const NAMES = ['red', 'green', 'blue'] as const;

function createTexture(list: Uint16Array<ArrayBuffer> | null, cells: Cells, name: string): Data3DTexture {
  const texture = new Data3DTexture(list, ...cells);
  texture.name = name;
  texture.format = RGBAFormat;
  texture.type = HalfFloatType;
  return texture;
}

export function createTextures(colours: Colours, cells: Cells): Textures {
  return colours.map((list, i) => {
    const texture = createTexture(list, cells, `light ${NAMES[i]}`);
    texture.needsUpdate = true;
    return texture;
  }) as unknown as Textures;
}

export function createMixer(renderer: WebGLRenderer, uniforms: WorldUniforms): Mixer {
  const own = {
    uBefore: { value: [] as readonly Data3DTexture[] }, uFrom: { value: [] as readonly Data3DTexture[] }, uTo: { value: [] as readonly Data3DTexture[] },
    uLamps: { value: [] as readonly Data3DTexture[] }, uShares: { value: new Vector4() }, uLayer: { value: 0 },
  };
  const material = new RawShaderMaterial({ name: 'light mixer', glslVersion: GLSL3, vertexShader, fragmentShader, uniforms: own, depthTest: false, depthWrite: false, blending: NoBlending });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
  // Corners in two dimensions tell three.js nothing about their size.
  geometry.boundingSphere = new Sphere();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const [scene, camera] = [new Scene(), new Camera()];
  scene.add(mesh);

  let cells: Cells = [1, 1, 1];
  let shown: WebGL3DRenderTarget | null = null;
  let other: WebGL3DRenderTarget | null = null;
  let next = 0;

  function createTarget(): WebGL3DRenderTarget {
    const target = new WebGL3DRenderTarget(...cells, { count: 3, type: HalfFloatType, format: RGBAFormat, depthBuffer: false });
    // Three.js makes only the first of several a texture in three dimensions.
    target.textures = NAMES.map((name) => {
      const texture = createTexture(null, cells, `mixed light ${name}`);
      return Object.assign(texture, { minFilter: LinearFilter, magFilter: LinearFilter, isRenderTargetTexture: true, renderTarget: target });
    });
    return target;
  }

  function show(): void {
    const [red, green, blue] = (shown?.textures ?? []) as unknown as Partial<Textures>;
    uniforms.uVolumeRed.value = red ?? null;
    uniforms.uVolumeGreen.value = green ?? null;
    uniforms.uVolumeBlue.value = blue ?? null;
  }

  return {
    setCells(size) {
      if (shown && size.every((count, i) => count === cells[i])) return;
      cells = size;
      shown?.dispose();
      other?.dispose();
      [shown, other] = [createTarget(), createTarget()];
      show();
    },
    turn() {
      [shown, other] = [other, shown];
      show();
    },
    mix({ parts: [from, to, lamps], shares: [a, b, c] }, before, layers) {
      if (!shown || !other) return;
      own.uBefore.value = before > 0 ? (other.textures as unknown as Textures) : from;
      own.uFrom.value = from;
      own.uTo.value = to;
      own.uLamps.value = lamps;
      const after = 1 - before;
      own.uShares.value.set(before, after * a, after * b, after * c);
      const target = renderer.getRenderTarget();
      for (let i = 0; i < layers; i++) {
        own.uLayer.value = next;
        // Several pictures with one material: three.js has to be told that its numbers are others.
        material.uniformsNeedUpdate = true;
        renderer.setRenderTarget(shown, next);
        renderer.render(scene, camera);
        next = (next + 1) % cells[2];
      }
      renderer.setRenderTarget(target);
    },
    get layers() {
      return cells[2];
    },
    dispose() {
      shown?.dispose();
      other?.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
