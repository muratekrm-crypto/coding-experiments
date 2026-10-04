// Low-poly boat models (body frame like the aircraft: bow → −Z, up → +Y, starboard → +X; origin on
// the waterline amidships, so y = 0 is the sea surface). Built once with MeshBuilder and drawn as
// InstancedMeshes with the shared ambient body material (see materials.js paint zones):
//   9/10 livery primary/secondary · 12 hull (antifouling < 0, boot top < zone.x, livery, sheer
//   stripe zone.y..+zone.z) · 13 containers (seams) · 14 superstructure with window rows ·
//   8 windows (night glow) · 6 dark metal · 0 vertex colour.
// Animation: mode 2 rotor about Y (radar), mode 5 sail trim (yaw by iState.z × aAnim.z).
import { MeshBuilder } from './meshBuilder.js';
import { mulberry32 } from './rng.js';

const WHITE = 0xf1f2f0;
const OFFWHITE = 0xe2e2dc;
const DECK = 0x6d7268;
const DARK = 0x2a2d31;
const GLASS = 0x1b2530;
const RAIL = 0xc9ccc8;

/**
 * Hull surface from stations [{ z, b (half beam), deck (deck height), keel, round (bilge 0..1) }]
 * bow first. Adds the deck cap and a transom. Paint 12 (hull) with zone = [bootTop, stripeY, stripeH, 0].
 */
function hull(mb, stations, { zone = [0.6, 0, 0, 0], deckColor = DECK, m = 7, transom = true } = {}) {
  const rows = [];
  for (const st of stations) {
    const B = Math.max(st.b, 0.001);
    const H = st.deck - st.keel;
    const r = Math.min(B, H) * (st.round ?? 0.45);
    const pts = [];
    // right side: deck edge → down the side → bilge arc → keel centre
    const side = [];
    side.push([B, st.deck]);
    side.push([B * 0.995, st.keel + r + (H - r) * 0.5]);
    side.push([B * 0.985, st.keel + r]);
    for (let k = 1; k <= m - 3; k++) {
      const a = (k / (m - 2)) * (Math.PI / 2);
      side.push([B - r + Math.cos(a) * r * 0.985, st.keel + r - Math.sin(a) * r]);
    }
    side.push([0, st.keel]);
    for (const [x, y] of side) pts.push([x, y, st.z]);
    for (let k = side.length - 2; k >= 0; k--) pts.push([-side[k][0], side[k][1], st.z]);
    rows.push(pts);
  }
  mb.set({ color: WHITE, paint: 12, zone });
  mb.gridSurface(rows);
  // deck cap
  mb.set({ color: deckColor, paint: 0, zone: [0, 0, 0, 0] });
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    mb.quad([-a.b, a.deck, a.z], [-b.b, b.deck, b.z], [b.b, b.deck, b.z], [a.b, a.deck, a.z]);
  }
  if (transom) {
    const last = rows[rows.length - 1];
    mb.set({ color: WHITE, paint: 12, zone });
    const c = [0, (stations[stations.length - 1].deck + stations[stations.length - 1].keel) / 2, stations[stations.length - 1].z];
    for (let k = 0; k < last.length - 1; k++) mb.tri(c, last[k + 1], last[k]);
  }
}

/** Box (cx, cy, cz, sx, sy, sz) with a paint/colour. */
function box(mb, paint, color, cx, cy, cz, sx, sy, sz, opt) {
  mb.set({ color, paint, zone: [0, 0, 0, 0] });
  mb.box(cx, cy, cz, sx, sy, sz, opt);
}

/** Cabin block with a window band (paint 8): lower wall, glass band, upper wall. */
function cabin(mb, cx, y0, cz, sx, sz, h, { band = [0.38, 0.8], wall = WHITE, top = [1, 1] } = {}) {
  const y1 = y0 + h * band[0];
  const y2 = y0 + h * band[1];
  box(mb, 0, wall, cx, (y0 + y1) / 2, cz, sx, y1 - y0, sz, { bottom: false });
  box(mb, 8, GLASS, cx, (y1 + y2) / 2, cz, sx * 1.002, y2 - y1, sz * 1.002, { bottom: false });
  box(mb, 0, wall, cx, (y2 + y0 + h) / 2, cz, sx, y0 + h - y2, sz, { top, bottom: false });
}

function lightsOf(list) {
  return list.map(([kind, x, y, z]) => ({ kind, p: [x, y, z] }));
}

