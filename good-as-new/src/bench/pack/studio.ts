/**
 * The neutral light and the stand-in materials of `assets-src/preview.py` once more, for the browser.
 * Both read their numbers from `assets-src/lib/studio.json`, and `LOOK` below does the same sums as
 * `_look_material` in `assets-src/lib/studio.py`. Change both together.
 */
import {
  BackSide, DataTexture, DataUtils, DirectionalLight, EquirectangularReflectionMapping, FloatType, Group,
  HalfFloatType, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NearestFilter, NeutralToneMapping, PCFShadowMap, PMREMGenerator, RGBAFormat, RedFormat, RepeatWrapping, ShaderChunk,
  Vector2, Vector3,
} from 'three';
import type { IUniform, Scene, Texture, WebGLRenderer } from 'three';
import numbers from '../../../assets-src/lib/studio.json?raw';
import type { Pack, Triple } from '../../world/render/pack.ts';
import {
  CRAFT_NAMES, FIRST_SLOT, PALETTE, SLOTS, SLOT_DEFAULTS,
} from '../../world/render/vertex.ts';
import type { ColourName, CraftName } from '../../world/render/vertex.ts';

interface SoftBox {
  name: string;
  towards: Triple;
  /** Half its width and height, in degrees as seen from the middle. */
  size: readonly [number, number];
  colour: Triple;
  strength: number;
}

interface StandIn {
  rough: number;
  metal: number;
  coat: number;
  sheen: number;
  grain: number;
  bump: number;
  stretch: number;
  pattern: 'noise' | 'weave';
  under: 'self' | readonly [CraftName, ColourName];
}

const STUDIO = JSON.parse(numbers) as {
  exposure: number;
  ground: Triple;
  sky: Record<'top' | 'side' | 'bottom', Triple>;
  lights: readonly SoftBox[];
  dirt: Triple;
  materials: Record<CraftName, StandIn>;
};

/** What the pictures can show. `look` is everything together, the others are one thing alone. */
export const SHOWS = ['look', 'clay', 'open', 'bare', 'dirt', 'wet', 'normal', 'grain'] as const;
export type Show = (typeof SHOWS)[number];

const vector = (v: Triple) => new Vector3(...v);

/** How brightly a soft box shines in a direction, 0..1. Its edge fades over four degrees. */
function shining(box: SoftBox): (d: Vector3) => number {
  const z = vector(box.towards).normalize();
  const x = new Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  const inside = (degrees: number, half: number) => Math.min(1, Math.max(0, 1 - (Math.abs(degrees) - half) / 4));
  return (d) => {
    const ahead = d.dot(z);
    if (ahead <= 0) return 0;
    const across = Math.atan2(d.dot(x), ahead) * 180 / Math.PI;
    const above = Math.atan2(d.dot(y), ahead) * 180 / Math.PI;
    return inside(across, box.size[0]) * inside(above, box.size[1]);
  };
}

