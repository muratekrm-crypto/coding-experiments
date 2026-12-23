/** What is written about every single thing, and how little of it is sent to the graphics card again. */
import { Matrix4, RawShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { NO_INK } from '../../src/render/material/inks';
import { changeRows, createCopies, createRows } from '../../src/render/solids/copies';
import { createInstances } from '../../src/render/solids/instances';
import { createShapes } from '../../src/render/solids/shapes';
import { packOf } from './workshop';

describe('rows of a batch', () => {
  /** What three.js does once the texture is on the graphics card. */
  const upload = ({ texture }: ReturnType<typeof createInstances>) => {
    texture.clearUpdateRanges();
    texture.onUpdate!(texture);
  };

  it('are sent whole the first time and after they had to grow, and in parts from then on', () => {
    const rows = createInstances('test');
    const place = new Matrix4().makeTranslation(1, 2, 3);
    const first = rows.take();
    rows.setPlace(first, place);
    // Naming parts now would leave the rest of a new texture empty.
    expect(rows.texture.updateRanges).toEqual([]);
    upload(rows);
    rows.setInks(first, 4, 5, 6, 7);
    expect(rows.texture.updateRanges).toEqual([{ start: 12, count: 4 }]);
    const before = rows.texture;
    for (let i = 0; i < 300; i++) rows.setPlace(rows.take(), place);
    expect(rows.texture).not.toBe(before);
    expect(rows.texture.updateRanges).toEqual([]);
    const data = rows.texture.image.data as Float32Array;
    expect(Array.from(data.subarray(0, 16))).toEqual([1, 0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 3, 4, 5, 6, 7]);
  });

  it('are used again when a thing has gone', () => {
    const rows = createInstances('test');
    const [a, b] = [rows.take(), rows.take()];
    rows.give(a);
    expect([rows.take(), rows.take(), rows.end]).toEqual([a, b + 1, 3]);
  });
});

describe('copies', () => {
  it('start in their own colours, as they are baked, and show nothing until told how many', () => {
    const { iPlace, iTurn, iInks, iLook } = createRows(3);
    expect([iPlace, iTurn, iInks, iLook].map(({ array }) => Array.from(array).slice(4, 8))).toEqual([[0, 0, 0, 1], [0, 0, 0, 1], [NO_INK, NO_INK, NO_INK, 0], [0, 0, 1, 0]]);
  });

  it('draw one part of a shape and share the rows', () => {
    const shapes = createShapes();
    shapes.add(packOf('test', { crate: { box: [[0, 0, 0], [1, 1, 1]] }, jar: { box: [[0, 0, 0], [0.1, 0.2, 0.1]], pane: true } }));
    const rows = createRows(8);
    const material = new RawShaderMaterial();
    const { solid, glass } = shapes.get('jar').lods[0]!;
    const [body, pane] = [solid, glass].map((part) => createCopies('jar', shapes, part, rows, material));
    expect([body, pane].map((mesh) => mesh!.geometry.drawRange)).toEqual([{ start: solid.first, count: solid.count }, { start: glass.first, count: 6 }]);
    expect(glass.first).toBe(solid.first + solid.count);
    expect(body!.geometry.getAttribute('iLook')).toBe(pane!.geometry.getAttribute('iLook'));
    expect(body!.geometry.instanceCount).toBe(0);
  });

  it('get longer rows and go without taking the corners of the shape from anybody else', () => {
    const shapes = createShapes();
    shapes.add(packOf('test', { crate: { box: [[0, 0, 0], [1, 1, 1]] } }));
    const mesh = createCopies('crate', shapes, shapes.get('crate').lods[0]!.solid, createRows(8), new RawShaderMaterial());
    const { geometry } = mesh;
    const [corners, index] = [{ ...shapes.geometry.attributes }, shapes.geometry.index];
    // Whatever a geometry still has when it is disposed of leaves the graphics card, no matter who else draws it.
    const gone: string[][] = [];
    geometry.addEventListener('dispose', () => gone.push([...Object.keys(geometry.attributes), ...(geometry.index ? ['index'] : [])].toSorted()));
    const longer = createRows(32);
    changeRows(mesh, longer);
    expect(geometry.attributes).toEqual({ ...corners, ...longer });
    expect(geometry.index).toBe(index);
    changeRows(mesh, null);
    expect(gone).toEqual([Object.keys(longer).toSorted(), Object.keys(longer).toSorted()]);
  });
});