// ------------------------------------------------------------------------------------- ferry
/** Facade block: white walls with rows of windows (paint 14: glow at night), optional raked front. */
function deckhouse(mb, cx, y0, cz, sx, sz, h, { rake = 0, color = WHITE } = {}) {
  mb.set({ color, paint: 14, zone: [0, 0, 0, 0] });
  // rake > 0: the front (−z) wall leans back by `rake` m at the top
  mb.box(cx, y0 + h / 2, cz, sx, h, sz, { bottom: false, top: [1, (sz - rake) / sz], topShift: [0, rake / 2] });
}

/** High-speed passenger catamaran (~42 m), Bay ferry style. */
export function buildFerry() {
  const mb = new MeshBuilder();
  // demi-hulls (fine entry, flat run aft)
  for (const sx of [-1, 1]) {
    const start = mb.vertexCount;
    hull(
      mb,
      [
        { z: -21.5, b: 0.05, deck: 2.7, keel: 1.4, round: 0.5 },
        { z: -19.8, b: 0.65, deck: 2.55, keel: -0.5, round: 0.6 },
        { z: -16, b: 1.2, deck: 2.4, keel: -1.3, round: 0.6 },
        { z: -8, b: 1.4, deck: 2.3, keel: -1.5, round: 0.55 },
        { z: 12, b: 1.4, deck: 2.3, keel: -1.45, round: 0.5 },
        { z: 20.5, b: 1.3, deck: 2.3, keel: -1.0, round: 0.45 },
      ],
      { zone: [0.5, 1.05, 0.45, 0], deckColor: DECK, m: 6 },
    );
    for (let i = start; i < mb.vertexCount; i++) mb.pos[i * 3] += sx * 4.15;
  }
  // wet deck / cross structure (livery secondary band along the sheer)
  box(mb, 0, WHITE, 0, 2.15, 0.5, 11.1, 1.2, 39.5);
  box(mb, 10, WHITE, 0, 2.35, 0.5, 11.16, 0.3, 39.56); // livery band (top hidden inside the deck)
  // main deck cabin: raked front, windows all round
  deckhouse(mb, 0, 2.76, 0.0, 10.4, 29, 2.64, { rake: 1.6 });
  box(mb, 8, GLASS, 0, 4.1, -14.05, 9.6, 1.5, 0.1); // panoramic forward windows
  box(mb, 0, WHITE, 0, 5.47, 0.6, 10.6, 0.22, 28.2); // deck edge
  // upper deck cabin + wheelhouse forward
  deckhouse(mb, 0, 5.58, 3.4, 8.6, 16.5, 2.5, { rake: 0.6 });
  mb.set({ color: WHITE, paint: 0, zone: [0, 0, 0, 0] });
  mb.box(0, 5.58 + 1.3, -8.1, 6.2, 2.6, 5.2, { top: [0.94, 0.78], topShift: [0, 0.55], bottom: false });
  box(mb, 8, GLASS, 0, 7.25, -10.45, 5.6, 0.9, 0.12); // wheelhouse windscreen
  box(mb, 8, GLASS, -3.07, 7.2, -8.1, 0.08, 0.8, 4.2);
  box(mb, 8, GLASS, 3.07, 7.2, -8.1, 0.08, 0.8, 4.2);
  box(mb, 10, WHITE, 0, 8.25, -7.9, 6.6, 0.18, 5.6); // wheelhouse roof (livery)
  box(mb, 10, WHITE, 0, 8.14, 3.4, 8.8, 0.14, 16.8); // upper roof (livery)
  // mast + radar
  box(mb, 0, RAIL, 0, 9.5, -7.4, 0.16, 2.4, 0.16);
  box(mb, 0, RAIL, 0, 9.0, -7.4, 1.8, 0.1, 0.1);
  mb.set({ color: DARK, paint: 6, anim: [2, 0, 0, -7.4], zone: [0, 0, 0, 0] });
  mb.box(0, 10.75, -7.4, 2.4, 0.1, 0.28);
  mb.set({ anim: [0, 0, 0, 0] });
  // open sun deck aft on the upper level: railings + benches
  box(mb, 0, RAIL, 0, 6.05, 18.3, 9.8, 0.85, 0.07);
  box(mb, 0, RAIL, -4.95, 6.05, 15.1, 0.07, 0.85, 6.4);
  box(mb, 0, RAIL, 4.95, 6.05, 15.1, 0.07, 0.85, 6.4);
  box(mb, 0, 0x7b6a55, 0, 5.85, 15.0, 6.5, 0.45, 0.6);
  // engine exhausts at the stern of each hull
  box(mb, 0, DARK, -4.2, 3.1, 19.9, 1.1, 0.8, 0.6);
  box(mb, 0, DARK, 4.2, 3.1, 19.9, 1.1, 0.8, 0.6);
  const lights = lightsOf([
    ['mast', 0, 10.9, -7.4],
    ['port', -3.3, 8.0, -9.6],
    ['stbd', 3.3, 8.0, -9.6],
    ['stern', 0, 6.6, 18.4],
    ['deck', 0, 6.3, 14],
    ['deck', -4.5, 3.2, -12],
    ['deck', 4.5, 3.2, -12],
  ]);
  return { geometry: mb.build(), lights, length: 43, beam: 11 };
}

