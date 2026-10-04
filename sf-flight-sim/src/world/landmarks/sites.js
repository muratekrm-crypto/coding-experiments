// Sites: City Hall, Ferry Building, Palace of Fine Arts, Alcatraz, Oracle Park, Chase Center,
// Fort Point. Footprints/positions from Overture (refData.SITES_REF); heights are published
// figures (City Hall dome 93.7 m with gilded lantern; Ferry Building clock tower 74.7 m; Palace of
// Fine Arts rotunda ≈ 49 m; Alcatraz lighthouse 26 m above ground; Fort Point ≈ 15 m).

import { Mesher, roundedRect, circleRing, ringArea } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { SITES_REF } from './refData.js';

const S = SITES_REF;
const deg = Math.PI / 180;

/** Mesher with origin at `site` and identity axes: write [x - site.x, y, z - site.z]. */
const localMesher = () => new Mesher();
/** Mesher rotated so local +x points along heading (deg), local +z to its right. */
function rotMesher(headingDeg) {
  const h = headingDeg * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  return new Mesher().setFrame([0, 0, 0], [ax, 0, az], [0, 1, 0], [-az, 0, ax]);
}
function rotXZ(headingDeg, x, z) {
  const h = headingDeg * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  return [x * ax - z * az, x * az + z * ax];
}
/** World footprint -> local (relative to site centre). */
const rel = (poly, site) => poly.map(([x, z]) => [x - site.x, z - site.z]);

function centroid(poly) {
  let x = 0, z = 0;
  for (const p of poly) {
    x += p[0];
    z += p[1];
  }
  return [x / poly.length, z / poly.length];
}

function scalePoly(poly, f, c = centroid(poly)) {
  return poly.map(([x, z]) => [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]);
}

/** Extrudes a footprint (local coords) from y0 to y1 with a flat roof. */
function extrude(m, poly, y0, y1) {
  m.prism(poly, y0, y1, 2);
}

/** Hipped roof over a footprint: top ring shrunk towards the centroid. */
function hipRoof(m, poly, y0, rise, shrink = 0.55) {
  const c = centroid(poly);
  const top = scalePoly(poly, shrink, c);
  m.loft([poly, top], [y0, y0 + rise], { smooth: false, capTop: true });
}

// ---------------------------------------------------------------------------------------------
// San Francisco City Hall

