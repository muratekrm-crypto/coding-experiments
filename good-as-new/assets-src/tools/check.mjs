#!/usr/bin/env node
/**
 * Do the packs keep what they promise the game?   node assets-src/tools/check.mjs
 *
 * Every material of the content lies on the shelf, can be torn off and becomes a repair; every tool of the
 * brief is there; every grip names a hold of the hands; everything knows its weight and its shadow.
 */
import { readFile } from 'node:fs/promises';
import { materials } from '../../src/content/materials.ts';
import { things } from '../../src/content/things.ts';
import { GRIP_NAMES } from '../../src/hands/grips.ts';
import { parsePack } from '../../src/world/render/pack.ts';

const SPANNERS = [8, 10, 11, 12, 13, 14, 17, 19].map((size) => `spanner_${size}`);
const TOOLS = [
  'roll', ...SPANNERS, 'ratchet', 'socket_10', 'socket_13', 'socket_17', 'socket_19', 'socket_21', 'driver_flat', 'driver_cross', 'driver_stub', 'rod',
  'pliers', 'hammer', 'feeler', 'wire_brush', 'scraper', 'lever', 'funnel', 'water_bottle', 'oil_can', 'soapy_water', 'jump_lead', 'magnet', 'torch',
  'hand_lamp', 'chalk', 'matchbox', 'gauge', 'jack', 'stand', 'bolt_tray', 'cloth', 'scribbler', 'tea_glass', 'saucer', 'spoon', 'sugar_1', 'sugar_2', 'tea_tray',
];
const MOVES = [
  'pocket_spare', 'surface', 'turn:ratchet.lever', 'turn:ratchet.drive', 'turn:pliers.half', 'turn:torch.switch', 'turn:hand_lamp.hook', 'turn:matchbox.drawer', 'turn:jack.handle',
  'turn:jack.arm', 'turn:stand.post', 'turn:tea_tray.ring', ...['crank', 'drum', 'roll', 'pen', 'dots', 'switch'].map((part) => `turn:scribbler.${part}`), 'scribbler.paper',
];
/** What of `things` a mechanic can leave behind, and which node it is. The rest belongs to the customers. */
const LEFT = { spanner: 'take:spanner_13', screwdriver: 'take:driver_flat', rag: 'take:rag' };
const LIMITS = { tools: 60_000, materials: 25_000 };

const wrong = [];
const packs = {};
for (const [name, limit] of Object.entries(LIMITS)) {
  const pack = await parsePack(new Uint8Array(await readFile(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
  packs[name] = pack;
  const drawn = pack.nodes.filter(({ mesh }) => mesh !== null);
  const tris = drawn.reduce((sum, { mesh }) => sum + pack.meshes[mesh].index.length / 3, 0);
  if (tris > limit) wrong.push(`${name} has ${tris} triangles, ${limit} are allowed`);
  let grips = 0;
  for (const { name: node, props, parent } of pack.nodes) {
    if (node.startsWith('grip:')) {
      grips++;
      if (!GRIP_NAMES.includes(props.hold)) wrong.push(`${node} wants the hold "${props.hold}", which the hands don't have`);
    } else if (parent < 0 && !node.startsWith('on_')) {
      if (!(props.kg > 0)) wrong.push(`${node} weighs nothing`);
      if (!(props.shade?.length === 2)) wrong.push(`${node} has no shade`);
      const own = `grip:${node.replace(/^take:/, '')}`;
      if (!pack.byName.has(own) && !pack.nodes.some((each) => each.name.startsWith(own))) wrong.push(`${node} has no ${own}`);
    }
  }
  console.log(`${name}: ${pack.nodes.length} nodes, ${tris} of ${limit} triangles, ${grips} grips`);
}
const need = (pack, names) => {
  for (const name of names) if (!packs[pack].byName.has(name)) wrong.push(`${pack} has no "${name}"`);
};
need('tools', [...TOOLS.map((id) => `take:${id}`), ...MOVES]);
for (const id of [...Object.keys(materials), 'rag']) need('materials', [`take:${id}`, `piece_${id}`, `on_${id}`]);
for (const { name } of packs.materials.nodes) {
  const id = name.replace(/^(take:|piece_|on_|grip:(piece_)?)/, '');
  if (!(id in materials) && id !== 'rag') wrong.push(`"${name}" isn't in the content`);
}
for (const [id, node] of Object.entries(LEFT)) {
  if (!(id in things)) wrong.push(`The content has no thing "${id}" any more`);
  if (!packs.tools.byName.has(node) && !packs.materials.byName.has(node)) wrong.push(`Nothing to leave behind for "${id}": ${node}`);
}
for (const text of wrong) console.error(`  WRONG ${text}`);
console.log(wrong.length === 0 ? `All ${Object.keys(materials).length} materials and ${TOOLS.length} tools are there.` : `${wrong.length} wrong`);
process.exitCode = wrong.length === 0 ? 0 : 1;