// ------------------------------------------------------------------------------------- tour boat
/** Two-deck monohull excursion boat (~36 m), Alcatraz / Angel Island / bay cruise style. */
export function buildTourBoat() {
  const mb = new MeshBuilder();
  hull(
    mb,
    [
      { z: -18.2, b: 0.05, deck: 3.7, keel: 1.4, round: 0.5 },
      { z: -16.5, b: 1.9, deck: 3.4, keel: -1.0, round: 0.55 },
      { z: -12, b: 3.7, deck: 3.0, keel: -1.9, round: 0.5 },
      { z: -4, b: 4.4, deck: 2.8, keel: -2.1, round: 0.45 },
      { z: 10, b: 4.4, deck: 2.8, keel: -2.0, round: 0.4 },
      { z: 17.5, b: 4.0, deck: 2.9, keel: -1.2, round: 0.35 },
    ],
    { zone: [0.6, 2.0, 0.45, 0], deckColor: 0x8a8578 },
  );
  deckhouse(mb, 0, 2.8, 1.8, 8.3, 25, 2.75, { rake: 1.0 });
  box(mb, 9, WHITE, 0, 5.62, 1.8, 8.7, 0.24, 25.6);
  deckhouse(mb, 0, 5.74, 4.5, 7.6, 17, 2.5, { rake: 0.5 });
  box(mb, 0, WHITE, 0, 8.3, 4.5, 8.0, 0.18, 17.6);
  mb.set({ color: WHITE, paint: 0, zone: [0, 0, 0, 0] });
  mb.box(0, 9.4, -2.6, 3.8, 2.0, 3.4, { top: [0.92, 0.8], topShift: [0, 0.3], bottom: false });
  box(mb, 8, GLASS, 0, 9.75, -4.33, 3.4, 0.75, 0.1);
  box(mb, 10, WHITE, 0, 10.45, -2.5, 4.2, 0.18, 3.8);
  // open top deck railings + bow railing
  box(mb, 0, RAIL, -3.9, 8.85, 7.5, 0.07, 0.9, 12);
  box(mb, 0, RAIL, 3.9, 8.85, 7.5, 0.07, 0.9, 12);
  box(mb, 0, RAIL, 0, 8.85, 13.2, 7.8, 0.9, 0.07);
  box(mb, 0, RAIL, -2.6, 4.0, -14.5, 0.07, 0.9, 5.5);
  box(mb, 0, RAIL, 2.6, 4.0, -14.5, 0.07, 0.9, 5.5);
  box(mb, 0, RAIL, 0, 11.6, -2.0, 0.15, 2.2, 0.15);
  const lights = lightsOf([
    ['mast', 0, 12.8, -2.0],
    ['port', -2.1, 9.9, -3.5],
    ['stbd', 2.1, 9.9, -3.5],
    ['stern', 0, 6.0, 17.6],
    ['deck', 0, 8.7, 9],
    ['deck', 0, 3.6, -12],
  ]);
  return { geometry: mb.build(), lights, length: 36, beam: 9 };
}

// ------------------------------------------------------------------------------------- container ship
const CONTAINER_COLORS = [0xb33a2b, 0x2a5aa8, 0xe8e6e0, 0x8f9496, 0xd9792b, 0x2f7a46, 0x7a2a2e, 0x1f3f6e, 0xc9a332, 0x5b6770, 0x9b4a24, 0x3f8f9f];