function* buildCityHall(kit) {
  const site = S.cityhall;
  const r = site.rect;
  const g = kit.ground(r.x, r.z, site.ground);
  const m = rotMesher(r.heading);
  const near = rotMesher(r.heading);
  const lights = new LightSet();
  const L = r.length / 2, W = r.width / 2; // ≈ 63.5 × 49
  const granite = 0xd2cec4;
  const H = 26.5;
  m.paint(granite, 0.8, 0, 0.35).glow(0.3, 0.26, 0.2, 0.35);
  // wings around two light courts + the central rotunda wing
  const cx0 = -L * 0.76, cx1 = -L * 0.32, cw = W * 0.62;
  m.box(-L, g - 2, -W, L, g + H, -cw); // long wing (one side)
  m.box(-L, g - 2, cw, L, g + H, W); // long wing (other side)
  m.box(-L, g - 2, -cw, cx0, g + H, cw); // end wings
  m.box(-cx0, g - 2, -cw, L, g + H, cw);
  m.box(cx1, g - 2, -cw, -cx1, g + H, cw); // central wing
  m.paint(0x8f8b83, 0.9, 0, 0.4).glow(0.05, 0.045, 0.04);
  m.box(cx0, g - 2, -cw, cx1, g + 10, cw); // court floors
  m.box(-cx1, g - 2, -cw, -cx0, g + 10, cw);
  // roof balustrade / attic storey + mansard on the end pavilions
  m.paint(granite, 0.8, 0, 0.35).glow(0.3, 0.26, 0.2);
  m.box(-L - 0.6, g + H, -W - 0.6, L + 0.6, g + H + 1.2, -W + 1.2);
  m.box(-L - 0.6, g + H, W - 1.2, L + 0.6, g + H + 1.2, W + 0.6);
  for (const sx of [-1, 1]) {
    m.box(sx > 0 ? L - 16 : -L, g + H, -W, sx > 0 ? L : -L + 16, g + H + 4.5, W);
  }
  // central porticos on both long facades (pediment + columns in the near tier)
  for (const sz of [-1, 1]) {
    const z0 = sz * W, z1 = sz * (W + 4.5);
    m.box(-21, g, Math.min(z0, z1), 21, g + 4, Math.max(z0, z1));
    m.box(-21, g + H - 5, Math.min(z0, z1), 21, g + H + 1, Math.max(z0, z1));
    // pediment (triangular prism)
    const zf = sz * (W + 4.5), zb = sz * W;
    const tri = (z) => [[-21, g + H + 1, z], [21, g + H + 1, z], [0, g + H + 8, z]];
    const F = tri(zf), B = tri(zb);
    if (sz > 0) m.tri(F[0], F[1], F[2]);
    else m.tri(F[1], F[0], F[2]);
    for (const [a, b] of [[0, 2], [2, 1]]) {
      if (sz > 0) m.quad(B[a], F[a], F[b], B[b]);
      else m.quad(F[a], B[a], B[b], F[b]);
    }
    near.paint(granite, 0.75, 0, 0.3).glow(0.5, 0.45, 0.36).thin(0);
    for (let i = 0; i < 6; i++) {
      const x = -17.5 + i * 7;
      near.lathe([[1.05, g + 4], [0.95, g + H - 5]], 10, x, sz * (W + 3.3));
    }
    // facade pilasters along the long wings
    for (let x = -L + 3; x <= L - 3; x += 6.2) {
      if (Math.abs(x) < 22) continue;
      near.box(x - 0.55, g + 6, sz * W - (sz > 0 ? 0 : 0.5), x + 0.55, g + H - 2, sz * W + (sz > 0 ? 0.5 : 0));
    }
  }
  yield;
  // dome: colonnaded drum, ribbed dome, gilded lantern (centre from the Overture dome parts)
  const [dx, dz] = [site.dome[0] - r.x, site.dome[1] - r.z];
  const h = r.heading * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  const lx = dx * ax + dz * az, lz = -dx * az + dz * ax; // local position of the dome centre
  m.paint(granite, 0.78, 0, 0.35).glow(0.48, 0.43, 0.34);
  m.lathe([[19.5, g + H], [19.5, g + H + 4], [17.2, g + H + 4], [17.2, g + 44], [18.2, g + 45.5], [18.2, g + 48], [16.2, g + 49.5]], 32, lx, lz);
  near.paint(granite, 0.75, 0, 0.3).glow(0.55, 0.48, 0.38);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    near.lathe([[0.85, g + H + 4], [0.75, g + 44]], 8, lx + Math.cos(a) * 18.3, lz + Math.sin(a) * 18.3);
  }
  // dome shell (lead-grey with gilded ribs)
  const prof = [];
  for (let i = 0; i <= 10; i++) {
    const t = (i / 10) * (Math.PI / 2) * 0.93;
    prof.push([16.2 * Math.cos(t), g + 49.5 + 27 * Math.sin(t)]);
  }
  m.paint(0x8e9a98, 0.42, 0.55, 0.3).glow(0.3, 0.32, 0.32);
  m.lathe(prof, 32, lx, lz);
  m.paint(0xc9a54c, 0.3, 1.0, 0.1).glow(0.9, 0.7, 0.25);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const pts = prof.map(([rr, y]) => [lx + Math.cos(a) * (rr + 0.15), y + 0.05, lz + Math.sin(a) * (rr + 0.15)]);
    m.thin(0.12).tube(pts, 0.25, 4);
  }
  m.thin(0);
  // lantern (gilded) + finial
  const yl = g + 49.5 + 27 * Math.sin((Math.PI / 2) * 0.93);
  m.paint(0xd4b25a, 0.28, 1.0, 0.05).glow(1.3, 1.0, 0.4);
  m.lathe([[3.6, yl], [3.6, yl + 6], [4.0, yl + 6.6], [2.4, yl + 9.5], [1.0, yl + 12.5], [0.35, g + 92.5], [0.6, g + 93.2], [0.05, g + 93.7]], 12, lx, lz);
  {
    const [wx, wz] = rotXZ(r.heading, lx, lz);
    lights.add(r.x + wx, g + 94.2, r.z + wz, LIGHT_COLORS.red, 1.4, LIGHT.OBSTRUCTION);
  }
  return { base: m, near, lights, origin: [r.x, 0, r.z] };
}

// ---------------------------------------------------------------------------------------------
// Ferry Building

