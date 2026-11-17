import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MallPack, Place } from '../src/pack/types';

const root = fileURLToPath(new URL('../../../', import.meta.url));

export function loadDemoPack(): MallPack {
  return JSON.parse(readFileSync(`${root}apps/web/public/packs/demo-avm.json`, 'utf8')) as MallPack;
}

export function loadVectors(): Record<string, Array<[string, string]>> {
  return JSON.parse(readFileSync(`${root}data/testvectors/turkish_normalization.json`, 'utf8'));
}

export function placeNamed(pack: MallPack, name: string, level?: number): Place {
  const found = pack.places.find(
    (p) => (p.name?.tr === name || p.gate_label === name) && (level === undefined || p.level === level),
  );
  if (!found) throw new Error(`no place named ${name}`);
  return found;
}

/** A minimal place for search tests that do not need a venue. */
export function fakePlace(name: string, extra: Partial<Place> = {}): Place {
  return {
    id: name,
    kind: 'tenant',
    group: 'shop',
    facility: null,
    name: { tr: name },
    category: 'clothing',
    level: 0,
    unit_id: null,
    kiosk_id: null,
    unit_number: null,
    point: [0, 0],
    hours: null,
    phone: null,
    website: null,
    nodes: [],
    prov: { status: 'sample', source: null, method: null, last_verified: null, note: null },
    ...extra,
  };
}