/** Post-Panamax container ship (~300 m), accommodation aft. Hull colour = livery primary. */
export function buildContainerShip(seed = 7) {
  const rnd = mulberry32(seed);
  const mb = new MeshBuilder();
  const deck = 13;
  hull(
    mb,
    [
      { z: -150, b: 0.3, deck: deck + 3.5, keel: 4, round: 0.4 },
      { z: -147, b: 6, deck: deck + 3.2, keel: -6, round: 0.5 },
      { z: -138, b: 14.5, deck: deck + 2.6, keel: -10.5, round: 0.5 },
      { z: -120, b: 20.2, deck: deck + 1.6, keel: -11.5, round: 0.35 },
      { z: -95, b: 21, deck, keel: -12, round: 0.25 },
      { z: 90, b: 21, deck, keel: -12, round: 0.25 },
      { z: 125, b: 20, deck, keel: -10, round: 0.3 },
      { z: 141, b: 17, deck: deck + 0.5, keel: -4, round: 0.4 },
      { z: 148, b: 14.5, deck: deck + 1, keel: 2.5, round: 0.4 },
    ],
    { zone: [1.6, 0, 0, 0], deckColor: 0x4a4f4c, m: 8 },
  );
  // forecastle bulwark + breakwater
  box(mb, 0, 0x5a5f5c, 0, deck + 4.0, -128, 34, 3.0, 1.0);
  // container bays (40 ft = 12.2 m + gaps), 6 colour blocks across, varying stack heights
  const bays = [];
  for (let z = -122; z < 88; z += 13.2) bays.push(z);
  const tiers = [5, 6, 6, 7, 7, 7, 6, 7, 7, 6, 7, 7, 6, 6, 5, 5];
  bays.forEach((zc, bi) => {
    const nT = tiers[bi % tiers.length] - (rnd() < 0.15 ? 2 : 0);
    const across = 6;
    const w = 40.6 / across;
    for (let c = 0; c < across; c++) {
      const cx = -20.3 + w * (c + 0.5);
      let y = deck + 0.4;
      let left = Math.max(1, nT - (c === 0 || c === across - 1 ? 1 + Math.floor(rnd() * 2) : Math.floor(rnd() * 2)));
      while (left > 0) {
        const n = Math.min(left, 1 + Math.floor(rnd() * 3));
        const col = CONTAINER_COLORS[Math.floor(rnd() * CONTAINER_COLORS.length)];
        mb.set({ color: col, paint: 13, zone: [0, 0, 0, 0] });
        mb.box(cx, y + (n * 2.59) / 2, zc + 6.1, w - 0.15, n * 2.59, 12.2, { bottom: false });
        y += n * 2.59;
        left -= n;
      }
    }
    // lashing bridge between bays
    box(mb, 0, 0x6c716e, 0, deck + 1.6, zc - 0.5, 41, 3.2, 0.6);
  });
  // accommodation block + bridge + wings
  mb.set({ color: WHITE, paint: 14, zone: [0, 0, 0, 0] });
  mb.box(0, deck + 13, 101, 30, 26, 13, { bottom: false });
  mb.box(0, deck + 27, 101, 42, 2.8, 9, { bottom: false }); // bridge + wings
  box(mb, 8, GLASS, 0, deck + 27.4, 96.4, 32, 1.6, 0.15);
  box(mb, 0, WHITE, 0, deck + 28.7, 101, 42.4, 0.4, 9.4);
  // funnel (livery secondary, black top)
  box(mb, 10, WHITE, 0, deck + 11, 121, 7.5, 18, 9, { top: [0.9, 0.85] });
  box(mb, 0, 0x151617, 0, deck + 20.6, 121.2, 6.9, 1.4, 7.8);
  // masts, radar
  box(mb, 0, 0xd0d2cf, 0, deck + 32, 101, 0.5, 6, 0.5);
  mb.set({ color: DARK, paint: 6, anim: [2, 0, 0, 101], zone: [0, 0, 0, 0] });
  mb.box(0, deck + 33.2, 101, 7, 0.3, 0.6);
  mb.set({ anim: [0, 0, 0, 0] });
  box(mb, 0, 0xd0d2cf, 0, deck + 12, -138, 0.6, 12, 0.6);
  const lights = lightsOf([
    ['mast', 0, deck + 18.5, -138],
    ['mast', 0, deck + 35.5, 101],
    ['port', -21, deck + 27.5, 99],
    ['stbd', 21, deck + 27.5, 99],
    ['stern', 0, deck + 3, 147],
    ['flood', -12, deck + 26, 95],
    ['flood', 12, deck + 26, 95],
    ['flood', 0, deck + 18, -60],
    ['flood', 0, deck + 18, 20],
  ]);
  return { geometry: mb.build(), lights, length: 300, beam: 42 };
}

