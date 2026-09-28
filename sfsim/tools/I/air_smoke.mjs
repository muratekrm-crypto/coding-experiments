// Node test of I's airliner state machine with F's real stands/taxi data (models stubbed): node tools/I/air_smoke.mjs [minutes]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const THREE = await import('three');
const { AirTraffic } = await import(ROOT + '/src/world/traffic/air.js');
const ap = JSON.parse(fs.readFileSync(ROOT + '/data/airport/ksfo.json', 'utf8'));
const k = JSON.parse(fs.readFileSync(ROOT + '/models/airport/ksfo.json', 'utf8'));
// F's getTaxiNetwork() / getStands() re-implemented on the JSON (same layout)
const nodes = k.taxi.nodes.map(([x, z]) => ({ x, z, y: 3, kind: 'taxi' })), edges = k.taxi.edges.map(([a, b]) => [a, b, Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z), 'taxi']);
const nT = nodes.length;
for (const rw of ap.runways) {
  const A = rw.ends[0], B = rw.ends[1], L = Math.hypot(B.x - A.x, B.z - A.z), fx = (B.x - A.x) / L, fz = (B.z - A.z) / L, rx = -fz, rz = fx, n = Math.round(L / 60), first = nodes.length;
  for (let i = 0; i <= n; i++) { const u = i / n * L; nodes.push({ x: A.x + fx * u, z: A.z + fz * u, y: 3, kind: 'runway', runway: rw.id }); if (i) edges.push([first + i - 1, first + i, L / n, 'runway']); }
  for (let q = 0; q < nT; q++) { const p = nodes[q], du = (p.x - A.x) * fx + (p.z - A.z) * fz, dv = (p.x - A.x) * rx + (p.z - A.z) * rz; if (du < -10 || du > L + 10 || Math.abs(dv) > 45) continue; const i = Math.max(0, Math.min(n, Math.round(du / L * n))); edges.push([q, first + i, Math.hypot(p.x - nodes[first + i].x, p.z - nodes[first + i].z), 'link']); }
}
const occupied = new Set(k.stands.filter((s, i) => s.jetway && i % 5 !== 3).map((s) => s.ref));
const engine = {
  data: { airport: ap }, world: { getTerrainHeight: () => 3 },
  airport: { getTaxiNetwork: () => ({ nodes, edges }), getStands: () => k.stands.map((s) => ({ name: s.name, ref: s.ref, x: s.x, z: s.z, y: 3, heading: s.hdg, size: s.size, terminal: s.terminal, jetway: s.jetway, nose: s.nx !== undefined ? { x: s.nx, z: s.nz } : null, occupied: occupied.has(s.ref) })) },
  renderer: { capabilities: { getMaxAnisotropy: () => 4 } }, aircraft: null, camera: new THREE.PerspectiveCamera(),
};
const dyn = { add() {}, begin() {}, end() {} };
AirTraffic.prototype._loadModels = async function () {
  for (const id of ['b738-ua', 'a320-b6', 'b77w-ua', 'e175-ua', 'b733-wn', 'b738-as', 'a321-aa', 'b789-ba', 'e175-as', 'a359-sq', 'b738-dl', 'a320-ua', 'b744-lh', 'a321-dl', 'b738-aa']) {
    const geo = new THREE.BoxGeometry(34, 12, 38); geo.translate(0, 3, 0);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 3); mesh.boundingSphere = new THREE.Sphere();
    this.types.push({ id, weight: 1, heavy: id.startsWith('b77'), geo, mat: mesh.material, mesh, used: 0, radius: 25, ...this._measure(geo, id) });
  }
  this._wsum = this.types.length;
};
const air = new AirTraffic(engine, dyn, { maxAgents: 16 });
console.log('init', await air.init(), 'free stands', air.stands.length, 'agents', air.agents.length);
const minutes = Number(process.argv[2] || 20);
const seen = {}; let t = 0, bad = 0; const t0 = performance.now();
for (let f = 0; f < minutes * 60 * 30; f++) {
  t += 1 / 30; air.update(1 / 30, t);
  for (const a of air.agents) { seen[a.phase] = (seen[a.phase] || 0) + 1; if (![a.x, a.y, a.z, a.hdg].every(Number.isFinite)) bad++; }
  if (f % (30 * 120) === 0) console.log(`t=${Math.round(t)}s`, air.list().map((a) => `${a.phase}`).join(' '));
}
console.log('phase frames', JSON.stringify(seen), 'NaN', bad, 'stats', JSON.stringify(air.stats), 'cpu ms/frame', ((performance.now() - t0) / (minutes * 1800)).toFixed(4));
