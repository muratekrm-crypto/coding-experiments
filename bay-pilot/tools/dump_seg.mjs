// all street segments of the game as one raw file: node dump_seg.mjs bay-pilot raw/seg.f32
import fs from 'fs'; import path from 'path'; const [, , P, out] = process.argv;
const { unpackPNG } = await import(path.resolve(P, 'js/core/pack.js')), { decodeStreets } = await import(path.resolve(P, 'js/world/streetdata.js')); const L = [];
for (const f of fs.readdirSync(P + '/data/road')) { const [x, z] = f.replace('.png', '').split('_').map(Number), b = fs.readFileSync(P + '/data/road/' + f); L.push(Buffer.from(decodeStreets(await unpackPNG(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), x, z).seg.buffer)); }
fs.writeFileSync(out, Buffer.concat(L)); console.log(L.length, 'files', L.reduce((a, b) => a + b.length, 0) / 40, 'segments');