// ------------------------------------------------------------------------------------- bulk carrier
/** Handymax bulk carrier (~230 m) with hatch covers and deck cranes; used for ships at anchor. */
export function buildBulker() {
  const mb = new MeshBuilder();
  const deck = 9;
  hull(
    mb,
    [
      { z: -115, b: 0.3, deck: deck + 3.5, keel: 3, round: 0.4 },
      { z: -112, b: 5, deck: deck + 3, keel: -5, round: 0.5 },
      { z: -103, b: 13, deck: deck + 2, keel: -9, round: 0.5 },
      { z: -88, b: 16, deck: deck + 0.8, keel: -10, round: 0.3 },
      { z: 75, b: 16, deck, keel: -10, round: 0.3 },
      { z: 104, b: 14.5, deck: deck + 0.4, keel: -4, round: 0.4 },
      { z: 113, b: 12, deck: deck + 0.8, keel: 2, round: 0.4 },
    ],
    { zone: [2.2, 0, 0, 0], deckColor: 0x6e4a3a, m: 8 },
  );
  for (let k = 0; k < 7; k++) {
    const z = -84 + k * 22.5;
    box(mb, 9, WHITE, 0, deck + 1.3, z, 22, 2.4, 15, { top: [0.92, 0.95] });
    if (k % 2 === 1 && k < 7) {
      // deck crane between hatches
      box(mb, 10, WHITE, 6, deck + 6, z + 11.2, 2.4, 12, 2.4);
      mb.set({ color: 0xc9b23a, paint: 10, zone: [0, 0, 0, 0] });
      mb.strut([6, deck + 11, z + 11.2], [-4, deck + 22, z + 4], 0.9);
    }
  }
  mb.set({ color: WHITE, paint: 14, zone: [0, 0, 0, 0] });
  mb.box(0, deck + 9, 88, 26, 18, 14, { bottom: false });
  mb.box(0, deck + 19, 87, 32, 2.6, 9, { bottom: false });
  box(mb, 8, GLASS, 0, deck + 19.3, 82.4, 26, 1.4, 0.15);
  box(mb, 10, WHITE, 0, deck + 13, 100, 6.5, 13, 7.5, { top: [0.9, 0.85] });
  box(mb, 0, 0x151617, 0, deck + 20, 100.2, 6.0, 1.2, 6.8);
  box(mb, 0, 0xd0d2cf, 0, deck + 24, 88, 0.4, 7, 0.4);
  box(mb, 0, 0xd0d2cf, 0, deck + 10, -104, 0.5, 10, 0.5);
  const lights = lightsOf([
    ['anchor', 0, deck + 15.5, -104],
    ['anchor', 0, deck + 4, 112],
    ['flood', 0, deck + 18, 80],
    ['flood', 0, deck + 14, -30],
    ['flood', 0, deck + 14, 30],
  ]);
  return { geometry: mb.build(), lights, length: 230, beam: 32 };
}

// ------------------------------------------------------------------------------------- tug
/** Harbour tug (~28 m): high bow, push knees, wheelhouse with all-round windows. */
export function buildTug() {
  const mb = new MeshBuilder();
  hull(
    mb,
    [
      { z: -14, b: 0.6, deck: 3.8, keel: 1.4, round: 0.55 },
      { z: -12.5, b: 3.2, deck: 3.4, keel: -1.6, round: 0.6 },
      { z: -8, b: 5.0, deck: 2.8, keel: -2.8, round: 0.55 },
      { z: 2, b: 5.2, deck: 2.2, keel: -3.0, round: 0.5 },
      { z: 10, b: 4.8, deck: 2.0, keel: -2.2, round: 0.45 },
      { z: 13.8, b: 4.0, deck: 2.1, keel: -0.6, round: 0.4 },
    ],
    { zone: [0.8, 1.6, 0.35, 0], deckColor: 0x5b5f58 },
  );
  // fendering
  mb.set({ color: 0x141414, paint: 0, zone: [0, 0, 0, 0] });
  mb.cylinder('x', -3.6, 3.6, 2.9, -13.4, 0.75, 0.75, 10);
  // superstructure
  cabin(mb, 0, 2.6, -2.5, 6.8, 9, 2.6, { band: [0.4, 0.75] });
  cabin(mb, 0, 5.2, -4.4, 5.8, 4.6, 2.6, { band: [0.3, 0.88] }); // wheelhouse
  box(mb, 9, WHITE, 0, 7.9, -4.4, 6.4, 0.25, 5.2);
  box(mb, 0, RAIL, 0, 9.6, -3.8, 0.25, 3.2, 0.25);
  box(mb, 10, WHITE, -1.6, 6.8, 2.6, 0.9, 3.5, 1.2);
  box(mb, 10, WHITE, 1.6, 6.8, 2.6, 0.9, 3.5, 1.2);
  box(mb, 0, DARK, 0, 3.0, 9.5, 1.4, 1.6, 1.4); // towing winch
  const lights = lightsOf([
    ['mast', 0, 11.2, -3.8],
    ['mast', 0, 10.2, -3.8],
    ['port', -3.3, 7.4, -5.2],
    ['stbd', 3.3, 7.4, -5.2],
    ['stern', 0, 4.4, 13.6],
    ['deck', 0, 5.6, 6],
  ]);
  return { geometry: mb.build(), lights, length: 28, beam: 10.4 };
}