function* buildFerry(kit) {
  const site = S.ferry;
  const r = site.rect;
  const g = kit.ground(r.x, r.z, Math.max(site.ground, 2.5));
  const m = rotMesher(r.heading);
  const near = rotMesher(r.heading);
  const lights = new LightSet();
  const stone = 0xd6ccb8;
  const L = r.length / 2, W = r.width / 2;
  // which long side faces the city (the Embarcadero)? the side towards -x world (south-west)
  const h = r.heading * deg;
  // nave with arcaded walls + pitched skylight roof
  m.paint(stone, 0.82, 0, 0.45).glow(0.17, 0.15, 0.11, 0.25);
  m.box(-L, g - 3, -W, L, g + 13.5, W);
  m.paint(0x6c6f6c, 0.6, 0.4, 0.3).glow(0.02, 0.02, 0.02);
  const ridge = [[-L, g + 13.5, -W + 6], [L, g + 13.5, -W + 6], [L, g + 19, 0], [-L, g + 19, 0]];
  m.quad(ridge[1], ridge[0], ridge[3], ridge[2]);
  m.quad([-L, g + 19, 0], [L, g + 19, 0], [L, g + 13.5, W - 6], [-L, g + 13.5, W - 6]);
  m.paint(stone, 0.82, 0, 0.45).glow(0.12, 0.1, 0.08);
  for (const sx of [-1, 1]) {
    m.tri([sx * L, g + 13.5, -W + 6], [sx * L, g + 19, 0], [sx * L, g + 13.5, W - 6]);
    m.tri([sx * L, g + 13.5, W - 6], [sx * L, g + 19, 0], [sx * L, g + 13.5, -W + 6]);
  }
  // arcade arches along both long facades (near): dark recessed bays between piers
  near.paint(0x4a4438, 0.9, 0, 0.3).glow(0.55, 0.42, 0.22);
  for (const sz of [-1, 1]) {
    for (let x = -L + 4; x < L - 4; x += 7.6) {
      near.box(x + 1.1, g + 1, sz * W - (sz > 0 ? 0.05 : -0.05) - 0.1, x + 6.5, g + 7.2, sz * W + (sz > 0 ? 0.1 : -0.1));
    }
  }
  yield;
  // clock tower (modelled after the Giralda) at the Overture tower position
  const [tx, tz] = [site.tower[0] - r.x, site.tower[1] - r.z];
  const ax = Math.sin(h), az = -Math.cos(h);
  const lx = tx * ax + tz * az, lz = -tx * az + tz * ax;
  const T = (half, y0, y1) => m.box(lx - half, g + y0, lz - half, lx + half, g + y1, lz + half);
  m.paint(stone, 0.8, 0, 0.45).glow(0.48, 0.38, 0.24);
  T(6.6, 0, 46);
  T(7.1, 46, 47.5);
  T(6.4, 47.5, 56.5);
  T(7.0, 56.5, 58);
  T(5.4, 58, 64.5);
  T(5.9, 64.5, 65.6);
  T(4.0, 65.6, 69.5);
  m.lathe([[3.2, g + 69.5], [3.0, g + 71.5], [1.8, g + 73.2], [0.6, g + 74.7], [0.15, g + 79]], 12, lx, lz);
  // clock faces on four sides (glow at night)
  m.paint(0xf2eedf, 0.5, 0, 0.1).glow(0, 0, 0, 3);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = [lx + nx * 6.45, g + 51.8, lz + nz * 6.45];
    const ring = [];
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const u = Math.cos(a) * 3.3, v = Math.sin(a) * 3.3;
      ring.push(nx ? [c[0], c[1] + v, c[2] + u * nx] : [c[0] - u * nz, c[1] + v, c[2]]);
    }
    for (let k = 0; k < 20; k++) m.tri(c, ring[(k + 1) % 20], ring[k]);
  }
  m.paint(0x1e1e1e, 0.6, 0.3, 0.1).glow(0, 0, 0);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = [lx + nx * 6.5, g + 51.8, lz + nz * 6.5];
    const hand = (len, ang, w) => {
      const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
      const p0 = nx ? [c[0], c[1], c[2]] : [c[0], c[1], c[2]];
      const p1 = nx ? [c[0], c[1] + dy, c[2] + dx * nx] : [c[0] - dx * nz, c[1] + dy, c[2]];
      near.paint(0x1e1e1e, 0.6, 0.3, 0.1).glow(0, 0, 0).beam(p0, p1, w, 0.08);
    };
    hand(2.2, 1.2, 0.25);
    hand(3.0, -0.6, 0.18);
  }
  // arched belfry openings (dark) on two levels
  m.paint(0x3c362d, 0.9, 0, 0.3).glow(0.35, 0.28, 0.16);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const [y0, y1, w, d] of [[59, 63.5, 1.6, 5.45], [66.2, 69, 1.2, 4.05]]) {
      for (const o of [-1.9, 1.9]) {
        const cx = lx + nx * d + (nz ? o : 0), cz = lz + nz * d + (nx ? o : 0);
        m.box(cx - (nx ? 0.06 : w / 2), g + y0, cz - (nz ? 0.06 : w / 2), cx + (nx ? 0.06 : w / 2), g + y1, cz + (nz ? 0.06 : w / 2));
      }
    }
  }
  const [wx, wz] = rotXZ(r.heading, lx, lz);
  lights.add(r.x + wx, g + 79.4, r.z + wz, LIGHT_COLORS.red, 1.3, LIGHT.OBSTRUCTION);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [ox, oz] = rotXZ(r.heading, lx + nx * 8, lz + nz * 8);
    lights.add(r.x + ox, g + 30, r.z + oz, LIGHT_COLORS.warm, 1.6, LIGHT.STEADY);
  }
  return { base: m, near, lights, origin: [r.x, 0, r.z] };
}

// ---------------------------------------------------------------------------------------------
// Palace of Fine Arts

const PALACE_COLONNADE = [[-6097, -20056], [-6111, -20089], [-6122, -20120], [-6130, -20190], [-6134, -20227], [-6130, -20264]];

