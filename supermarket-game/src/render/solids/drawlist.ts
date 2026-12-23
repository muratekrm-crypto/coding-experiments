/** One draw call for many ranges of one set of buffers. Three.js draws it like its own BatchedMesh. */
import { BufferGeometry, DataTexture, Mesh, NearestFilter, RedIntegerFormat, UnsignedIntType, type RawShaderMaterial } from 'three';
import type { Range, Shapes } from './shapes';

const WIDTH = 64;

export class DrawList extends Mesh<BufferGeometry, RawShaderMaterial> {
  readonly isBatchedMesh = true;
  /** The texture with a row for every thing. */
  readonly rows: () => DataTexture;
  private starts = new Int32Array(WIDTH);
  private counts = new Int32Array(WIDTH);
  private ids = createIds(1);
  private length = 0;
  private hasChanged = false;

  constructor(name: string, material: RawShaderMaterial, rows: () => DataTexture) {
    super(new BufferGeometry(), material);
    this.name = name;
    this.rows = rows;
    this.visible = false;
    // Whoever fills it knows what can be seen.
    this.frustumCulled = false;
    this.matrixAutoUpdate = false;
  }

  begin(): void {
    this.length = 0;
  }

  push(id: number, { first, count }: Range): void {
    const i = this.length++;
    if (i === this.starts.length) this.grow();
    this.starts[i] = first * 4;
    this.counts[i] = count;
    const ids = this.ids.image.data as Uint32Array;
    if (ids[i] === id) return;
    ids[i] = id;
    this.hasChanged = true;
  }

  end(shapes: Shapes): void {
    this.visible = this.length > 0;
    this.geometry = shapes.geometry;
    if (this.hasChanged) this.ids.needsUpdate = true;
    this.hasChanged = false;
  }

  /** The buffers and the material belong to others. */
  free(): void {
    this.removeFromParent();
    this.ids.dispose();
  }

  private grow(): void {
    const size = this.starts.length * 2;
    const [starts, counts] = [new Int32Array(size), new Int32Array(size)];
    starts.set(this.starts);
    counts.set(this.counts);
    const ids = createIds(size / WIDTH);
    (ids.image.data as Uint32Array).set(this.ids.image.data as Uint32Array);
    this.ids.dispose();
    Object.assign(this, { starts, counts, ids, hasChanged: true });
  }

  // What three.js reads from a batch.
  get _multiDrawStarts(): Int32Array {
    return this.starts;
  }

  get _multiDrawCounts(): Int32Array {
    return this.counts;
  }

  get _multiDrawCount(): number {
    return this.length;
  }

  get _matricesTexture(): DataTexture {
    return this.rows();
  }

  get _indirectTexture(): DataTexture {
    return this.ids;
  }

  get _colorsTexture(): null {
    return null;
  }
}

/** Number of the thing for every range, read by the vertex shader. */
function createIds(rows: number): DataTexture {
  const texture = new DataTexture(new Uint32Array(WIDTH * rows), WIDTH, rows, RedIntegerFormat, UnsignedIntType);
  texture.name = 'draw order';
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