// ------------------------------------------------------------------------------------- sailboat
/** ~11 m sloop: hull, cabin top, mast, boom, mainsail + jib (trimmed by iState.z). */
export function buildSailboat() {
  const mb = new MeshBuilder();
  hull(
    mb,
    [
      { z: -5.6, b: 0.05, deck: 1.15, keel: 0.4, round: 0.5 },
      { z: -4.6, b: 0.9, deck: 1.05, keel: -0.35, round: 0.7 },
      { z: -2, b: 1.65, deck: 0.95, keel: -0.55, round: 0.7 },
      { z: 1.5, b: 1.8, deck: 0.9, keel: -0.5, round: 0.7 },
      { z: 5.4, b: 1.45, deck: 0.92, keel: -0.15, round: 0.6 },
    ],
    { zone: [0.25, 0.55, 0.12, 0], deckColor: 0xd9d4c4, m: 6 },
  );
  // cabin top + cockpit coaming
  box(mb, 0, OFFWHITE, 0, 1.25, -0.6, 2.2, 0.55, 3.6, { top: [0.88, 0.85] });
  box(mb, 8, GLASS, 0, 1.3, -0.6, 2.25, 0.18, 2.4);
  // keel fin (below water — hidden, but visible when heeled)
  box(mb, 9, WHITE, 0, -1.2, 0.3, 0.25, 1.4, 1.4);
  // mast, boom (boom trims with the mainsail)
  box(mb, 0, 0xc8ccd0, 0, 8.4, -1.0, 0.16, 14.8, 0.16);
  mb.set({ color: 0xc8ccd0, paint: 0, anim: [5, 0, 1, -1.0], zone: [0, 0, 0, 0] });
  mb.box(0, 2.15, 1.25, 0.14, 0.14, 4.5);
  // mainsail: luff along the mast, foot on the boom (double sided)
  mb.set({ color: 0xf6f5ef, paint: 0, anim: [5, 0, 1, -1.0] });
  const head = [0, 15.2, -0.98];
  const tack = [0, 2.25, -0.95];
  const clew = [0, 2.25, 3.45];
  const mid = [0.18, 8.0, 1.0];
  mb.tri(tack, mid, head).tri(tack, clew, mid);
  mb.tri(tack, head, mid).tri(tack, mid, clew);
  // jib: forestay from the bow to near the masthead, clew aft of the mast
  mb.set({ color: 0xf2f0e8, paint: 0, anim: [5, 0, 0.75, -5.4] });
  const jh = [0, 13.6, -1.25];
  const jt = [0, 1.25, -5.35];
  const jc = [0, 1.6, -0.2];
  const jm = [0.15, 5.2, -2.6];
  mb.tri(jt, jm, jh).tri(jt, jc, jm);
  mb.tri(jt, jh, jm).tri(jt, jm, jc);
  mb.set({ anim: [0, 0, 0, 0] });
  const lights = lightsOf([
    ['mast', 0, 15.4, -1.0],
    ['port', -0.6, 1.2, -4.6],
    ['stbd', 0.6, 1.2, -4.6],
    ['stern', 0, 1.1, 5.4],
  ]);
  return { geometry: mb.build(), lights, length: 11, beam: 3.6 };
}

/** All boat models keyed by model id. */
export function buildBoatModels() {
  return {
    ferry: buildFerry(),
    tour: buildTourBoat(),
    ship: buildContainerShip(),
    bulker: buildBulker(),
    tug: buildTug(),
    sail: buildSailboat(),
  };
}