function* buildPalace(kit) {
  const site = S.palace;
  const g = kit.ground(site.x, site.z, site.ground);
  const m = localMesher();
  const near = localMesher();
  const lights = new LightSet();
  const ochre = 0xc8a07a, dome = 0xc0784e;
  // rotunda: 8 piers with flower boxes, arches, octagonal drum, dome
  m.paint(ochre, 0.85, 0, 0.6).glow(0.6, 0.42, 0.26);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 23.5, z = Math.sin(a) * 23.5;
    m.prism(circleRing(x, z, 2.6, 8, a), g, g + 25, 2);
    m.boxC(x, g + 30.5, z, 5.6, 11, 5.6); // flower box atop the columns
    const b = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    m.beam([x, g + 23.5, z], [Math.cos(b) * 23.5, g + 23.5, Math.sin(b) * 23.5], 3, 3);
  }
  m.lathe([[21.5, g + 25], [21.5, g + 34], [20, g + 35.5]], 8, 0, 0, Math.PI / 8);
  m.paint(dome, 0.6, 0.1, 0.5).glow(0.55, 0.32, 0.18);
  const prof = [];
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8) * (Math.PI / 2) * 0.96;
    prof.push([20 * Math.cos(t), g + 35.5 + 13.5 * Math.sin(t)]);
  }
  m.lathe(prof, 24, 0, 0);
  m.paint(ochre, 0.85, 0, 0.6).glow(0.5, 0.36, 0.22);
  m.lathe([[2.2, g + 48.8], [1.2, g + 51]], 8, 0, 0);
  yield;
  // peristyle colonnades (double row) following the Overture colonnade parts
  const path = PALACE_COLONNADE.map(([x, z]) => [x - site.x, z - site.z]);
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    const tx = (bx - ax) / L, tz = (bz - az) / L;
    const nx = -tz, nz = tx;
    // skip the part that passes through the rotunda
    const midDist = Math.hypot((ax + bx) / 2, (az + bz) / 2);
    if (midDist < 20) continue;
    for (const off of [-3.2, 3.2]) {
      m.paint(ochre, 0.85, 0, 0.6).glow(0.42, 0.3, 0.18);
      m.beam([ax + nx * off, g + 15, az + nz * off], [bx + nx * off, g + 15, bz + nz * off], 2.2, 2.6);
      for (let s = 2; s < L - 1; s += 6.2) {
        const x = ax + tx * s + nx * off, z = az + tz * s + nz * off;
        if (Math.hypot(x, z) < 27) continue;
        near.paint(ochre, 0.85, 0, 0.6).glow(0.42, 0.3, 0.18).lathe([[0.9, g], [0.75, g + 13.7]], 8, x, z);
      }
    }
    m.paint(ochre, 0.85, 0, 0.6).glow(0.42, 0.3, 0.18);
    m.beam([ax, g + 17.3, az], [bx, g + 17.3, bz], 8.6, 2.2);
  }
  // corner flower boxes at the colonnade knees
  for (const p of [path[1], path[4]]) m.boxC(p[0], g + 21, p[1], 6, 6, 6);
  // exhibition hall behind (curved roof)
  const hall = rel(site.hall.footprint, site);
  m.paint(0xc6b59b, 0.85, 0, 0.5).glow(0.08, 0.07, 0.05, 0.1);
  extrude(m, hall, g - 1, g + 15);
  m.paint(0x8f8378, 0.8, 0.1, 0.5).glow(0.02, 0.02, 0.02);
  hipRoof(m, hall, g + 15, 5, 0.7);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    lights.add(site.x + Math.cos(a) * 30, g + 2, site.z + Math.sin(a) * 30, LIGHT_COLORS.warm, 1.4, LIGHT.STEADY);
  }
  return { base: m, near, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Alcatraz

const ALCATRAZ_H = {
  'Main Prison': 14, 'Dining Hall': 11, 'Administration Block': 12, 'New Industries Building': 9,
  'Building 64': 13, 'Model Industries Building': 8, Powerhouse: 10, Quartermaster: 8,
  "Warden's House": 7, "Post Exchange & Officers' Club": 5, 'Sally Port': 8, 'Electric Shop': 6,
};

function* buildAlcatraz(kit) {
  const A = S.alcatraz;
  const c = A['Main Prison'];
  const site = { x: c.x, z: c.z };
  const m = localMesher();
  const lights = new LightSet();
  const ground = (x, z, fb) => kit.ground(x, z, fb);
  for (const [name, h] of Object.entries(ALCATRAZ_H)) {
    const b = A[name];
    if (!b) continue;
    const poly = rel(b.footprint, site);
    // base on the LOWEST ground under the footprint so the building never floats on the slope
    let g = Infinity;
    for (const [x, z] of b.footprint) g = Math.min(g, ground(x, z, b.ground));
    g = Math.min(g, ground(b.x, b.z, b.ground));
    const ruin = name.includes('Warden') || name.includes('Officers');
    m.paint(ruin ? 0x9c8f7c : 0xd8cfbd, 0.9, 0, 0.9).glow(0.05, 0.045, 0.035, ruin ? 0 : 0.18);
    const top = ground(b.x, b.z, b.ground) + h;
    extrude(m, poly, g - 2, top);
    if (!ruin && (name === 'Main Prison' || name === 'Building 64' || name === 'Dining Hall')) {
      m.paint(0x7c7468, 0.85, 0.1, 0.6).glow(0.01, 0.01, 0.01);
      hipRoof(m, poly, top, 2.2, 0.82);
    }
    yield;
  }
  // powerhouse smokestack
  {
    const b = A.Powerhouse;
    const g = ground(b.x, b.z, b.ground);
    m.paint(0xb7ad9c, 0.9, 0, 0.8).glow(0.02, 0.02, 0.02);
    m.lathe([[2.4, g], [1.9, g + 32], [2.1, g + 33]], 10, b.x - site.x + 8, b.z - site.z);
  }
  // water tower: tank on steel legs
  {
    const b = A['Water Tower'];
    const g = ground(b.x, b.z, b.ground);
    const x = b.x - site.x, z = b.z - site.z;
    m.paint(0xe4ddcf, 0.8, 0.2, 0.7).glow(0.03, 0.03, 0.03);
    m.lathe([[6.2, g + 17], [6.2, g + 26.5], [4.5, g + 28.5], [0.4, g + 29.5]], 16, x, z);
    m.paint(0x8a8178, 0.7, 0.4, 0.8).thin(0.3);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      m.beam([x + Math.cos(a) * 6.6, g - 1, z + Math.sin(a) * 6.6], [x + Math.cos(a) * 5.4, g + 17.2, z + Math.sin(a) * 5.4], 0.6, 0.6);
    }
    m.thin(0);
  }
  // lighthouse (white tower + lantern) next to the cellhouse
  {
    const b = A['Alcatraz Island Lighthouse'];
    const g = ground(b.x, b.z, b.ground);
    const x = b.x - site.x, z = b.z - site.z;
    m.paint(0xf1eee6, 0.7, 0, 0.3).glow(0.15, 0.15, 0.14);
    m.lathe([[3.0, g - 1], [2.3, g + 21], [3.0, g + 21.5], [3.0, g + 22.2]], 8, x, z);
    m.paint(0x2c3034, 0.3, 0.7, 0.2).glow(0.6, 0.55, 0.4);
    m.lathe([[1.6, g + 22.2], [1.6, g + 25], [1.0, g + 25.8], [0.1, g + 26.6]], 8, x, z);
    lights.add(b.x, g + 23.6, b.z, LIGHT_COLORS.white, 4.5, LIGHT.STROBE, 5, 0);
    lights.add(b.x, g + 27, b.z, LIGHT_COLORS.red, 1.2, LIGHT.OBSTRUCTION);
  }
  // a few dock / path lights
  for (const name of ['Building 64', 'Main Prison', 'New Industries Building']) {
    const b = A[name];
    lights.add(b.x, ground(b.x, b.z, b.ground) + ALCATRAZ_H[name] + 1, b.z, LIGHT_COLORS.sodium, 1.2, LIGHT.STEADY);
  }
  return { base: m, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Oracle Park

/** Ray (from c, direction a) to polygon distance (first hit), or null. */
function rayPoly(c, a, poly) {
  const dx = Math.cos(a), dz = Math.sin(a);
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const ex = q[0] - p[0], ez = q[1] - p[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p[0] - c[0]) * ez - (p[1] - c[1]) * ex) / den;
    const u = ((p[0] - c[0]) * dz - (p[1] - c[1]) * dx) / den;
    if (t > 0 && u >= 0 && u <= 1 && (best === null || t > best)) best = t;
  }
  return best;
}

