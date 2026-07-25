#!/usr/bin/env node
/**
 * Merge floor-verification patches into the raw research files, then re-run
 * ingest to regenerate src/data/research/.
 *
 *   node scripts/merge-floor-verification.js <raw-research-dir> <patch-dir>
 *
 * Patch schema (one per mall): { id, floors|null, verifiedFloors:[{name,floor}],
 * newStores:[...], sources:[...], notes }
 */
const fs = require('fs');
const path = require('path');

const [rawDir, patchDir] = process.argv.slice(2);
if (!rawDir || !patchDir || !fs.existsSync(rawDir) || !fs.existsSync(patchDir)) {
  console.error('usage: node scripts/merge-floor-verification.js <raw-research-dir> <patch-dir>');
  process.exit(1);
}

const norm = (s) => String(s).toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]+/gi, ' ').trim();

let totalVerified = 0;
let totalNew = 0;
let totalFloorLists = 0;

for (const file of fs.readdirSync(patchDir).filter((f) => f.endsWith('.json')).sort()) {
  const id = path.basename(file, '.json');
  const rawPath = path.join(rawDir, `${id}.json`);
  if (!fs.existsSync(rawPath)) {
    console.error(`SKIP ${id}: no base research file`);
    continue;
  }
  let patch;
  try {
    patch = JSON.parse(fs.readFileSync(path.join(patchDir, file), 'utf8'));
  } catch (e) {
    console.error(`SKIP ${id}: unparsable patch (${e.message})`);
    continue;
  }
  const base = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  const byNorm = new Map(base.stores.map((s) => [norm(s.name), s]));

  let verified = 0;
  for (const v of patch.verifiedFloors ?? []) {
    if (!Number.isInteger(v.floor)) continue;
    const hit =
      byNorm.get(norm(v.name)) ??
      base.stores.find((s) => norm(s.name).startsWith(norm(v.name)) || norm(v.name).startsWith(norm(s.name)));
    if (!hit) continue;
    hit.floor = v.floor;
    hit.floorVerified = true;
    verified++;
  }

  let added = 0;
  for (const n of patch.newStores ?? []) {
    const name = String(n.name ?? '').replace(/\s+/g, ' ').trim();
    if (!name || byNorm.has(norm(name))) continue;
    const store = {
      name,
      floor: Number.isInteger(n.floor) ? n.floor : null,
      floorVerified: n.verifiedFloor === true && Number.isInteger(n.floor) ? true : undefined,
      category: n.category ?? 'services',
      anchor: n.anchor === true || undefined,
    };
    base.stores.push(store);
    byNorm.set(norm(name), store);
    added++;
  }

  if (Array.isArray(patch.floors) && patch.floors.length >= 2) {
    base.floors = patch.floors;
    totalFloorLists++;
  }
  base.sources = [...new Set([...(base.sources ?? []), ...(patch.sources ?? [])])];

  // Reconcile floors with the floor list. A VERIFIED floor missing from
  // the list is evidence the list is incomplete — extend it. Unverified
  // floors clamp to the nearest known level instead.
  if (base.floors) {
    const levels = new Set(base.floors.map((f) => f.level));
    for (const s of base.stores) {
      if (s.floor === null || levels.has(s.floor)) continue;
      if (s.floorVerified) {
        const name = s.floor < 0 ? `B${-s.floor}` : s.floor === 0 ? 'Zemin Kat' : `Kat ${s.floor}`;
        base.floors.push({ level: s.floor, name });
        levels.add(s.floor);
      } else {
        const sorted = [...levels].sort((a, b) => Math.abs(a - s.floor) - Math.abs(b - s.floor));
        s.floor = sorted[0];
      }
    }
    base.floors.sort((a, b) => a.level - b.level);
  }

  fs.writeFileSync(rawPath, JSON.stringify(base, null, 2) + '\n');
  totalVerified += verified;
  totalNew += added;
  console.log(`${id}: +${verified} verified floors, +${added} new stores${patch.floors ? ', floor list updated' : ''}`);
}

console.log(`\nTOTAL: ${totalVerified} floors verified, ${totalNew} stores added, ${totalFloorLists} floor lists updated`);
