// Mock "Golden Gate" terrain for env tests and sandbox/env.html (never used by the real app):
// open Pacific to the west, a strait between two headlands (Marin-like ridge to the north with a
// 780 m "Mt Tam", SF-like hills to the south with a 280 m "Twin Peaks" and 400 m "San Bruno"),
// a shallow Bay to the east and East Bay hills beyond. Same local frame as src/core/geo.js.

const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const bump = (x, z, cx, cz, r, h) => {
  const d2 = ((x - cx) * (x - cx) + (z - cz) * (z - cz)) / (r * r);
  return h * Math.exp(-d2);
};
function hash(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Height (m MSL; negative = seabed) of the mock coast at local (x, z). */
export function mockHeight(x, z) {
  const rough = (vnoise(x / 900, z / 900) - 0.5) * 40 + (vnoise(x / 260, z / 260) - 0.5) * 12;
  // --- masks
  const marin = smooth(-23000, -23600, z) * smooth(-16500, -15500, x) * (1 - smooth(-5500, -4500, x));
  const sf = smooth(-21300, -20700, z) * smooth(-11900, -11100, x) * (1 - smooth(-4400, -3600, x));
  const east = smooth(11000, 13000, x);
  const land = Math.max(marin, sf, east);
  // --- land shapes
  let hl = 0;
  if (marin > 0) {
    hl = Math.max(hl, marin * (90 + bump(x, z, -10500, -26500, 3200, 230) + bump(x, z, -13000, -33500, 3500, 690) + rough));
  }
  if (sf > 0) {
    hl = Math.max(
      hl,
      sf * (18 + smooth(-11700, -9000, x) * 40 + bump(x, z, -9000, -17200, 1300, 230) + bump(x, z, -6200, -8200, 1800, 360) + rough * 0.8),
    );
  }
  if (east > 0) hl = Math.max(hl, east * (10 + smooth(14000, 19000, x) * 380 + rough));
  // --- sea floor: deep Pacific, deep strait channel, shallow Bay
  const ocean = x < -12000 ? -30 - smooth(-12000, -40000, x) * 60 : -9;
  const strait = bump(0, z, 0, -22100, 900, 1) * smooth(-4000, -9000, x) * -90;
  const sea = ocean + strait + (vnoise(x / 3000, z / 3000) - 0.5) * 6;
  return land > 0.5 ? Math.max(hl, 1.5) * smooth(0.5, 0.75, land) + sea * (1 - smooth(0.5, 0.75, land)) : sea * (1 - land) + hl * land;
}

/** ctx.world.terrain-compatible provider (no heightTexture — the sandbox adds one). */
export function createMockTerrain() {
  return {
    getHeight: mockHeight,
    isWater: (x, z) => mockHeight(x, z) < 0.3,
    getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
      const e = 20;
      const dx = mockHeight(x + e, z) - mockHeight(x - e, z);
      const dz = mockHeight(x, z + e) - mockHeight(x, z - e);
      const l = Math.hypot(dx, 2 * e, dz);
      out.x = -dx / l;
      out.y = (2 * e) / l;
      out.z = -dz / l;
      return out;
    },
    bounds: { minX: -30000, maxX: 25000, minZ: -45000, maxZ: 15000 },
  };
}