function* buildOracle(kit) {
  const site = S.oracle;
  const g = kit.ground(site.x, site.z, Math.max(site.ground, 2));
  const m = localMesher();
  const lights = new LightSet();
  const fp = rel(site.footprint, site);
  // home plate: westmost footprint corner, 28 m inside; centre field towards ~ +x (east)
  let home = fp[0];
  for (const p of fp) if (p[0] - p[1] * 0.25 < home[0] - home[1] * 0.25) home = p;
  const cfDir = 98 * deg; // heading of centre field (deg true)
  const cf = [Math.sin(cfDir), -Math.cos(cfDir)];
  const hp = [home[0] + cf[0] * 30, home[1] + cf[1] * 30];
  const fc = [hp[0] + cf[0] * 55, hp[1] + cf[1] * 55]; // field centre (stands are built around it)
  const fieldR = (ang) => {
    // fan: 0 at the foul lines' outside, out to the fence; behind home a short apron
    const rel = Math.atan2(Math.sin(ang - Math.atan2(cf[1], cf[0])), Math.cos(ang - Math.atan2(cf[1], cf[0])));
    const a = Math.abs(rel);
    return a < (50 * Math.PI) / 180 ? 64 - 8 * (a / 0.87) : a < (110 * Math.PI) / 180 ? 56 - 16 * ((a - 0.87) / 1.05) : 36;
  };
  const N = 48;
  const inner = [], outer = [], hgt = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    const ro = rayPoly(fc, a, fp) ?? 80;
    const ri = Math.min(fieldR(a), ro - 8);
    inner.push([fc[0] + Math.cos(a) * ri, fc[1] + Math.sin(a) * ri]);
    outer.push([fc[0] + Math.cos(a) * ro, fc[1] + Math.sin(a) * ro]);
    const rel = Math.abs(Math.atan2(Math.sin(a - Math.atan2(cf[1], cf[0])), Math.cos(a - Math.atan2(cf[1], cf[0]))));
    hgt.push(rel < 0.9 ? 9 : rel < 1.4 ? 9 + (rel - 0.9) * 36 : 27);
  }
  // outer brick wall
  m.paint(0x8e4f3b, 0.9, 0, 0.6).glow(0.05, 0.03, 0.02, 0.15);
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    const a = outer[k], b = outer[j];
    m.quad([a[0], g - 1, a[1]], [a[0], g + hgt[k], a[1]], [b[0], g + hgt[j], b[1]], [b[0], g - 1, b[1]]);
  }
  // seating bowl (dark green-blue seats) from the wall top down to the field
  m.paint(0x2e4d3f, 0.8, 0.05, 0.4).glow(0.03, 0.04, 0.03);
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    const ia = inner[k], ib = inner[j], oa = outer[k], ob = outer[j];
    m.quad([ia[0], g + 2.5, ia[1]], [ib[0], g + 2.5, ib[1]], [ob[0], g + hgt[j], ob[1]], [oa[0], g + hgt[k], oa[1]]);
  }
  // field: grass + infield dirt + basepaths
  m.paint(0x3f7a35, 0.95, 0, 0.1).glow(0.05, 0.12, 0.04);
  m.capEar(inner, g + 0.6, true);
  m.paint(0xa66f45, 0.95, 0, 0.1).glow(0.04, 0.03, 0.02);
  const ang0 = Math.atan2(cf[1], cf[0]);
  const P = (r, da) => [hp[0] + Math.cos(ang0 + da) * r, hp[1] + Math.sin(ang0 + da) * r];
  const infield = [P(-5, 0), P(30, -Math.PI / 4 - 0.1), P(42, 0), P(30, Math.PI / 4 + 0.1)];
  m.capEar(infield, g + 0.65, true);
  m.paint(0x3f7a35, 0.95, 0, 0.1).glow(0.05, 0.12, 0.04);
  const grassIn = [P(8, 0), P(24, -Math.PI / 4), P(33, 0), P(24, Math.PI / 4)];
  m.capEar(grassIn, g + 0.7, true);
  yield;
  // light towers on the grandstand rim + the Coca-Cola bottle and glove beyond left field
  m.paint(0x3a4a50, 0.6, 0.5, 0.4).glow(0, 0, 0).thin(0.4);
  for (const da of [-1.55, -1.95, -2.35, 2.35, 1.95, 1.55]) {
    const a = ang0 + Math.PI + (da > 0 ? Math.PI - da : -Math.PI - da);
    const ro = rayPoly(fc, a, fp) ?? 80;
    const p = [fc[0] + Math.cos(a) * (ro - 4), fc[1] + Math.sin(a) * (ro - 4)];
    m.beam([p[0], g + 20, p[1]], [p[0], g + 52, p[1]], 1.2, 1.2);
    m.thin(0).paint(0xe8e8e0, 0.5, 0.2, 0.2).glow(1.4, 1.4, 1.3);
    m.boxC(p[0], g + 54, p[1], 9, 4, 1.2);
    lights.add(site.x + p[0], g + 54, site.z + p[1], LIGHT_COLORS.white, 4.0, LIGHT.STEADY);
    m.paint(0x3a4a50, 0.6, 0.5, 0.4).glow(0, 0, 0).thin(0.4);
  }
  m.thin(0);
  {
    const lf = ang0 - 0.62;
    const ro = rayPoly(fc, lf, fp) ?? 80;
    const p = [fc[0] + Math.cos(lf) * (ro - 14), fc[1] + Math.sin(lf) * (ro - 14)];
    m.paint(0x7a2a1c, 0.25, 0.1, 0.1).glow(0.4, 0.05, 0.03);
    m.lathe([[3.2, g + 8], [3.4, g + 14], [2.4, g + 20], [1.3, g + 25], [1.3, g + 28], [1.45, g + 28.6]], 12, p[0], p[1]);
    m.paint(0x8c5a2b, 0.8, 0, 0.3).glow(0.05, 0.03, 0.01);
    m.lathe([[0.2, g + 8], [4.6, g + 10], [5.2, g + 14], [3.6, g + 18], [0.2, g + 19]], 10, p[0] + cf[1] * 14, p[1] - cf[0] * 14);
  }
  return { base: m, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Chase Center

function* buildChase(kit) {
  const site = S.chase;
  const g = kit.ground(site.x, site.z, Math.max(site.ground, 2));
  const m = localMesher();
  const lights = new LightSet();
  const fp = rel(site.footprint, site);
  const c = centroid(fp);
  // dark glass base, white panelled bowl, softly domed roof
  m.paint(0x3c4650, 0.15, 0.6, 0.05).glow(0.5, 0.42, 0.3);
  m.loft([fp, scalePoly(fp, 0.985, c)], [g - 1, g + 8], { smooth: true, capTop: false });
  m.paint(0xe7e8e6, 0.35, 0.3, 0.2).glow(0.15, 0.16, 0.18, 0.08);
  m.loft([scalePoly(fp, 0.985, c), fp, scalePoly(fp, 0.97, c)], [g + 8, g + 24, g + 33], { smooth: true, capTop: false });
  // glazed bands wrapping the bowl (the arena's horizontal "ribbons")
  m.paint(0x58636c, 0.12, 0.6, 0.05).glow(0.35, 0.3, 0.22);
  for (const [y0, y1, f] of [[g + 13, g + 14.6, 1.004], [g + 19, g + 20.4, 1.006], [g + 27.5, g + 28.6, 0.994]]) {
    m.loft([scalePoly(fp, f, c), scalePoly(fp, f, c)], [y0, y1], { smooth: true, capTop: false });
  }
  m.paint(0xcfd2d2, 0.5, 0.2, 0.3).glow(0.03, 0.03, 0.03);
  m.loft([scalePoly(fp, 0.97, c), scalePoly(fp, 0.82, c), scalePoly(fp, 0.55, c)], [g + 33, g + 36.5, g + 38.1], { smooth: true, capTop: true });
  for (let k = 0; k < fp.length; k += 4) lights.add(site.x + fp[k][0], g + 4, site.z + fp[k][1], LIGHT_COLORS.cool, 1.6, LIGHT.STEADY);
  return { base: m, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Fort Point

function* buildFortPoint(kit) {
  const site = S.fortpoint;
  const g = Math.max(kit.ground(site.x, site.z, site.ground), 2.5);
  const m = localMesher();
  const near = localMesher();
  const lights = new LightSet();
  const fp = rel(site.footprint, site);
  const c = centroid(fp);
  const inner = scalePoly(fp, 0.62, c);
  const brick = 0x84503f;
  m.paint(0x9a9183, 0.9, 0, 0.8).glow(0.03, 0.03, 0.03);
  extrude(m, fp, g - 3, g + 1.5); // granite base
  m.paint(brick, 0.9, 0, 0.8).glow(0.3, 0.14, 0.08, 0.04);
  m.loft([fp, fp], [g + 1.5, g + 14], { smooth: false, capTop: false });
  m.loft([inner, inner].map((r) => r.slice().reverse()), [g + 1.5, g + 14], { smooth: false, capTop: false });
  // granite string courses between the three casemate tiers
  m.paint(0xa49a8a, 0.9, 0, 0.7).glow(0.05, 0.05, 0.045);
  for (const y of [5.4, 9.6]) m.loft([scalePoly(fp, 1.006, c), scalePoly(fp, 1.006, c)], [g + y, g + y + 0.5], { smooth: false, capTop: false });
  // barbette roof (between outer and inner rings) + parapet
  m.paint(0x7f7468, 0.9, 0, 0.8).glow(0.02, 0.02, 0.02);
  for (let i = 0; i < fp.length; i++) {
    const j = (i + 1) % fp.length;
    m.quad([fp[i][0], g + 14, fp[i][1]], [fp[j][0], g + 14, fp[j][1]], [inner[j][0], g + 14, inner[j][1]], [inner[i][0], g + 14, inner[i][1]]);
  }
  const par = scalePoly(fp, 0.97, c);
  m.paint(brick, 0.9, 0, 0.8).glow(0.3, 0.14, 0.08);
  m.loft([fp, fp], [g + 14, g + 15.4], { smooth: false, capTop: false });
  m.loft([par, par].map((r) => r.slice().reverse()), [g + 14, g + 15.4], { smooth: false, capTop: false });
  m.paint(0x6f6a60, 0.95, 0, 0.6).glow(0.01, 0.01, 0.01);
  m.capEar(inner, g + 0.4, true); // parade ground
  // casemate openings: three tiers of dark arched embrasures on every outer wall (near tier)
  near.paint(0x2a1f1a, 0.95, 0, 0.2).glow(0.06, 0.04, 0.02);
  const sgn = Math.sign(ringArea(fp)) || 1;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i], b = fp[(i + 1) % fp.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 6) continue;
    const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    const nx = tz * sgn, nz = -tx * sgn; // outward normal
    const n = Math.floor((L - 2) / 4.6);
    for (let k = 0; k < n; k++) {
      const d = (L - (n - 1) * 4.6) / 2 + k * 4.6;
      for (const y of [2.4, 6.4, 10.6]) {
        const px = a[0] + tx * d + nx * 0.06, pz = a[1] + tz * d + nz * 0.06;
        const P = (u, v) => [px + tx * u, g + y + v, pz + tz * u];
        const U = sgn > 0 ? -0.7 : 0.7; // keep the faces pointing out of the wall
        near.quad(P(-U, 0), P(U, 0), P(U, 2.0), P(-U, 2.0));
        near.tri(P(-U, 2.0), P(U, 2.0), P(0, 2.6));
      }
    }
  }
  // the small lighthouse on the roof
  const lx = -8678 - site.x, lz = -21004 - site.z;
  m.paint(0x3b3f3c, 0.5, 0.6, 0.4).glow(0.2, 0.18, 0.1);
  m.lathe([[1.2, g + 14], [0.9, g + 20], [1.3, g + 20.4], [1.0, g + 22], [0.15, g + 23]], 8, lx, lz);
  lights.add(-8678, g + 21, -21004, LIGHT_COLORS.warm, 1.6, LIGHT.STEADY);
  return { base: m, near, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// collision helpers

function footprintObstacles(set, site, polyWorld, y0, y1) {
  // OBB of the minimum rectangle (cheap, conservative)
  const r = site.rect;
  const h = r.heading * deg;
  set.obb(r.x, (y0 + y1) / 2, r.z, r.length / 2, (y1 - y0) / 2, r.width / 2, Math.sin(h), -Math.cos(h));
  void polyWorld;
  return set;
}

export const SITE_DEFS = [
  {
    id: 'city-hall',
    name: { tr: 'San Francisco Belediye Binası', en: 'San Francisco City Hall' },
    label: 'San Francisco City Hall',
    kind: 'building',
    x: S.cityhall.dome[0],
    z: S.cityhall.dome[1],
    groundY: S.cityhall.ground,
    height: 93.7,
    radius: 70,
    lod: { near: 900, mid: 4000, max: 30000 },
    build: buildCityHall,
    obstacles: (set, kit) => {
      const g = kit.ground(S.cityhall.rect.x, S.cityhall.rect.z, S.cityhall.ground);
      footprintObstacles(set, S.cityhall, null, g - 2, g + 30);
      set.cyl(S.cityhall.dome[0], S.cityhall.dome[1], 19.5, g + 25, g + 64);
      set.cyl(S.cityhall.dome[0], S.cityhall.dome[1], 9, g + 64, g + 80);
      set.cyl(S.cityhall.dome[0], S.cityhall.dome[1], 3, g + 80, g + 94);
      return set;
    },
  },
  {
    id: 'ferry-building',
    name: { tr: 'Ferry Building', en: 'Ferry Building' },
    label: 'Ferry Building',
    kind: 'building',
    x: S.ferry.tower[0],
    z: S.ferry.tower[1],
    groundY: Math.max(S.ferry.ground, 2.5),
    height: 74.7,
    radius: 105,
    lod: { near: 900, mid: 4000, max: 30000 },
    build: buildFerry,
    obstacles: (set, kit) => {
      const g = kit.ground(S.ferry.rect.x, S.ferry.rect.z, Math.max(S.ferry.ground, 2.5));
      footprintObstacles(set, S.ferry, null, g - 3, g + 19);
      set.obb(S.ferry.tower[0], g + 37, S.ferry.tower[1], 7, 37, 7, 1, 0);
      set.capsule(S.ferry.tower[0], g + 74, S.ferry.tower[1], S.ferry.tower[0], g + 79, S.ferry.tower[1], 1);
      return set;
    },
  },
  {
    id: 'palace-of-fine-arts',
    name: { tr: 'Güzel Sanatlar Sarayı', en: 'Palace of Fine Arts' },
    label: 'Palace of Fine Arts',
    kind: 'building',
    x: S.palace.x,
    z: S.palace.z,
    groundY: S.palace.ground,
    height: 49,
    radius: 140,
    lod: { near: 800, mid: 3500, max: 25000 },
    build: buildPalace,
    obstacles: (set, kit) => {
      const g = kit.ground(S.palace.x, S.palace.z, S.palace.ground);
      set.cyl(S.palace.x, S.palace.z, 26, g - 1, g + 36);
      set.cyl(S.palace.x, S.palace.z, 21, g + 36, g + 51);
      for (let i = 0; i < PALACE_COLONNADE.length - 1; i++) {
        const [ax, az] = PALACE_COLONNADE[i], [bx, bz] = PALACE_COLONNADE[i + 1];
        set.obbAlong(ax, az, bx, bz, 5, g - 1, g + 19);
      }
      footprintObstacles(set, S.palace.hall, null, g - 1, g + 20);
      return set;
    },
  },
  {
    id: 'alcatraz',
    name: { tr: 'Alcatraz Adası', en: 'Alcatraz Island' },
    label: 'Alcatraz',
    kind: 'site',
    x: S.alcatraz['Main Prison'].x,
    z: S.alcatraz['Main Prison'].z,
    groundY: S.alcatraz['Main Prison'].ground,
    height: 30,
    radius: 260,
    lod: { near: 900, mid: 4000, max: 40000 },
    build: buildAlcatraz,
    obstacles: (set, kit) => {
      for (const [name, h] of Object.entries(ALCATRAZ_H)) {
        const b = S.alcatraz[name];
        if (!b) continue;
        const g = kit.ground(b.x, b.z, b.ground);
        footprintObstacles(set, b, null, g - 12, g + h);
      }
      const L = S.alcatraz['Alcatraz Island Lighthouse'];
      const gl = kit.ground(L.x, L.z, L.ground);
      set.cyl(L.x, L.z, 3, gl - 1, gl + 27);
      const W = S.alcatraz['Water Tower'];
      const gw = kit.ground(W.x, W.z, W.ground);
      set.cyl(W.x, W.z, 6.8, gw - 1, gw + 29.5);
      return set;
    },
  },
  {
    id: 'oracle-park',
    name: { tr: 'Oracle Park', en: 'Oracle Park' },
    label: 'Oracle Park',
    kind: 'stadium',
    x: S.oracle.x,
    z: S.oracle.z,
    groundY: Math.max(S.oracle.ground, 2),
    height: 56,
    radius: 150,
    lod: { near: 900, mid: 4000, max: 30000 },
    build: buildOracle,
    obstacles: (set, kit) => {
      // grandstand ring (the field itself stays open)
      const g = kit.ground(S.oracle.x, S.oracle.z, Math.max(S.oracle.ground, 2));
      const fp = S.oracle.footprint;
      for (let i = 0; i < fp.length; i++) {
        const a = fp[i], b = fp[(i + 1) % fp.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1) continue;
        set.obbAlong(a[0], a[1], b[0], b[1], 14, g - 1, g + 27);
      }
      return set;
    },
  },
  {
    id: 'chase-center',
    name: { tr: 'Chase Center', en: 'Chase Center' },
    label: 'Chase Center',
    kind: 'stadium',
    x: S.chase.x,
    z: S.chase.z,
    groundY: Math.max(S.chase.ground, 2),
    height: 38.1,
    radius: 80,
    lod: { near: 800, mid: 3500, max: 25000 },
    build: buildChase,
    obstacles: (set, kit) => {
      const g = kit.ground(S.chase.x, S.chase.z, Math.max(S.chase.ground, 2));
      set.cyl(S.chase.x, S.chase.z, 76, g - 1, g + 38.1);
      return set;
    },
  },
  {
    id: 'fort-point',
    name: { tr: 'Fort Point', en: 'Fort Point' },
    label: 'Fort Point',
    kind: 'site',
    x: S.fortpoint.x,
    z: S.fortpoint.z,
    groundY: Math.max(S.fortpoint.ground, 2.5),
    height: 15.4,
    radius: 50,
    lod: { near: 700, mid: 3000, max: 20000 },
    build: buildFortPoint,
    obstacles: (set, kit) => {
      const g = Math.max(kit.ground(S.fortpoint.x, S.fortpoint.z, S.fortpoint.ground), 2.5);
      return footprintObstacles(set, S.fortpoint, null, g - 3, g + 15.4);
    },
  },
];

void roundedRect;
void ringArea;
