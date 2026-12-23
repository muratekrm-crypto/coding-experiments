/** The part of the renderer that needs no graphics card, and a few things made of plain bars to put into it. */
import { Matrix4, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import { base } from '../../src/render/look/base/base';
import type { Look } from '../../src/render/look/look';
import { MeshBuilder } from '../../src/render/building/mesh';
import { createMaterials } from '../../src/render/material/materials';
import type { List, Pack } from '../../src/render/pack';
import type { Pass, PassHook } from '../../src/render/passes';
import { LEVELS } from '../../src/render/quality';
import type { DrawList } from '../../src/render/solids/drawlist';
import { createShapes, type SolidsMeta } from '../../src/render/solids/shapes';
import { createSolids } from '../../src/render/solids/solids';

export type Corner = [number, number, number];
type Box = [low: Corner, high: Corner];
type MeshMeta = SolidsMeta['meshes'][string];
type MovingMeta = NonNullable<MeshMeta['moving']>[string];

export interface ThingSpec {
  box: Box;
  /** Has a pane in front of it. */
  pane?: boolean;
  moving?: Record<string, Omit<MovingMeta, 'bounds' | 'lods'> & { box: Box }>;
  sockets?: MeshMeta['sockets'];
}

/** A pack like those of art/kit: every thing is a bar with soft edges, and one with sharp corners for afar. */
export function packOf(name: string, things: Record<string, ThingSpec>): Pack<SolidsMeta> {
  const lists: Record<string, number[]> = { position: [], normal: [], uv: [], mat: [], index: [] };
  const add = ([low, high]: Box, isNear: boolean, pane = false) => {
    const mesh = new MeshBuilder();
    const [x, y, z] = [0, 1, 2].map((i) => [low[i], high[i]] as [number, number]) as [[number, number], [number, number], [number, number]];
    if (isNear) mesh.bar({ x, y, z, paint: { material: 'wood_oak' } });
    else mesh.face({ axis: 2, sign: 1, at: high[2], x, y, paint: { material: 'wood_oak' } });
    const solid = mesh.triangles;
    if (pane) mesh.face({ axis: 2, sign: 1, at: high[2] + 0.01, x, y, paint: { material: 'glass_clear' } });
    const geometry = mesh.build();
    const v: [number, number] = [lists['position']!.length / 3, mesh.vertices];
    const i: [number, number] = [lists['index']!.length, mesh.triangles * 3];
    for (const [key, list] of Object.entries(lists)) list.push(...(key === 'index' ? geometry.getIndex()! : geometry.getAttribute(key)).array);
    return { v, i, glass: (mesh.triangles - solid) * 3 };
  };
  const meta: SolidsMeta = { meshes: {} };
  for (const [key, { box, pane = false, moving = {}, sockets = {} }] of Object.entries(things)) {
    meta.meshes[key] = {
      bounds: box, sockets, lods: [add(box, true, pane), add(box, false)],
      moving: Object.fromEntries(Object.entries(moving).map(([part, { box: partBox, ...rest }]) => [part, { ...rest, bounds: partBox, lods: [add(partBox, true)] }])),
    };
  }
  const blocks: Record<string, List> = {
    position: new Float32Array(lists['position']!), normal: new Int16Array(lists['normal']!), uv: new Float32Array(lists['uv']!),
    mat: new Uint8Array(lists['mat']!), index: new Uint32Array(lists['index']!),
  };
  return { kind: 'solids', name, blocks, meta };
}

export function materialsFor(first: Look = base) {
  return createMaterials({ hasMultiDraw: true, first, detail: LEVELS.high });
}

/** One range as the graphics card is told to draw it. */
export interface Drawn {
  /** Name of the shape, of a moving part with its thing before it: `cabinet.door`. */
  shape: string;
  /** 0 is the near one. */
  version: number;
  place: Matrix4;
  inks: number[];
  /** Highlight, glow, openness, layer. */
  look: number[];
}

export function createWorkshop(things: Record<string, ThingSpec>) {
  const [world, casters] = [new Scene(), new Scene()];
  const passes = new Set<PassHook>();
  const marks = new Set<unknown>();
  const shapes = createShapes();
  shapes.add(packOf('test', things));
  const solids = createSolids({ name: 'solids', shapes, materials: materialsFor(), world, casters, passes, marks });

  /** Names of shapes and versions by the first index they are drawn from. */
  const ranges = new Map<number, { shape: string; version: number }>();
  for (const name of shapes.names) {
    const whole = shapes.get(name);
    for (const shape of [whole, ...whole.moving.map((part) => part.shape)]) {
      shape.lods.forEach(({ solid, glass }, version) => {
        ranges.set(solid.first * 4, { shape: shape.name, version });
        if (glass.count > 0) ranges.set(glass.first * 4, { shape: shape.name, version });
      });
    }
  }

  function read(what: 'solid' | 'glass' | 'mark' | 'shadow'): Drawn[] {
    const list = (what === 'shadow' ? casters : world).children.find(({ name }) => name === `solids ${what}`) as DrawList;
    const { _multiDrawCount: length, _multiDrawStarts: starts, _indirectTexture: order } = list;
    const [rows, ids] = [list.rows().image.data as Float32Array, order.image.data as Uint32Array];
    return Array.from({ length }, (_, i) => {
      const at = ids[i]! * 20;
      const row = Array.from(rows.subarray(at, at + 20));
      // Three rows of the matrix; the fourth is always the same.
      const place = new Matrix4().fromArray([...row.slice(0, 12), 0, 0, 0, 1]).transpose();
      return { ...ranges.get(starts[i]!)!, place, inks: row.slice(12, 16), look: row.slice(16) };
    });
  }

  return {
    world, casters, marks, shapes, solids, read,
    /** Lets everybody list what they show from this camera. */
    look(from: Corner, to: Corner, pass: Pass = 'eye', detail = 1) {
      const eye = new PerspectiveCamera(58, 16 / 9, 0.05, 160);
      eye.position.set(...from);
      eye.lookAt(...to);
      eye.updateMatrixWorld();
      for (const hook of passes) hook(eye, pass, detail);
      return read('solid');
    },
  };
}

/** Where a point of a thing is, rounded to millimetres. */
export function pointAt(place: Matrix4 | Object3D, ...point: Corner): Corner {
  const matrix = place instanceof Object3D ? place.matrixWorld : place;
  return new Vector3(...point).applyMatrix4(matrix).toArray().map((value) => Math.round(value * 1000) / 1000 + 0) as Corner;
}
