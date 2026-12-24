/** Puppets without a picture: everything but the colours. */
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { Book } from '../../src/world/render/book.ts';
import type { Materials } from '../../src/world/render/materials.ts';
import { Mould } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Pack } from '../../src/world/render/pack.ts';
import { Puppet } from '../../src/world/people/puppet.ts';
import type { PuppetOptions } from '../../src/world/people/puppet.ts';

const PACKS = new URL('../../public/assets/packs/', import.meta.url);
const packs = new Map<string, Promise<Pack>>();

export function packOf(name: string): Promise<Pack> {
  let pack = packs.get(name);
  if (pack === undefined) packs.set(name, pack = parsePack(new Uint8Array(readFileSync(new URL(`${name}.wasm`, PACKS)))));
  return pack;
}

/** A shop for materials that has none: nothing is drawn here. */
const NO_MATERIALS = new Proxy({}, { get: () => () => ({ dispose() {} }) }) as Materials;

export const mouldOf = async (name: string): Promise<Mould> => new Mould(await packOf(name), NO_MATERIALS, new Book(), () => null);

export async function person({ pack, ...options }: PuppetOptions & { pack: string }): Promise<Puppet> {
  return new Puppet(await mouldOf(pack), options);
}

/** Where a bone is in the world right now, taken from what would be drawn. */
export const boneAt = (puppet: Puppet, name: string): Vector3 => puppet.bone(name).getWorldPosition(new Vector3());
