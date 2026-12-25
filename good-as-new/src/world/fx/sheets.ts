/**
 * All paper in the air as two meshes: the shapes with the cuts in the skin through which they came,
 * and their small shadows. None of it gives light: in this game something that shines is a spark.
 * Everything is laid out anew for each picture, so two hundred shapes cost two draw calls and
 * nothing is ever created or thrown away.
 */
import { BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage, LinearFilter, Mesh, RedFormat, Vector3 } from 'three';
import type { Materials, SceneMaterial } from '../render/materials.ts';
import { GLOWS, STAYS_CLEAN, colourIndex, craftIndex } from '../render/vertex.ts';
import { FRESH } from './shapes.ts';
import type { Cut } from './shapes.ts';

/** How a sheet of paper lies in the air. `x`, `y`, `z` are its own directions, one unit long. */
export interface Lie {
  at: Vector3;
  x: Vector3;
  y: Vector3;
  z: Vector3;
  long: number;
  wide: number;
  /** How far it bends over its length, and how far it twists, radians. */
  curl: number;
  twist: number;
}

const ROOM = 24_000;
const PATCHES = 400;
/** Metres between two sheets of a shape. More than card, or it would flicker from two metres away. */
const THICK = 0.0011;

/**
 * Light that paper has at least, as the lens sees it: enough to be read in a dark bay, less than a
 * cloth beside it has by any lamp. It is no glow, nothing around it gets any of it.
 */
const FLOOR = 0.08;

/**
 * White paper that has just been torn is the whitest thing there is. Deep in the bay it still has the
 * light that a sheet would have beside the car, on the side it turns to the eye and to the sky; what
 * bends away from there falls off into shadow, so that no sheet is ever one flat grey. It is a least,
 * nothing on top: in the sun or under a lamp it is as bright as any other paper, and where the room is dark
 * it is dark too.
 */
const TORN = /* glsl */ `
vec3 torn(Surface s, vec3 light) {
  if ((vCraft.y & ${FRESH}) == 0) return light;
  float shown = smoothstep(0.25, 0.97, dot(s.plain, normalize(s.eye + vec3(0.0, 0.75, 0.0))));
  vec3 beside = max(fromVolume(vec3(0.0, 1.0, 0.0)), fromVolume(s.eye));
  vec3 least = s.colour * max(beside * 1.5, vec3(${FLOOR.toFixed(2)} / uExposure));
  return max(light * mix(0.55, 1.0, shown), least * mix(0.2, 1.0, shown));
}
`;
function paperMaterial(materials: Materials): SceneMaterial {
  const material = materials.set({ twoSided: true, glow: 0 });
  // Every change of quality writes the shader anew, so this has to come after each of them.
  material.onBeforeCompile = (shader) => {
    const main = shader.fragmentShader.lastIndexOf('void main() {');
    shader.fragmentShader = shader.fragmentShader.slice(0, main) + TORN + shader.fragmentShader.slice(main).replace('lookShade(s)', 'torn(s, lookShade(s))');
  };
  material.customProgramCacheKey = () => 'torn paper';
  return material;
}

