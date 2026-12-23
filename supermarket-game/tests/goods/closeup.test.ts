/** Labels of double size for what is right in front of the eye: src/render/goods/closeup.ts. */
import { DataArrayTexture, type WebGLRenderer } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { products } from '../../src/data/index';
import type { ProductId } from '../../src/data/types';
import type { Answer, Wish } from '../../src/render/goods/closeprint';
import { createCloseups, ROOM, type Closeups } from '../../src/render/goods/closeup';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods } from './workshop';

/** Prints nothing, but when it is told to. */
class Press extends EventTarget {
  static last: Press | null = null;
  readonly wishes: Wish[] = [];
  constructor() {
    super();
    Press.last = this;
  }
  postMessage(wish: Wish): void {
    this.wishes.push(wish);
  }
  terminate(): void {}
  /** Answers the last wish. */
  answer(mistake?: string): void {
    const { product } = this.wishes.at(-1) as Wish;
    const data: Answer = mistake ? { product, mistake } : { product, picture: new Picture() as unknown as ImageBitmap };
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
}
class Picture {
  close(): void {}
}

const all = products.all.map(({ id }) => id);

function open() {
  vi.stubGlobal('Worker', Press);
  vi.stubGlobal('ImageBitmap', Picture);
  vi.stubGlobal('document', { baseURI: 'http://shop.test/game/' });
  Press.last = null;
  const domElement = new EventTarget();
  const errors: string[] = [];
  const copied: number[] = [];
  const renderer = {
    domElement, capabilities: { getMaxAnisotropy: () => 8 },
    copyTextureToTexture: (_from: unknown, _to: unknown, _what: unknown, at: { z: number }) => void copied.push(at.z),
  } as unknown as WebGLRenderer;
  const closeups = createCloseups({ renderer, hasOwnLabel: () => true, onError: (error) => errors.push(String(error)) });
  /** Prints until nobody waits any more. */
  const print = () => {
    for (let i = 0, seen = -1; i < 50 && Press.last && Press.last.wishes.length !== seen; i++) {
      seen = Press.last.wishes.length;
      Press.last.answer();
    }
  };
  return { closeups, errors, copied, print, lose: () => domElement.dispatchEvent(new Event('webglcontextrestored')) };
}

afterEach(() => vi.unstubAllGlobals());

describe('close labels', () => {
  it('cost nothing until somebody is close to something', async () => {
    const { closeups } = open();
    closeups.want([]);
    await closeups.settled();
    expect([Press.last, closeups.uniform]).toEqual([null, null]);
  });

  it('are printed one after the other, the nearest first', async () => {
    const { closeups, print } = open();
    const [a, b, c] = all as [ProductId, ProductId, ProductId];
    closeups.want([a, b, c]);
    closeups.want([a, b, c]);
    expect(Press.last?.wishes.map(({ product }) => product)).toEqual([a]);
    print();
    await closeups.settled();
    expect(Press.last?.wishes.map(({ product }) => product)).toEqual([a, b, c]);
    expect(new Set([a, b, c].map(closeups.layerOf)).size).toBe(3);
    expect(closeups.layerOf(all[3] as ProductId)).toBe(-1);
  });

  it('take the place of one nobody is close to any more, never of one that is shown', () => {
    const { closeups, copied, print } = open();
    closeups.want(all.slice(0, ROOM));
    print();
    const stays = all.slice(1, ROOM);
    const before = stays.map(closeups.layerOf);
    const next = all[ROOM] as ProductId;
    closeups.want([next, ...stays]);
    print();
    expect(stays.map(closeups.layerOf)).toEqual(before);
    expect(closeups.layerOf(all[0] as ProductId)).toBe(-1);
    expect(closeups.layerOf(next)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...copied)).toBeLessThan(ROOM);
  });

  it('leave a picture that came too late', () => {
    const { closeups, copied, print } = open();
    closeups.want([all[0] as ProductId]);
    closeups.want([]);
    print();
    expect([closeups.layerOf(all[0] as ProductId), copied.length]).toEqual([-1, 0]);
  });

  it('are printed again when the graphics card has lost them', () => {
    const { closeups, print, lose } = open();
    const [a] = all as [ProductId];
    closeups.want([a]);
    print();
    lose();
    expect(closeups.layerOf(a)).toBe(-1);
    closeups.want([a]);
    print();
    expect(Press.last?.wishes.length).toBe(2);
    expect(closeups.layerOf(a)).toBe(0);
  });

  it('say once what cannot be printed, and go on without', async () => {
    const { closeups, errors } = open();
    const [a, b] = all as [ProductId, ProductId];
    closeups.want([a, b]);
    Press.last?.answer('no ink');
    Press.last?.answer();
    closeups.want([a, b]);
    await closeups.settled();
    expect(errors).toEqual([`Error: No close label for ${a}: no ink`]);
    expect([closeups.layerOf(a), closeups.layerOf(b)]).toEqual([-1, 0]);
  });

  it('are given up when no worker starts', async () => {
    const { closeups, errors } = open();
    closeups.want(all.slice(0, 2));
    Press.last?.dispatchEvent(Object.assign(new Event('error'), { message: 'blocked' }));
    closeups.want(all.slice(0, 2));
    await closeups.settled();
    expect([errors, Press.last?.wishes.length]).toEqual([['Error: blocked'], 1]);
  });
});

describe('goods in front of the eye', () => {
  it('show them in the first row only, and give them back when one steps away', () => {
    const there = new Set<ProductId>();
    let wanted: readonly ProductId[] = [];
    const closeups: Closeups = {
      uniform: { value: new DataArrayTexture() }, layerOf: (product) => (there.has(product) ? 5 : -1), want: (list) => void (wanted = [...list]),
      settled: async () => {}, dispose: () => {},
    };
    const product = 'fennimore_breakfast_tea';
    const sim = startPreset('slice', { shop: { ...bareShop, furniture: [{ kind: 'wall_shelf', x: 3, z: -4, rot: 0 }] } });
    const piece = Object.values(sim.state.shop.furniture)[0]!;
    Object.assign(piece.slots[1]![0]!, { product, count: slotPacking('wall_shelf', 1, product).capacity });
    const shop = openGoods(sim, { closeups });
    const { bunch, place: { front } } = shop.goods.slots.get(`${piece.id}:1:0`)!;
    const { parts } = bunch!;
    const stand = (metres: number) => {
      shop.eye.position.set(front.x, front.y + 0.1, front.z + metres);
      shop.eye.lookAt(front.x, front.y + 0.1, front.z);
      shop.show();
    };
    const layersOf = ({ lists, count }: typeof parts.all) => [...new Set(Array.from({ length: count }, (_, i) => lists.iLook[i * 4 + 3]))];
    stand(3);
    expect(wanted).not.toContain(product);
    const usual = layersOf(parts.all);
    expect(usual.length).toBe(1);
    stand(0.6);
    expect(wanted).toContain(product);
    // Not printed yet: nothing changes.
    expect(layersOf(parts.all)).toEqual(usual);
    there.add(product);
    stand(0.6);
    expect(parts.rest.count).toBeGreaterThan(0);
    expect([layersOf(parts.open), layersOf(parts.rest)]).toEqual([[5], usual]);
    stand(3);
    expect(layersOf(parts.all)).toEqual(usual);
  });
});