/** The studio as a picture all round. */
function surroundings(boxes: readonly SoftBox[]): DataTexture {
  const width = 512;
  const height = 256;
  const data = new Uint16Array(width * height * 4);
  const lights = boxes.map((box) => ({ box, at: shining(box) }));
  const [top, side, bottom] = [STUDIO.sky.top, STUDIO.sky.side, STUDIO.sky.bottom];
  const d = new Vector3();
  for (let row = 0; row < height; row++) {
    const tilt = ((row + 0.5) / height - 0.5) * Math.PI;
    const up = Math.max(0, Math.sin(tilt)) ** 0.6;
    const down = Math.max(0, -Math.sin(tilt)) ** 0.6;
    for (let column = 0; column < width; column++) {
      const turn = ((column + 0.5) / width - 0.5) * 2 * Math.PI;
      d.set(Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), Math.sin(turn) * Math.cos(tilt));
      const at = (row * width + column) * 4;
      const shares = lights.map((light) => light.at(d) * light.box.strength);
      for (const c of [0, 1, 2] as const) {
        const light = lights.reduce((sum, { box }, i) => sum + shares[i]! * box.colour[c], 0);
        data[at + c] = DataUtils.toHalfFloat(side[c] * (1 - up - down) + top[c] * up + bottom[c] * down + light);
      }
      data[at + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const picture = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  picture.mapping = EquirectangularReflectionMapping;
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

/** The big light as six small ones, which together throw a shadow with soft edges. */
function keyLight(box: SoftBox): DirectionalLight[] {
  const z = vector(box.towards).normalize();
  const x = new Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  const at = shining(box);
  // What a surface facing the light receives from it, added up over directions.
  let received = 0;
  const step = Math.PI / 180;
  for (let a = -45; a <= 45; a++) {
    for (let b = -45; b <= 45; b++) {
      const d = z.clone().addScaledVector(x, Math.tan(a * step)).addScaledVector(y, Math.tan(b * step));
      const away = d.length();
      received += at(d.normalize()) * d.dot(z) * step ** 2 / (Math.cos(a * step) * Math.cos(b * step)) ** 2 / away ** 3;
    }
  }
  const [half, tall] = box.size;
  return [-0.66, 0, 0.66].flatMap((across) => [-0.5, 0.5].map((above) => {
    const light = new DirectionalLight(0xffffff, received * box.strength / 6);
    light.color.setRGB(...box.colour);
    light.position.copy(z).addScaledVector(x, Math.tan(across * half * step)).addScaledVector(y, Math.tan(above * tall * step));
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.radius = 4;
    return light;
  }));
}

/** Soft noise that repeats, the same picture as `noise_tile` in studio.py makes. */
function noiseTile(): DataTexture {
  const size = 512;
  const octave = (count: number, fine: number): Float64Array => {
    const angle = (x: number, y: number) => {
      let h = (Math.imul(x % count, 374761393) + Math.imul(y % count, 668265263)) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32 * 2 * Math.PI;
    };
    const fade = (f: number) => f * f * f * (f * (f * 6 - 15) + 10);
    const out = new Float64Array(size * size);
    for (let row = 0; row < size; row++) {
      const cy = Math.floor(row / fine);
      const fy = row / fine - cy;
      for (let column = 0; column < size; column++) {
        const cx = Math.floor(column / fine);
        const fx = column / fine - cx;
        const corner = (dy: number, dx: number) => {
          const a = angle(cx + dx, cy + dy);
          return Math.cos(a) * (fx - dx) + Math.sin(a) * (fy - dy);
        };
        const u = fade(fx);
        const low = corner(0, 0) * (1 - u) + corner(0, 1) * u;
        const high = corner(1, 0) * (1 - u) + corner(1, 1) * u;
        out[row * size + column] = low + (high - low) * fade(fy);
      }
    }
    return out;
  };
  const [big, small] = [octave(64, 8), octave(128, 4)];
  const data = Uint8Array.from(big, (value, i) => Math.min(1, Math.max(0, 0.5 + (value + 0.5 * small[i]!) * 0.4)) * 255);
  const picture = new DataTexture(data, size, size, RedFormat);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

/** `RRGGBB` in linear light. */
function linear(colour: ColourName): Triple {
  const channel = (at: number) => {
    const c = Number.parseInt(PALETTE[colour].slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [channel(0), channel(2), channel(4)];
}

/** Everything a vertex looks up: colours in the first row, materials in the four below. */
function book(slots: Pack['slots']): DataTexture {
  const data = new Float32Array(256 * 5 * 4);
  const put = (row: number, column: number, ...values: number[]) => data.set(values, (row * 256 + column) * 4);
  Object.keys(PALETTE).forEach((name, i) => put(0, i, ...linear(name as ColourName)));
  SLOTS.forEach((slot, i) => put(0, FIRST_SLOT + i, ...linear(slots[slot] ?? SLOT_DEFAULTS[slot])));
  CRAFT_NAMES.forEach((name, i) => {
    const { metal, rough, coat, sheen, grain, bump, stretch, pattern, under } = STUDIO.materials[name];
    put(1, i, metal, rough, coat, sheen);
    put(2, i, grain, bump, stretch, pattern === 'weave' ? 1 : 0);
    if (under === 'self') return put(3, i, 0, 0, 0, 0);
    const [stuff, colour] = under;
    put(3, i, ...linear(colour), 1);
    put(4, i, STUDIO.materials[stuff].metal, STUDIO.materials[stuff].rough);
  });
  const texture = new DataTexture(data, 256, 5, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX_VALUES = /* glsl */ `
varying vec3 vBase, vUnder;
varying vec4 vStuff, vGrain, vMask;   // metal, rough, coat, sheen; grain, bump, stretch, weave
varying vec3 vBareStuff;              // metal, rough, glow
varying vec2 vDetail;
`;

const LOOK_UP = /* glsl */ `
  vBase = texelFetch(uBook, ivec2(int(mat.y + 0.5), 0), 0).rgb;
  ivec2 craft = ivec2(int(mat.x + 0.5), 1);
  vStuff = texelFetch(uBook, craft, 0);
  vStuff.y = clamp(vStuff.y - (mat.z - 128.0) / 127.0 * 0.3, 0.03, 1.0);
  vGrain = texelFetch(uBook, craft + ivec2(0, 1), 0);
  vec4 under = texelFetch(uBook, craft + ivec2(0, 2), 0);
  vec4 bareStuff = texelFetch(uBook, craft + ivec2(0, 3), 0);
  if (under.a > 0.5) {
    vUnder = under.rgb;
    vBareStuff.xy = bareStuff.xy;
  } else {
    bool metal = vStuff.x > 0.5;
    vUnder = vBase + (1.0 - vBase) * (metal ? 0.35 : 0.12);
    vBareStuff.xy = vec2(vStuff.x, metal ? max(0.08, vStuff.y - 0.2) : vStuff.y);
  }
  vBareStuff.z = mod(floor(mat.w + 0.5), 2.0);
  vMask = mask;
  vDetail = uv;
`;

const LOOK = /* glsl */ `
  float patches = texture2D(uNoise, vDetail * 220.0 / 64.0).r;
  float bare = smoothstep(0.36, 0.62, vMask.y + (patches - 0.5) * 0.8);
  float dirt = min(vMask.z * (patches * 1.1 + 0.35), 0.92);
  float wet = vMask.w;
  vec3 look = mix(mix(vBase, vUnder, bare), uDirt, dirt);
  look = mix(look, mix(look, uDirt, 0.7), wet);
  float lookMetal = mix(vStuff.x, vBareStuff.x, bare) * (1.0 - dirt);
  float lookRough = mix(mix(mix(vStuff.y, vBareStuff.y, bare), 0.9, dirt), 0.22, wet);
  float lookCoat = vStuff.z * (1.0 - max(bare, dirt));
  float lookSheen = vStuff.w;
  if (uShow == 1) { look = vec3(0.42, 0.40, 0.37); lookMetal = 0.0; lookRough = 0.45; lookCoat = 0.0; lookSheen = 0.0; }
  diffuseColor.rgb = look;
`;

const BUMP = /* glsl */ `
  if (uShow == 0) {
    vec2 along = dFdx(vDetail), above = dFdy(vDetail);
    float here = relief(vDetail);
    vec2 slope = vec2(relief(vDetail + along), relief(vDetail + above)) - here;
    // Threads finer than a pixel would only sparkle.
    slope *= 1.0 - smoothstep(0.3, 1.0, vGrain.w * max(length(along), length(above)) / vGrain.x);
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
    vec3 r1 = cross(py, normal), r2 = cross(normal, px);
    float det = dot(px, r1);
    // 0.3 instead of the 0.6 in studio.py: Blender blurs the finest part away, a pixel here doesn't.
    vec3 bent = abs(det) * normal - vGrain.x * 0.3 * sign(det) * (slope.x * r1 + slope.y * r2);
    normal = normalize(mix(normal, normalize(bent), vGrain.y));
  }
`;

/** One thing alone, unlit. */
const ALONE = /* glsl */ `
  if (uShow >= 2) {
    vec3 alone = uShow == 6 ? transformNormalByInverseViewMatrix(normal, viewMatrix) * 0.5 + 0.5 : vec3(vMask[clamp(uShow - 2, 0, 3)]);
    if (uShow == 7) {
      vec2 square = floor(vDetail * 100.0);
      alone = mod(square.x + square.y, 2.0) < 0.5 ? vec3(0.8, 0.35, 0.1) : vec3(0.1, 0.3, 0.6);
    }
    gl_FragColor.rgb = alone;
  }
`;

/** Exchanges a piece of a shader of three.js, and says so when the piece is no longer there. */
function swap(code: string, from: string, to: string): string {
  if (!code.includes(from)) throw new Error(`three.js has no "${from.slice(0, 60)}" in this shader any more`);
  return code.replace(from, to);
}

export class Studio {
  readonly light = new Group();
  readonly set: MeshPhysicalMaterial;
  readonly #floor: Mesh<LatheGeometry, MeshStandardMaterial>;
  /** The lamps of the big light, and which way from the middle each of them stands. */
  readonly #keys: readonly { lamp: DirectionalLight; way: Vector3 }[];
  readonly #show: IUniform<number> = { value: 0 };

  constructor(renderer: WebGLRenderer, scene: Scene, pack: Pack) {
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = STUDIO.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const [key, ...others] = STUDIO.lights;
    if (key === undefined) throw new Error('studio.json has no light');
    const maker = new PMREMGenerator(renderer);
    const everything = maker.fromEquirectangular(surroundings(STUDIO.lights)).texture;
    const withoutKey = maker.fromEquirectangular(surroundings(others)).texture;
    maker.dispose();
    scene.environment = everything;
    this.#keys = keyLight(key).map((lamp) => ({ lamp, way: lamp.position.clone().normalize() }));
    this.light.add(...this.#keys.flatMap(({ lamp }) => [lamp, lamp.target]));

    this.set = new MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.06, sheen: 1, sheenRoughness: 0.5, ior: 1.5 });
    this.#patch(this.set, withoutKey, {
      uBook: { value: book(pack.slots) }, uNoise: { value: noiseTile() }, uDirt: { value: vector(STUDIO.dirt) }, uShow: this.#show,
    });

    const paper = new MeshStandardMaterial({ roughness: 0.9, side: BackSide });
    paper.color.setRGB(...STUDIO.ground);
    this.#patch(paper, withoutKey, null);
    this.#floor = new Mesh(sheet(), paper);
    this.#floor.receiveShadow = true;
    this.light.add(this.#floor);
    scene.add(this.light);
  }

  show(what: Show): void {
    this.#show.value = SHOWS.indexOf(what);
    this.#floor.visible = SHOWS.indexOf(what) < 2;
  }

  /** Moves light and floor to what is to be seen. */
  fit(low: Vector3, middle: Vector3, radius: number): void {
    this.#floor.position.set(middle.x, low.y, middle.z);
    this.#floor.scale.setScalar(radius);
    for (const { lamp, way } of this.#keys) {
      lamp.position.copy(middle).addScaledVector(way, radius * 3);
      lamp.target.position.copy(middle);
      const { camera } = lamp.shadow;
      Object.assign(camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: radius, far: radius * 6 });
      camera.updateProjectionMatrix();
      lamp.shadow.normalBias = radius * 2 / 1024 * 1.2;
    }
  }

  /**
   * `look` is null for the plain floor. Both get their big light from lamps that throw shadows, so
   * the picture of the surroundings must not light them with it a second time, and reflections of it
   * end where its shadow begins.
   */
  #patch(material: MeshStandardMaterial, withoutKey: Texture, look: Record<string, IUniform> | null): void {
    material.customProgramCacheKey = () => (look === null ? 'studio-floor' : 'studio-set');
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, look, { uSky: { value: withoutKey } });
      let lights = swap(ShaderChunk.lights_fragment_begin, `directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]`,
        `lit = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]`);
      lights = swap(lights, 'vDirectionalShadowCoord[ i ] ) : 1.0;', 'vDirectionalShadowCoord[ i ] ) : 1.0;\n directLight.color *= lit; keyShare += lit / float( NUM_DIR_LIGHTS );');
      let sky = swap(ShaderChunk.envmap_physical_pars_fragment, 'textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD )',
        'textureLod( uSky, envMapRotation * worldNormal, ENVMAP_MAX_LOD )');
      sky = swap(sky, 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );',
        `vec4 envMapColor = mix( textureLod( uSky, envMapRotation * reflectVec, roughnessToMip( roughness ) ),
          textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) ), keyShare );`);
      let fragment = swap(shader.fragmentShader, '#include <envmap_physical_pars_fragment>', `uniform samplerCube uSky;\nfloat keyShare = 0.0;\n${sky}`);
      fragment = swap(fragment, '#include <lights_fragment_begin>', `float lit = 1.0;\n${lights}`);
      // The lamps are points and the soft box isn't: its reflection comes from the picture instead.
      fragment = swap(fragment, '#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular = vec3( 0.0 );
        ${look === null ? '' : `clearcoatSpecularDirect = sheenSpecularDirect = vec3( 0.0 );
        float dotNV = saturate( dot( normal, geometryViewDir ) );
        reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( vMask.x, material.diffuseContribution );
        // What stands in the way of a reflection is lit as well, so most of it still comes back.
        reflectedLight.indirectSpecular *= 0.75 + 0.25 * computeSpecularOcclusion( dotNV, vMask.x, material.roughness );
        clearcoatSpecularIndirect *= computeSpecularOcclusion( dotNV, vMask.x, material.clearcoatRoughness );
        sheenSpecularIndirect *= vMask.x;`}`);
      if (look !== null) {
        shader.vertexShader = swap(shader.vertexShader, 'void main() {', `attribute vec4 mat, mask;\nuniform sampler2D uBook;\n${VERTEX_VALUES}\nvoid main() {\n${LOOK_UP}`);
        fragment = swap(fragment, 'void main() {', `uniform sampler2D uNoise;\nuniform vec3 uDirt;\nuniform int uShow;\n${VERTEX_VALUES}
          float relief(vec2 at) {
            float across = at.x / vGrain.x;
            float threads = sin(across * PI) * sin(at.y / vGrain.x * PI) * 0.5 + 0.5;
            return vGrain.w > 0.5 ? threads : texture2D(uNoise, vec2(across, at.y / (vGrain.x * vGrain.z)) / 64.0).r;
          }
          void main() {`);
        fragment = swap(fragment, '#include <map_fragment>', LOOK);
        fragment = swap(fragment, '#include <roughnessmap_fragment>', 'float roughnessFactor = lookRough;');
        fragment = swap(fragment, '#include <metalnessmap_fragment>', 'float metalnessFactor = lookMetal;');
        fragment = swap(fragment, '#include <normal_fragment_maps>', BUMP);
        fragment = swap(fragment, '#include <emissivemap_fragment>', 'totalEmissiveRadiance = look * vBareStuff.z * 3.0;');
        fragment = swap(fragment, '#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          material.clearcoat = lookCoat;
          material.sheenColor = vec3( lookSheen * 0.25 );`);
        fragment = swap(fragment, '#include <opaque_fragment>', `#include <opaque_fragment>\n${ALONE}`);
      }
      shader.fragmentShader = fragment;
    };
  }
}

/** Studio paper of radius 1 that curves up at the back. */
function sheet(): LatheGeometry {
  const curve = Array.from({ length: 9 }, (_, i) => ((i + 1) / 9) * Math.PI / 2);
  return new LatheGeometry([
    new Vector2(0, 0), new Vector2(4, 0),
    ...curve.map((a) => new Vector2(4 + 5 * Math.sin(a), 5 * (1 - Math.cos(a)))),
    new Vector2(9, 14),
  ], 48);
}