/** Soft spots of four strengths. */
const TILE = 32;
function spots(): DataTexture {
  const data = new Uint8Array(TILE * 4 * TILE);
  for (let tile = 0; tile < 4; tile++) {
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const [u, v] = [((x + 0.5) / TILE) * 2 - 1, ((y + 0.5) / TILE) * 2 - 1];
      const much = (0.62 - 0.17 * tile) * Math.max(0, 1 - u * u - v * v) ** 1.4;
      data[y * TILE * 4 + tile * TILE + x] = much * 255;
    }
  }
  const texture = new DataTexture(data, TILE * 4, TILE, RedFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

/** Attributes that are filled anew each time, up to where they were used. */
class Page {
  readonly geometry = new BufferGeometry();
  readonly #attributes: BufferAttribute[] = [];
  readonly #index: BufferAttribute;

  constructor(vertices: number, indices: number) {
    this.#index = new BufferAttribute(new Uint16Array(indices), 1).setUsage(DynamicDrawUsage);
    this.geometry.setIndex(this.#index);
    this.floats('position', vertices, 3);
    this.floats('normal', vertices, 3);
    this.floats('uv', vertices, 2);
    const mask = new Uint8Array(vertices * 4);
    for (let i = 0; i < mask.length; i += 4) mask[i] = 255;
    this.geometry.setAttribute('mask', new BufferAttribute(mask, 4, true));
    this.geometry.setDrawRange(0, 0);
  }

  floats(name: string, vertices: number, size: number): Float32Array {
    const array = new Float32Array(vertices * size);
    this.own(name, new BufferAttribute(array, size));
    return array;
  }

  own(name: string, attribute: BufferAttribute): void {
    attribute.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute(name, attribute);
    this.#attributes.push(attribute);
  }

  array<T extends Float32Array | Uint8Array>(name: string): T {
    return (this.geometry.getAttribute(name) as BufferAttribute).array as T;
  }

  get index(): Uint16Array {
    return this.#index.array as Uint16Array;
  }

  send(vertices: number, indices: number): void {
    this.geometry.setDrawRange(0, indices);
    if (indices === 0) return;
    for (const one of [...this.#attributes, this.#index]) {
      one.clearUpdateRanges();
      one.addUpdateRange(0, one === this.#index ? indices : vertices * one.itemSize);
      one.needsUpdate = true;
    }
  }
}

export class Sheets {
  readonly paper: Mesh<BufferGeometry, SceneMaterial>;
  readonly marks: Mesh<BufferGeometry, SceneMaterial>;
  readonly #paper = new Page(ROOM, ROOM * 3);
  readonly #marks = new Page(PATCHES * 4, PATCHES * 6);
  readonly #spots = spots();
  #vertices = 0;
  #indices = 0;
  #patches = 0;

  constructor(materials: Materials) {
    this.#paper.own('mat', new BufferAttribute(new Uint8Array(ROOM * 4), 4));
    this.#marks.own('mat', new BufferAttribute(new Uint8Array(PATCHES * 16), 4));
    this.#marks.floats('ink', PATCHES * 4, 2);
    this.paper = new Mesh(this.#paper.geometry, paperMaterial(materials));
    this.marks = new Mesh(this.#marks.geometry, materials.decal({ ink: this.#spots }));
    this.paper.name = 'paper sounds';
    this.marks.name = 'shadows of paper sounds';
    this.paper.frustumCulled = this.marks.frustumCulled = false;
  }

  begin(): void {
    this.#vertices = this.#indices = this.#patches = 0;
    // As much in the picture whatever the lens makes of the light.
    this.paper.material.glow = FLOOR / (this.paper.material.uniforms.uExposure as { value: number }).value;
  }

  /** One shape. False if there is no more room. */
  lay({ places, mats, index, count }: Cut, { at, x, y, z, long, wide, curl, twist }: Lie): boolean {
    const base = this.#vertices;
    if (base + count > ROOM) return false;
    const [position, normal, uv] = [this.#paper.array<Float32Array>('position'), this.#paper.array<Float32Array>('normal'), this.#paper.array<Float32Array>('uv')];
    this.#paper.array<Uint8Array>('mat').set(mats, base * 4);
    for (let i = 0; i < count; i++) {
      const [px, py, side] = [(places[i * 3] as number) * wide, places[i * 3 + 1] as number, places[i * 3 + 2] as number];
      // Rolled up along its length, and then turned a little more the further out it is.
      const a = curl * py;
      const [sa, ca] = [Math.sin(a), Math.cos(a)];
      const [along, off] = Math.abs(curl) < 1e-3 ? [py * long, 0] : [(sa / curl) * long, ((1 - ca) / curl) * long];
      const [st, ct] = [Math.sin(twist * (py - 0.5)), Math.cos(twist * (py - 0.5))];
      // Normal of the sheet in its own directions: x, y, z.
      const [nx, ny, nz] = [-st, -sa * ct, ca * ct];
      const [qx, qy, qz] = [px * ct + nx * side * THICK * 0.5, along - sa * px * st + ny * side * THICK * 0.5, off + ca * px * st + nz * side * THICK * 0.5];
      const o = (base + i) * 3;
      for (const [k, X, Y, Z, P] of [[0, x.x, y.x, z.x, at.x], [1, x.y, y.y, z.y, at.y], [2, x.z, y.z, z.z, at.z]] as const) {
        position[o + k] = P + X * qx + Y * qy + Z * qz;
        normal[o + k] = Math.sign(side) * (X * nx + Y * ny + Z * nz);
      }
      uv[(base + i) * 2] = px;
      uv[(base + i) * 2 + 1] = py * long;
    }
    const to = this.#paper.index;
    // Cut the other way round, its triangles turn the other way, too.
    const [b, c] = wide < 0 ? [2, 1] : [1, 2];
    for (let i = 0; i < index.length; i += 3) {
      to[this.#indices + i] = base + (index[i] as number);
      to[this.#indices + i + 1] = base + (index[i + b] as number);
      to[this.#indices + i + 2] = base + (index[i + c] as number);
    }
    this.#vertices += count;
    this.#indices += index.length;
    return true;
  }

  /**
   * A cut in the skin of the car, as if that were coloured paper too and somebody had pushed
   * through from behind: dark inside, with two thin lips that stand up. `along` is half its length,
   * `across` how far it gapes to one side, both as arrows on the skin.
   */
  cut(at: Vector3, along: Vector3, across: Vector3, skin: Vector3, lip: number, colour: number): void {
    const base = this.#vertices;
    const rows = 9;
    if (base + rows * 6 > ROOM) return;
    const [position, normal, uv, mat] = [this.#paper.array<Float32Array>('position'), this.#paper.array<Float32Array>('normal'), this.#paper.array<Float32Array>('uv'), this.#paper.array<Uint8Array>('mat')];
    const to = this.#paper.index;
    side.copy(across).normalize();
    const paper = craftIndex('paper');
    const black = colourIndex('black');
    for (let r = 0; r < rows; r++) {
      const u = (r / (rows - 1)) * 2 - 1;
      const lens = Math.max(0, 1 - u * u) ** 0.8;
      for (const s of [-1, 1] as const) for (const part of [0, 1, 2] as const) {
        // 0 the dark inside, 1 the foot of the lip on the same line, 2 its edge.
        const i = base + r * 6 + (s === 1 ? 3 : 0) + part;
        p.copy(at).addScaledVector(along, u).addScaledVector(across, s * lens).addScaledVector(skin, 0.0016);
        if (part === 2) p.addScaledVector(side, s * lip * lens * 0.35).addScaledVector(skin, lip * lens * 0.7);
        p.toArray(position, i * 3);
        if (part === 0) p.copy(skin);
        // They look at each other, not up into the light, or an edge would outshine the paper.
        else p.copy(skin).multiplyScalar(0.12).addScaledVector(side, -s);
        p.toArray(normal, i * 3);
        uv.set([u * 0.02, part * 0.004], i * 2);
        mat.set([paper, part === 0 ? black : colour, part === 0 ? 0 : 128, part === 0 ? STAYS_CLEAN : GLOWS | STAYS_CLEAN], i * 4);
      }
      if (r === 0) continue;
      const [a, b] = [base + r * 6 - 6, base + r * 6];
      for (const [i, j] of [[0, 3], [2, 1], [4, 5]] as const) {
        to.set([a + i, b + i, b + j, a + i, b + j, a + j], this.#indices);
        this.#indices += 6;
      }
    }
    this.#vertices += rows * 6;
  }

  /** A shadow on the skin of the car, `x` and `y` half its size. `tile` 0 to 3: ever paler. */
  mark(at: Vector3, x: Vector3, y: Vector3, normal: Vector3, tile: number): void {
    if (this.#patches >= PATCHES) return;
    const base = this.#patches * 4;
    const [position, normals, uv, ink, mat] = [
      this.#marks.array<Float32Array>('position'), this.#marks.array<Float32Array>('normal'), this.#marks.array<Float32Array>('uv'),
      this.#marks.array<Float32Array>('ink'), this.#marks.array<Uint8Array>('mat')];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => {
      const o = base + i;
      p.copy(at).addScaledVector(x, u as number).addScaledVector(y, v as number).toArray(position, o * 3);
      normal.toArray(normals, o * 3);
      uv.set([(u as number) * 0.01, (v as number) * 0.01], o * 2);
      ink.set([(tile + 0.5 + (u as number) * 0.48) / 4, 0.5 + (v as number) * 0.48], o * 2);
      mat.set([craftIndex('paper'), colourIndex('black'), 128, STAYS_CLEAN], o * 4);
    });
    this.#marks.index.set([base, base + 1, base + 2, base, base + 2, base + 3], this.#patches * 6);
    this.#patches++;
  }

  end(): void {
    this.#paper.send(this.#vertices, this.#indices);
    this.#marks.send(this.#patches * 4, this.#patches * 6);
    this.paper.visible = this.#indices > 0;
    this.marks.visible = this.#patches > 0;
  }

  dispose(): void {
    for (const mesh of [this.paper, this.marks]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.#spots.dispose();
  }
}
const [p, side] = [new Vector3(), new Vector3()];
