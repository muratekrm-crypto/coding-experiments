// Node geometry sanity checks for G2 model kernels: node sandbox/G2-check.mjs
import * as THREE from 'three';
import { loft, stations, sectionFromLines, wheel } from '../src/aircraft/models/core/geom.js';
import { Surface, sectionLoop, flapLoop, patch, patchFrames, tipFrames } from '../src/aircraft/models/core/wing.js';
function check(name, g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array;
  let nan = 0; for (const v of p) if (!Number.isFinite(v)) nan++; for (const v of n) if (!Number.isFinite(v)) nan++;
  let bad = 0, tot = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) { a.fromArray(p, ix[t]*3); b.fromArray(p, ix[t+1]*3).sub(a); c.fromArray(p, ix[t+2]*3).sub(a); f.crossVectors(b, c); if (f.lengthSq() < 1e-14) continue; nn.fromArray(n, ix[t]*3); tot++; if (f.dot(nn) < 0) bad++; }
  g.computeBoundingBox(); const bb = g.boundingBox;
  console.log(name, 'v', p.length/3, 't', ix.length/3, 'nan', nan, 'bad', bad, '/', tot, 'bb', bb.min.toArray().map(v=>v.toFixed(2)).join(','), '|', bb.max.toArray().map(v=>v.toFixed(2)).join(','));
}
const sec = sectionFromLines({ top: [[-2,0.2],[0,0.9],[5,0.4]], bot: [[-2,-0.2],[0,-0.6],[5,0.1]], half: [[-2,0.2],[-1.9,0.35],[0,0.56],[5,0.1]], nt: 3, nb: 2.5 });
const g = loft({ zs: stations([{a:-2,b:-1.8,n:6,cluster:'a'},{a:-1.8,b:5,n:30}]), section: sec, seg: 10, capStart: true, capEnd: true });
check('loft', g);
{ const p=g.attributes.position.array,n=g.attributes.normal.array; let out=0,inn=0; for(let i=0;i<p.length;i+=3){ const s=sec(p[i+2]); const d=p[i]*n[i]+(p[i+1]-s.ym)*n[i+1]; if(d>0)out++; else inn++; } console.log(' loft normals outward', out, 'inward', inn); }
const S = new Surface([{ le:[0,0.95,-0.42], chord:1.63, twist:1.5, t:0.12 },{ le:[2.55,1.0,-0.42], chord:1.63, t:0.12 },{ le:[5.35,1.1,0.09], chord:1.12, twist:-1.5, t:0.12 }], { side: 1, m:0.02, p:0.4 });
const fr = S.frame(0.5); console.log('frame C', fr.C.toArray().map(v=>v.toFixed(3)), 'U', fr.U.toArray().map(v=>v.toFixed(3)));
check('wingFull', patch(S, 0, 2, (f) => sectionLoop(f, 20), { capA: true, capB: true }));
check('wingCove', patch(S, 0.3, 1, (f) => sectionLoop(f, 20, { b: 0.78, bL: 0.7, close: 'cove' }), { capA: true, capB: true }));
check('flap', patch(S, 0.3, 1, (f) => flapLoop(f, 12, 0.7, 0.78, 0.008), { capA: true, capB: true }));
check('ail', patch(S, 1.2, 1.9, (f) => sectionLoop(f, 12, { a: 0.72 }), { capA: true, capB: true }));
check('tip', patchFrames([S.frame(2), ...tipFrames(S.frame(2), { k: 6, r: 0.16, droop: 0.07 })], (f) => sectionLoop(f, 20)));
const SL = new Surface([{ le:[0,0.95,-0.42], chord:1.63, t:0.12 },{ le:[-5.35,1.1,0.09], chord:1.12, t:0.12 }], { side: -1, m:0.02, p:0.4 });
const w = patch(SL, 0, 1, (f) => sectionLoop(f, 20)); check('wingLeft', w);
{ const n = w.attributes.normal.array; let up=0, dn=0; for (let i=1;i<n.length;i+=3) { if (n[i]>0.5) up++; else if (n[i]<-0.5) dn++; } console.log(' left wing normals up', up, 'down', dn); }
const F = new Surface([{ le:[0,0.12,4.34], chord:1.62, t:0.09 },{ le:[0,1.56,5.22], chord:0.72, t:0.09 }], { side: 1 });
check('fin', patch(F, 0, 1, (f) => sectionLoop(f, 16, { b: 0.7 }), { capA: true }));
const wh = wheel([1,0,0], 0.21, 0.14); check('tire', wh.tire); check('hub', wh.hub);
