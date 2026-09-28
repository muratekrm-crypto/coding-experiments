// Build step (run once): extracts land outlines from the world-atlas npm package (Natural Earth, public domain)
// into data/geo/. Usage: npm install world-atlas@2.0.2 topojson-client@3.1.0 in a scratch folder, then run this there.
// Extract land outlines for the regions the films need, simplified, as [lon, lat] polylines.
import fs from "node:fs";
import { feature } from "topojson-client";
const out = "/home/user/coding-experiments/great-war/data/geo/";
function rings(topo, obj) {
  const f = feature(topo, topo.objects[obj]);
  const res = [];
  const add = (poly) => { for (const ring of poly) res.push(ring); };
  for (const ft of f.features || [f]) {
    const g = ft.geometry;
    if (g.type === "Polygon") add(g.coordinates);
    else if (g.type === "MultiPolygon") for (const p of g.coordinates) add(p);
  }
  return res;
}
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(pts[i][0] - x1, pts[i][1] - y1) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function clipBox(ring, bx) { const [x0, y0, x1, y1] = bx;
  // keep rings that touch the box (cheap; the renderer clips)
  return ring.some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
}
// Sutherland–Hodgman clip of a closed ring to an axis-aligned box.
function clipRing(ring, [x0, y0, x1, y1]) {
  const edges = [[(p) => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [(p) => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [(p) => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [(p) => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  let out = ring.slice(0, -1);
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      const ia = inside(a), ib = inside(b);
      if (ia && ib) out.push(b); else if (ia && !ib) out.push(cut(a, b)); else if (!ia && ib) { out.push(cut(a, b)); out.push(b); }
    }
    if (!out.length) return [];
  }
  out.push(out[0]);
  return out;
}
function write(name, src, obj, box, tol, minPts = 4) {
  const topo = JSON.parse(fs.readFileSync(src, "utf8"));
  const rs = rings(topo, obj).filter((r) => clipBox(r, box)).map((r) => clipRing(r, box)).filter((r) => r.length >= minPts).map((r) => dp(r, tol)).filter((r) => r.length >= minPts);
  const q = rs.map((r) => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]));
  fs.writeFileSync(out + name, JSON.stringify({ source: "Natural Earth (public domain) via world-atlas 2.0.2 (ISC)", box, rings: q }));
  console.log(name, q.length, "rings", q.reduce((a, r) => a + r.length, 0), "points", fs.statSync(out + name).size, "bytes");
}
write("land-europe.json", "node_modules/world-atlas/land-50m.json", "land", [-25, 5, 75, 72], 0.02);
write("land-straits.json", "node_modules/world-atlas/land-10m.json", "land", [25.0, 39.4, 30.0, 41.6], 0.0015, 5);
write("land-world.json", "node_modules/world-atlas/land-110m.json", "land", [-100, -5, 80, 75], 0.05);
