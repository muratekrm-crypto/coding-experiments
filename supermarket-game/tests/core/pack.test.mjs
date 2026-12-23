/** One pack, three implementations: written and read by Node and Python, read by the page. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { loadPack, readPack as readInPage } from '../../src/render/pack.ts';
import { readPack, writePack } from '../../tools/lib/pack.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';
import { findPython } from '../../tools/lib/python.mjs';

const python = findPython();
const folder = mkdtempSync(join(tmpdir(), 'pack-'));
afterAll(() => rmSync(folder, { recursive: true }));
afterEach(() => vi.unstubAllGlobals());

/** Smooth, like the coordinates of a model. */
const wave = (length) => Float32Array.from({ length }, (_, i) => Math.sin(i / 300));
const PACK = {
  kind: 'solids',
  name: 'shelving',
  blocks: {
    position: wave(1500),
    limits: new Float32Array([0, -0, 1e-40, 3.4e38, Infinity, -Infinity, NaN]),
    // Odd lengths, so that something has to be filled up between the blocks.
    mat: new Uint8Array([1, 2, 255]),
    tilt: new Int8Array([-128, 127, 0, -1, 5]),
    normal: new Int16Array([-32768, 32767, 12]),
    joint: new Uint16Array([65535, 0, 7]),
    index: new Uint32Array([4294967295, 0, 1]),
    nothing: new Uint16Array(0),
  },
  meta: { meshes: { shelf: { v: [0, 24], bounds: [-0.5, 1.25] } }, words: 'Lollop’s ƒ1 “tea”', none: null, yes: true },
};

/** Everything in it, bytes and types included, as something that can be compared. */
const describePack = ({ kind, name, blocks, meta }) => ({
  kind,
  name,
  meta,
  blocks: Object.fromEntries(
    Object.entries(blocks).map(([key, list]) => [key, `${list.constructor.name} ${Buffer.from(list.buffer, list.byteOffset, list.byteLength).toString('hex')}`]),
  ),
});

/** The file as it arrives over a slow line, in parts of this many bytes. */
const stream = (file, part = file.length) =>
  new ReadableStream({
    start(controller) {
      for (let at = 0; at < file.length; at += part) controller.enqueue(new Uint8Array(file.subarray(at, at + part)));
      controller.close();
    },
  });

/** Runs a few lines of Python that can use pack.py. */
function runPython(code, ...args) {
  const { status, stdout, stderr } = spawnSync(python, ['-c', `import sys; sys.path.insert(0, sys.argv[1]); from pack import *\n${code}`, join(ROOT, 'art/kit'), ...args], {
    encoding: 'utf8',
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  });
  return { status, stdout, stderr };
}

describe.each([['deflated', true], ['plain', false]])('a %s pack', (_, compress) => {
  const file = writePack(PACK, { compress });

  it('comes back from Node as it was', () => {
    expect(describePack(readPack(file))).toEqual(describePack(PACK));
  });

  it.each([1, 7, 1000, Infinity])('comes back in the page, arriving in parts of %d', async (part) => {
    const heard = [];
    const pack = await readInPage(stream(file, part), (count) => heard.push(count));
    expect(describePack(pack)).toEqual(describePack(PACK));
    expect(heard.reduce((sum, count) => sum + count, 0)).toBe(file.length);
  });

  it.skipIf(!python)('is read by Python, and comes back from there as it was', async () => {
    const [there, back] = [join(folder, 'there.wasm'), join(folder, 'back.wasm')];
    writeFileSync(there, file);
    const { status, stderr } = runPython('pack = read_pack(sys.argv[2]); write_pack(sys.argv[3], *pack, compress=sys.argv[4] == "true")', there, back, String(compress));
    expect(stderr).toBe('');
    expect(status).toBe(0);
    const returned = readFileSync(back);
    expect(describePack(readPack(returned))).toEqual(describePack(PACK));
    expect(describePack(await readInPage(stream(returned)))).toEqual(describePack(PACK));
  });

  it('is an honest WebAssembly module', async () => {
    const module = await WebAssembly.compile(file);
    expect(WebAssembly.Module.customSections(module, 'sc')).toHaveLength(1);
  });

  it('is refused when it is damaged', async () => {
    const other = Buffer.from(file);
    other.writeUInt32LE(2, file.indexOf('SCPK') + 4);
    for (const damaged of [file.subarray(0, -5), file.subarray(0, 12), Buffer.from('<!doctype html><title>404</title>'), Buffer.alloc(0), other]) {
      expect(() => readPack(damaged)).toThrow();
      await expect(readInPage(stream(damaged))).rejects.toThrow();
    }
  });
});

it('gets smaller by regrouping bytes, but only where that helps', () => {
  const file = writePack({ kind: 'solids', name: 'waves', blocks: { position: wave(6000), index: new Uint16Array(6) } });
  expect(file.length).toBeLessThan(0.75 * 6000 * 4);
  expect(file.toString('latin1')).toMatch(/"position":\{[^}]*"filter":"shuffle"/);
  expect(file.toString('latin1')).not.toMatch(/"index":\{[^}]*"filter"/);
});

it('takes only the six types of numbers', () => {
  expect(() => writePack({ kind: 'goods', name: 'tin', blocks: { position: new Float64Array(3) } })).toThrow('tin: block position is not one of f32');
});

it.skipIf(!python)('takes only the six types of numbers in Python too, and tables of several columns', () => {
  const file = join(folder, 'table.wasm');
  const wrong = runPython('write_pack(sys.argv[2], "goods", "tin", {"position": np.zeros(3)})', file);
  expect(wrong.stderr).toContain('tin: block position is float64, but a pack holds only f32, u32, u16, i16, u8, i8');
  runPython('write_pack(sys.argv[2], "goods", "tin", {"position": np.array([[0, 1, 2], [3, 4, 5]], "f4"), "top": np.arange(6, dtype="u2").reshape(2, 3).T})', file);
  expect(readPack(readFileSync(file)).blocks).toEqual({ position: new Float32Array([0, 1, 2, 3, 4, 5]), top: new Uint16Array([0, 3, 1, 4, 2, 5]) });
});

describe('loading by address', () => {
  it('gives the pack', async () => {
    vi.stubGlobal('fetch', async () => new Response(writePack(PACK)));
    expect((await loadPack('packs/shelving.wasm')).name).toBe('shelving');
  });

  it('says which file is missing or damaged', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));
    await expect(loadPack('packs/shelving.wasm')).rejects.toThrow('packs/shelving.wasm cannot be loaded (404)');
    vi.stubGlobal('fetch', async () => new Response('hello'));
    await expect(loadPack('packs/shelving.wasm')).rejects.toThrow('packs/shelving.wasm is damaged');
  });
});
