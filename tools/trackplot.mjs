// Renders a top-down map + cross-sections of the track to an SVG, then a PNG via headless Chromium.
//   node tools/trackplot.mjs [out.png]
import { getTrack } from '../src/sim/track.js';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const out = resolve(process.argv[2] || '.scratch/trackplot.png');
const t = getTrack();
const W = 1500, H = 900, sc = 0.80, ox = W / 2, oy = 300;
const X = (x) => ox + x * sc, Y = (z) => oy + z * sc;
const P = {};
const poly = (e1, e2, step = 6) => { const a = [], b = []; for (let s = 0; s <= t.length; s += step) { t.pointAt(s, e1, P); a.push([X(P.x), Y(P.z)]); } for (let s = t.length; s >= 0; s -= step) { t.pointAt(s, e2, P); b.push([X(P.x), Y(P.z)]); } return [...a, ...b].map((p) => p.join(',')).join(' '); };
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" style="background:#1d3a24;font-family:sans-serif">`;
// infield apron, racing surface (colour by banking), outer wall
const c = {};
for (let s = 0; s < t.length; s += 8) { // banking-coloured ribbon
  t.sampleAt(s, c); const deg = c.bank * 180 / Math.PI; const col = `hsl(${220 - deg * 9},55%,${38 + deg}%)`;
  t.pointAt(s, c.E, P); const a1 = [X(P.x), Y(P.z)]; t.pointAt(s, -c.E, P); const a2 = [X(P.x), Y(P.z)];
  t.pointAt(s + 8.5, -t.sampleAt(s + 8.5, {}).E, P); const b2 = [X(P.x), Y(P.z)]; t.pointAt(s + 8.5, t.sampleAt(s + 8.5, {}).E, P); const b1 = [X(P.x), Y(P.z)];
  svg += `<polygon points="${[a1, a2, b2, b1].map((p) => p.join(',')).join(' ')}" fill="${col}" stroke="${col}" stroke-width="0.6"/>`;
}
svg += `<polyline fill="none" stroke="#9aa" stroke-width="1" points="${(() => { const a = []; for (let s = 0; s <= t.length; s += 6) { const cc = t.sampleAt(s, {}); t.pointAt(s, cc.E + cc.A, P); a.push(X(P.x) + ',' + Y(P.z)); } return a.join(' '); })()}"/>`;
svg += `<polyline fill="none" stroke="#fff" stroke-width="2" points="${(() => { const a = []; for (let s = 0; s <= t.length; s += 6) { const cc = t.sampleAt(s, {}); t.pointAt(s, -cc.E - 1, P); a.push(X(P.x) + ',' + Y(P.z)); } return a.join(' '); })()}"/>`;
// pit wall + lane
const pw = []; for (let r = t.pit.wallStartS; r <= t.pit.wallEndS; r += 4) { const cc = t.sampleAt(r, {}); t.pointAt(r, cc.E + cc.A + t.pit.wallGap, P); pw.push(X(P.x) + ',' + Y(P.z)); }
svg += `<polyline fill="none" stroke="#ff0" stroke-width="2" points="${pw.join(' ')}"/>`;
for (const st of t.pit.stallsList) { const o = t.stall(st.index, {}); svg += `<circle cx="${X(o.x)}" cy="${Y(o.z)}" r="1.6" fill="#f60"/>`; }
// start/finish
t.pointAt(0, 14, P); const sa = [X(P.x), Y(P.z)]; t.pointAt(0, -14, P); svg += `<line x1="${sa[0]}" y1="${sa[1]}" x2="${X(P.x)}" y2="${Y(P.z)}" stroke="#fff" stroke-width="4" stroke-dasharray="3 3"/>`;
for (let s = 0; s < t.length; s += 500) { t.pointAt(s, 0, P); svg += `<text x="${X(P.x) + 8}" y="${Y(P.z) + 14}" fill="#fff" font-size="12">${s}m</text>`; }
svg += `<text x="30" y="40" fill="#fff" font-size="22">LAIS — ${t.length.toFixed(0)} m (${(t.length / 1609.344).toFixed(2)} mi), front ${t.layout.frontLength} m, back ${t.layout.backLength.toFixed(0)} m, R ${t.layout.arcRadius.toFixed(0)} m</text>`;
svg += `<text x="30" y="64" fill="#cde" font-size="14">colour = banking (blue low → red high). yellow = pit wall, orange dots = pit stalls, white dash = start/finish. CCW (left turns). x east →, z south ↓</text>`;
// cross sections
const secs = [[0, 'S/F (front 9°)'], [900, 'Turn 1-2 (17°)'], [2000, 'Back straight (5°)']];
secs.forEach(([s, label], k) => {
  const bx = 60 + k * 480, by = 760, ps = 7;
  svg += `<text x="${bx}" y="${by - 120}" fill="#fff" font-size="14">${label}</text>`;
  const pts = []; for (let e = -26; e <= 45; e += 0.5) { t.pointAt(s, -e, P); /* flip so left(infield) is on the right? keep outer on left */ const y = t.heightAt(s, e); pts.push(`${bx + (-e + 26) * ps},${by - y * ps * 2}`); }
  svg += `<polyline fill="none" stroke="#fc3" stroke-width="2" points="${pts.join(' ')}"/>`;
  const cc = t.sampleAt(s, {}); const wy = t.heightAt(s, -cc.E);
  svg += `<rect x="${bx + (cc.E - 0.25 + 0) * ps - cc.E * ps + 26 * ps - cc.E * ps + cc.E * ps - 26 * ps + cc.E * ps}" y="${by - (wy + 1.15) * ps * 2}" width="${0.5 * ps}" height="${1.15 * ps * 2}" fill="#ddd"/>`;
  svg += `<text x="${bx}" y="${by + 22}" fill="#9ab" font-size="12">outer wall ← … → infield   (vertical ×2)</text>`;
});
svg += '</svg>';
mkdirSync(dirname(out), { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', headless: true });
const pg = await b.newPage({ viewport: { width: W, height: H } });
await pg.setContent(`<body style="margin:0">${svg}</body>`);
await pg.screenshot({ path: out });
await b.close();
console.log('wrote', out);
