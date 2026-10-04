// Per-racer livery painted with canvas 2D into the body atlas (see bodyGeometry ATLAS / atlasPainter).
import { AtlasPainter } from './atlasPainter.js';
import { archDetails } from './textures.js';
import { drawNumber, drawLogo, fitText, drawContingency, CONTINGENCY, roundRect, drawIcon, FONT } from './logos.js';
import { rng, shade, mix, contrast, luma, rgba } from './util.js';

// ------------------------------------------------------------------ livery specs (from docs/research/racers.json notes)
// graphic: bolt | flames | arrows | circles | mud | candy | wrap | lining | swoosh | slash | band | split | king | hicks | dei | none
const W_ = '#ffffff', K_ = '#111111';
export const SPECS = {
  'lightning-mcqueen': { graphic: 'bolt', num: { fill: '#f0561d', outline: '#f7d117', outline2: '#8a0f0f', skew: 0.2, weight: 0.21 }, roofNum: true,
    logo: { type: 'rusteze' }, quarterLogo: true, spoiler: '#d7261e', spoilerLogo: true, rim: '#c4161c', caliper: '#f7d117', rearBumper: { color: '#f7d117', text: 'MEDICATED OINTMENT', textColor: '#8a0f0f' },
    headlights: 'sticker', stickers: 14, lid: '#d7261e', paint: { metalness: 0.32, flake: 0.14 }, eye: { tilt: 0.45, lid: 0.25, lower: 0.07, size: 1.0 }, mouth: { smile: 0.07, smirk: 0.008 } },
  'the-king': { graphic: 'king', num: { fill: W_, outline: '#0b3f78', skew: 0.0, weight: 0.2, wide: 0.62 }, roofNum: true, logo: { type: 'dinoco', color: W_ }, quarterLogo: true,
    spoiler: '#1d9ced', rim: '#cfd5da', caliper: '#c9ced4', headlights: 'none', stickers: 6, lid: '#1d9ced', paint: { metalness: 0.2, flake: 0.08 },
    eye: { tilt: 0.1, lid: 0.32, lower: 0.1, size: 0.96 }, mouth: { smile: 0.035 } },
  'chick-hicks': { graphic: 'hicks', num: { fill: W_, outline: K_, outline2: '#f7d117', skew: 0.12, weight: 0.21 }, roofNum: true, logo: { type: 'htb' }, quarterLogo: true,
    spoiler: '#3fa82a', rim: '#f2c500', caliper: '#111111', headlights: 'sticker', stickers: 30, lid: '#3fa82a', paint: { metalness: 0.3, flake: 0.12 },
    eye: { tilt: 0.75, lid: 0.34, lower: 0.13, size: 0.95 }, mouth: { style: 1, smile: 0.02, smirk: 0.03 } },
  'dale-earnhardt-jr': { graphic: 'dei', num: { fill: W_, outline: K_, skew: 0.14 }, roofNum: true, logoText: 'Dale Earnhardt Jr.', logo: { type: 'plain', color: W_ }, quarterText: 'DEI', spoiler: '#c8102e', rim: '#1a1a1a' },
  'rusty-cornfuel': { graphic: 'swoosh', g: { color: W_, edge: '#f7d117' }, num: { fill: '#f7d117', outline: K_ }, roofNum: true, trunkLogo: true, spoiler: '#6b3fa0', rim: '#1a1a1a' },
  'aiken-axler': { graphic: 'flames', g: { color: '#f26a1b', edge: W_ }, num: { fill: W_, outline: '#f26a1b' }, quarterLogo: true, logo: { color: '#f26a1b' }, spoiler: '#111111', rim: '#1a1a1a' },
  'chuck-armstrong': { graphic: 'band', g: { color: K_, s0: 0.42, s1: 0.56, pin: W_ }, num: { fill: W_, outline: K_ }, roofNum: true, quarterLogo: true, trunkLogo: true, logo: { color: W_ }, spoiler: '#14237a', rim: '#d0d4d8' },
  'dirkson-dagostino': { graphic: 'slash', g: { color: '#8bd36b', edge: W_ }, num: { fill: '#8bd36b', outline: K_, outline2: W_ }, roofNum: true, quarterLogo: true, logo: { color: '#8bd36b' }, lampNum: true, spoiler: '#101010', rim: '#1a1a1a' },
  'kevin-racingtire': { doors: '#f6d83a', hood: '#f6d83a', num: { fill: W_, outline: '#a81d33' }, roofNum: true, spoiler: '#f6d83a', logo: { color: '#d8445a', badge: 'none' }, rim: '#1a1a1a' },
  'eugene-carbureski': { graphic: 'split', g: { upper: W_, lower: '#f7a8c8', line: '#ff3d9a' }, num: { fill: '#ff3d9a', outline: W_, outline2: '#8a1050' }, roofNum: true, trunkLogo: true, logo: { color: '#ff3d9a', badge: 'none' }, spoiler: W_, rim: '#e8e8e8', lid: '#f7a8c8' },
  'ryan-shields': { doors: '#55c6e8', num: { fill: '#f28c28', outline: K_ }, roofNum: true, quarterLogo: true, spoiler: '#1fb5b0', rim: '#1a1a1a' },
  'ruby-oaks': { roof: W_, num: { fill: K_, outline: '#7cc4ee', outline2: W_ }, roofNum: true, spoiler: W_, trunkLogo: true, slogan: 'A Warm Start To A Cold Morning', logo: { color: '#1b4f8a', badge: 'oval', badgeColor: W_ }, rim: '#e0e4e8', lid: '#7cc4ee' },
  'claude-scruggs': { doors: W_, trunk: K_, num: { fill: K_, outline: W_, outline2: K_ }, roofNum: true, spoiler: K_, logo: { color: K_ }, rim: '#1a1a1a' },
  'johnny-blamer': { graphic: 'mud', g: { color: '#7fc8e8' }, num: { fill: '#f2d027', outline: '#3a2a12' }, roofNum: true, spoiler: '#3aa655', rim: '#6b4a2b' },
  'brush-curber': { graphic: 'band', g: { color: '#d9262c', s0: 0.38, s1: 0.5, pin: W_, pin2: true }, hood: '#f4d22b', num: { fill: '#f4d22b', outline: '#d9262c', outline2: W_ }, roofNum: true, lampNum: true, logo: { color: '#d9262c' }, spoiler: '#f28c1e', rim: '#1a1a1a' },
  'billy-oilchanger': { graphic: 'band', g: { color: '#f7d117', s0: 0.36, s1: 0.46, color2: K_, s2: 0.5, s3: 0.58 }, num: { fill: W_, outline: K_ }, roofNum: true, quarterLogo: true, lampNum: true, spoiler: '#f57c1f', rim: '#1a1a1a' },
  'james-cleanair': { hood: W_, trunk: W_, num: { fill: W_, outline: '#2f7d3a' }, roofNum: true, quarterLogo: true, spoiler: W_, logo: { color: '#2f7d3a' }, rim: '#e0e4e8' },
  'lee-revkins': { graphic: 'swoosh', g: { color: '#f5d50a', edge: '#2a5bd7' }, num: { fill: '#f5d50a', outline: K_ }, roofNum: true, logo: { color: '#2a5bd7', badge: 'oval', badgeColor: W_ }, quarterLogo: true, quarterColor: '#f5d50a', spoiler: '#f5d50a', rim: '#1a1a1a' },
  'winford-rutherford': { graphic: 'slash', g: { color: '#1e50b8', edge: W_ }, num: { fill: '#1e50b8', outline: W_, outline2: '#0a2a6a' }, roofNum: true, doorDecals: true, logo: { color: '#1e50b8' }, spoiler: '#1e50b8', rim: '#1e50b8' },
  'manny-flywheel': { graphic: 'lining', g: { color: '#3ddc6f' }, num: { fill: W_, outline: '#3ddc6f', outline2: '#2a0f45' }, roofNum: true, quarterLogo: true, logo: { color: '#3ddc6f' }, spoiler: '#7b3fb0', rim: '#1a1a1a' },
  'floyd-mulvihill': { graphic: 'band', g: { color: '#f7d117', s0: 0.30, s1: 0.62 }, hoodNum: true, num: { fill: W_, outline: '#0b2f78' }, logo: { color: '#f7d117' }, spoiler: '#1e5ac8', rim: '#f7d117' },
  'misti-motorkrass': { graphic: 'arrows', g: { color: '#f28c28', color2: K_ }, num: { fill: '#f7d117', outline: K_ }, roofNum: true, logo: { color: '#f28c28' }, spoiler: '#7ec8e3', rim: '#1a1a1a' },
  'slider-petrolski': { graphic: 'split', g: { upper: '#f7d117', lower: K_, line: W_ }, num: { fill: W_, outline: K_ }, roofNum: true, quarterLogo: true, logo: { color: K_ }, spoiler: K_, rim: '#1a1a1a' },
  'crusty-rotor': { toupee: true, num: { fill: K_, outline: W_ }, roofNum: false, logo: { color: K_, icon: 'hair' }, spoiler: '#f4a6c0', rim: '#1a1a1a' },
  'haul-inngas': { graphic: 'lining', g: { color: '#d9262c' }, num: { fill: W_, outline: '#d9262c' }, roofNum: true, logo: { color: '#d9262c' }, spoiler: '#b9a3e3', rim: '#1a1a1a' },
  'sage-vanderspin': { graphic: 'band', g: { color: '#f7d117', s0: 0.34, s1: 0.6, pin: '#1e50b8' }, num: { fill: '#1e50b8', outline: W_, outline2: '#0a2a6a' }, roofNum: true, logo: { color: '#1e50b8', badge: 'none' }, quarterLogo: true, spoiler: '#d9262c', rim: '#1a1a1a' },
  'darren-leadfoot': { graphic: 'circles', g: { color: '#f7d117' }, num: { fill: W_, outline: '#2f6a10' }, roofNum: true, lampNum: true, trunkLogo: true, logo: { color: W_ }, spoiler: '#8cd21e', rim: '#1a1a1a' },
  'mac-icar': { graphic: 'none', num: { fill: '#8a8a8a', outline: W_, outline2: '#555555', skew: 0.0 }, roofNum: true, logoText: 'Apple', logo: { type: 'plain', color: '#555555' }, stickers: 8, spoiler: '#f5f5f5', rim: '#d0d4d8' },
  'davey-apex': { graphic: 'split', g: { upper: '#c8202e', lower: '#3a3a3a', line: W_ }, num: { fill: W_, outline: '#c8202e', outline2: W_ }, roofNum: true, lampNum: true, logo: { color: W_ }, spoiler: '#3a3a3a', rim: '#1a1a1a' },
  'ponchy-wipeout': { graphic: 'swoosh', g: { color: W_, edge: '#e5322b' }, num: { fill: '#e5322b', outline: W_, outline2: '#7a1010' }, roofNum: true, logo: { color: '#e5322b', icon: 'shield' }, spoiler: '#f28c28', rim: '#1a1a1a' },
  'murray-clutchburn': { graphic: 'slash', g: { color: '#f28c28', edge: W_ }, num: { fill: W_, outline: '#f28c28', outline2: '#0a4a46' }, roofNum: true, logo: { color: W_ }, spoiler: '#f28c28', rim: '#1a1a1a' },
  'ernie-gearson': { graphic: 'wrap', g: { color: '#3db54a' }, num: { fill: W_, outline: '#1d6a28' }, roofNum: true, logo: { color: '#1d6a28', badge: 'oval', badgeColor: W_ }, spoiler: '#8fcbea', rim: '#1a1a1a' },
  'greg-candyman': { graphic: 'candy', candyNum: true, num: { fill: W_, outline: '#d9262c', outline2: W_ }, roofNum: true, logo: { color: '#d9262c', badge: 'oval', badgeColor: W_ }, spoiler: W_, rim: '#d9262c', lid: '#8b5a2b' },
  'ralph-carlow': { doors: '#d9262c', doorBand: W_, num: { fill: '#f7d117', outline: '#0b2f78' }, roofNum: true, logo: { color: '#f7d117', icon: 'piston' }, spoiler: '#1e5ac8', rim: '#d9262c' },
  'kevin-shiftright': { graphic: 'band', g: { color: W_, s0: 0.40, s1: 0.47, color2: W_, s2: 0.52, s3: 0.56 }, num: { fill: W_, outline: '#3db54a', o1: 0.3 }, roofNum: true, lampNum: true, logo: { color: W_, badge: 'rect', badgeColor: '#2058c8', textColor: W_ }, spoiler: '#2058c8', rim: '#1a1a1a' },
  'todd-marcus': { graphic: 'lining', g: { color: K_, wide: true }, num: { fill: W_, outline: K_ }, roofNum: true, quarterLogo: true, logo: { color: W_ }, spoiler: K_, rim: '#1a1a1a' },
};

export function liverySpec(racer) {
  const s = { ...(SPECS[racer.id] || {}) };
  // generic fallback driven by colours
  if (!SPECS[racer.id]) {
    const r = rng(racer.id);
    s.graphic = ['swoosh', 'band', 'slash', 'lining'][Math.floor(r() * 4)];
    s.g = { color: racer.colors.secondary, edge: racer.colors.accent, s0: 0.38, s1: 0.5 };
    s.num = { fill: contrast(racer.colors.primary), outline: racer.colors.trim };
    s.roofNum = true;
  }
  s.num = { skew: 0.16, ...s.num };
  s.spoiler = s.spoiler || racer.colors.primary;
  s.rim = s.rim || '#1a1a1a';
  s.caliper = s.caliper || '#b8231f';
  s.lid = s.lid || s.roof || racer.colors.primary;
  s.stickers = s.stickers ?? 12;
  return s;
}

// ------------------------------------------------------------------ painting
export function paintLivery(racer, lay, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const P = new AtlasPainter(g, W, H, lay);
  const a = lay.a;
  const spec = liverySpec(racer);
  const col = racer.colors;
  const det = archDetails(lay);
  const R = rng(racer.id + ':livery');
  const base = col.primary;
  const fz = a.arch.axles[0].z, rz = a.arch.axles[1].z, ar = a.arch.rz;
  const zMin = lay.zMin, zMax = lay.zMax;

  // ---- 1. base coat everywhere
  g.fillStyle = base; g.fillRect(0, 0, W, H);

  // sampled side rows
  const zs = []; for (let z = zMin; z <= zMax + 1e-6; z += 0.02) zs.push(z);
  const row = (z, k) => lay.at(z).s[k];
  // fill between two s functions on a side, for z in [z0, z1]
  const sideBand = (side, z0, z1, f0, f1, color) => {
    const top = [], bot = [];
    for (const z of zs) { if (z < z0 || z > z1) continue; top.push([z, f0(z)]); bot.push([z, f1(z)]); }
    if (top.length < 2) return;
    P.pathSide(side, [...top, ...bot.reverse()]); g.fillStyle = color; g.fill();
  };
  const sides = ['left', 'right'];
  const topBand = (z0, z1, w0, w1, color) => { P.pathTop([[z0, w0], [z1, w0], [z1, w1], [z0, w1]]); g.fillStyle = color; g.fill(); };
  const topWidth = (z) => lay.at(z).w.E + 0.03;

  // ---- 2. panel colours
  const hoodZ0 = a.zCowl - 0.02;
  if (spec.hood) {
    P.clip('top', () => topBand(hoodZ0, zMax, -3, 3, spec.hood));
    for (const sd of sides) sideBand(sd, hoodZ0, zMax, () => lay.sMin, (z) => row(z, 'D') - 0.0, spec.hood);
  }
  if (spec.trunk) {
    P.clip('top', () => topBand(zMin, a.zBackBase + 0.02, -3, 3, spec.trunk));
    for (const sd of sides) sideBand(sd, zMin, a.zBackBase + 0.02, () => lay.sMin, (z) => row(z, 'D'), spec.trunk);
    P.endShape('rear', (gg) => { gg.fillStyle = spec.trunk; gg.fillRect(-1.2, -0.99, 2.4, 0.2); });
  }
  if (spec.roof) {
    P.clip('top', () => topBand(a.zBackBase - 0.05, a.zCowl + 0.02, -3, 3, spec.roof));
    for (const sd of sides) sideBand(sd, a.zBackBase - 0.05, a.zCowl + 0.05, () => lay.sMin, (z) => row(z, 'G'), spec.roof);
  }
  if (spec.doors) {
    for (const sd of sides) sideBand(sd, det.doorR, det.doorF, (z) => row(z, 'G1') + 0.02, (z) => row(z, 'R2') - 0.06, spec.doors);
    if (spec.doorBand) for (const sd of sides) sideBand(sd, det.doorR, det.doorF, (z) => row(z, 'S0') + 0.04, (z) => row(z, 'S0') + 0.1, spec.doorBand);
  }

  // ---- 3. graphics
  const gr = spec.graphic, G = spec.g || {};
  const doorMid = (det.doorF + det.doorR) / 2;
  if (gr === 'split') {
    for (const sd of sides) {
      sideBand(sd, zMin, zMax, () => lay.sMin, (z) => row(z, 'B') + 0.08, G.upper);
      sideBand(sd, zMin, zMax, (z) => row(z, 'B') + 0.08, () => lay.sMax, G.lower);
      sideBand(sd, zMin, zMax, (z) => row(z, 'B') + 0.075, (z) => row(z, 'B') + 0.095, G.line);
    }
    P.fillRegion('top', G.upper);
    P.endShape('front', (gg) => { gg.fillStyle = G.lower; gg.fillRect(-1.2, -0.66, 2.4, 0.7); gg.fillStyle = G.line; gg.fillRect(-1.2, -0.68, 2.4, 0.02); });
    P.endShape('rear', (gg) => { gg.fillStyle = G.lower; gg.fillRect(-1.2, -0.78, 2.4, 0.8); gg.fillStyle = G.line; gg.fillRect(-1.2, -0.8, 2.4, 0.02); });
  }
  if (gr === 'band' || gr === 'dei' || gr === 'hicks' || gr === 'king') {
    const bands = gr === 'dei' ? [{ c: K_, s0: 0.5, s1: 0.75 }, { c: W_, s0: 0.47, s1: 0.5 }]
      : gr === 'hicks' ? [{ c: K_, s0: 0.56, s1: 0.8 }, { c: '#f7d117', s0: 0.53, s1: 0.56 }]
      : gr === 'king' ? [{ c: W_, s0: 0.035, s1: 0.06 }]
      : [{ c: G.color, s0: G.s0, s1: G.s1 }, ...(G.color2 ? [{ c: G.color2, s0: G.s2, s1: G.s3 }] : [])];
    for (const sd of sides) for (const b of bands) {
      const f = (k) => (z) => { const r = lay.at(z); return r.s.D + (r.s.R2 - r.s.D) * k; };
      sideBand(sd, zMin, zMax, f(b.s0), f(b.s1), b.c);
      if (G.pin && b === bands[0]) { sideBand(sd, zMin, zMax, (z) => f(b.s0)(z) - 0.018, (z) => f(b.s0)(z) - 0.008, G.pin); if (G.pin2) sideBand(sd, zMin, zMax, (z) => f(b.s1)(z) + 0.008, (z) => f(b.s1)(z) + 0.018, G.pin); }
    }
    if (gr === 'dei' || gr === 'hicks') P.endShape('front', (gg) => { gg.fillStyle = K_; gg.fillRect(-1.2, -0.17, 2.4, 0.2); });
  }
  if (gr === 'lining') {
    for (const sd of sides) {
      const w = G.wide ? 0.035 : 0.014;
      sideBand(sd, zMin, zMax, (z) => row(z, 'B') + 0.035, (z) => row(z, 'B') + 0.035 + w, G.color);
      sideBand(sd, zMin, zMax, (z) => row(z, 'R2') - 0.05 - w, (z) => row(z, 'R2') - 0.05, G.color);
      // arch outlines
      for (const ax of a.arch.axles) {
        const pts = [];
        for (let i = 0; i <= 30; i++) { const t = Math.PI * (i / 30); const z = ax.z + Math.cos(t) * (ar + 0.06); const r = lay.at(z); pts.push([z, r.s.S0 - 0.06 - Math.sin(t) * 0.02]); }
        P.pathSide(sd, pts, false); g.strokeStyle = G.color; g.lineWidth = w * P.sy; g.stroke();
      }
    }
    P.clip('top', () => { for (const s of [1, -1]) topBand(a.zCowl + 0.1, zMax - 0.1, s * 0.62, s * (0.62 + (G.wide ? 0.04 : 0.018)), G.color); });
    if (G.wide) { P.endShape('front', (gg) => { gg.fillStyle = G.color; gg.fillRect(-1.2, -0.2, 2.4, 0.22); }); }
  }
  if (gr === 'swoosh' || gr === 'slash' || gr === 'flames' || gr === 'arrows' || gr === 'bolt' || gr === 'circles' || gr === 'mud' || gr === 'candy' || gr === 'wrap') {
    for (const sd of sides) P.clip(sd, () => P.sideShape(sd, (gg) => drawSideGraphic(gg, gr, G, spec, racer, lay, det, R)));
  }
  if (gr === 'wrap') {
    P.clip('top', () => topBand(zMin, zMax, -0.2, 0.2, G.color));
    P.endShape('front', (gg) => { gg.fillStyle = G.color; gg.fillRect(-0.2, -1.0, 0.4, 0.45); });
  }
  if (gr === 'mud' || gr === 'candy' || gr === 'circles') P.clip('top', () => P.topShape((gg) => drawTopGraphic(gg, gr, G, racer, lay, R)));
  if (gr === 'candy') { P.fillRegion('top', mix(base, '#ffffff', 0)); P.clip('top', () => P.topShape((gg) => drawTopGraphic(gg, gr, G, racer, lay, R))); }

  // ---- 4. rear bumper / ends
  if (spec.rearBumper) {
    const rb = spec.rearBumper;
    P.endShape('rear', (gg) => { gg.fillStyle = rb.color; gg.fillRect(-1.2, -0.48, 2.4, 0.38); });
    P.endText('rear', 0, 0.3, (gg) => fitText(gg, rb.text, 0, 0, 1.25, 0.075, { fill: rb.textColor, italic: false }));
    for (const sd of sides) sideBand(sd, zMin, a.zR + 0.22, (z) => row(z, 'S0') - 0.02, (z) => row(z, 'R2') + 0.02, rb.color);
  }
  // spoiler artwork area of the rear region (spoiler back face maps to y 1.0..1.26)
  P.endShape('rear', (gg) => { gg.fillStyle = spec.spoiler; gg.fillRect(-1.2, -1.27, 2.4, 0.28); });
  const spoilerLogo = () => P.endText('rear', 0, 1.09, (gg) => {
    if (spec.spoilerLogo) drawLogo(gg, racer, { ...spec, bgAt: spec.spoiler }, 0.7, 0.11, 'small');
    else fitText(gg, (spec.logoText || racer.sponsor).toUpperCase(), 0, 0, 1.1, 0.07, { fill: contrast(spec.spoiler), italic: true });
  });
  spoilerLogo();

  // ---- 5. lamps (stickers)
  const L = a.lamps;
  for (const sgn of [1, -1]) {
    if (L.head.w > 0 && spec.headlights !== 'none') {
      P.endShape('front', (gg) => drawHeadlight(gg, sgn, L.head, racer, spec));
    }
    P.endShape('rear', (gg) => drawTaillight(gg, sgn, L.tail, racer, spec));
  }
  // front fascia: lower dark air dam + sponsor
  if (a.name !== 'superbird' && a.name !== 'hicks') P.endText('front', 0, a.mouth.y + a.mouth.hh + 0.07, (gg) => fitText(gg, (spec.logoText || racer.sponsor).toUpperCase(), 0, 0, 0.5, 0.04, { fill: contrast(base), italic: true }));
  if (a.name === 'hicks') P.endText('front', 0, a.mouth.y + 0.33, (gg) => fitText(gg, 'HOSTILE TAKEOVER BANK', 0, 0, 0.6, 0.035, { fill: '#f7d117', italic: false }));
  // rear: number + sponsor on the rear panel
  P.endText('rear', 0, a.lamps.tail.y + 0.01, (gg) => drawNumber(gg, racer.number, 0.11, { ...spec.num, skew: 0.12 }));
  if (!spec.rearBumper) P.endText('rear', 0, 0.4, (gg) => fitText(gg, (spec.logoText || racer.sponsor).toUpperCase(), 0, 0, 0.9, 0.07, { fill: contrast(spec.trunk || base) }));

  // ---- 6. numbers on the doors
  for (const sd of sides) {
    const r = lay.at(doorMid);
    const sTop = r.s.G1 + 0.07, sBot = r.s.R2 - 0.05;
    const h = Math.min(0.6, (sBot - sTop) * 0.92);
    const zc = doorMid + 0.04;
    if (spec.candyNum) P.sideText(sd, zc, (sTop + sBot) / 2, (gg) => drawCandyNumber(gg, racer.number, h));
    else P.sideText(sd, zc, (sTop + sBot) / 2, (gg) => drawNumber(gg, racer.number, h, spec.num));
    // driver name above the window
    const rw = lay.at(doorMid + 0.15);
    P.sideText(sd, doorMid + 0.15, rw.s.E + 0.045, (gg) => fitText(gg, racer.driver.replace(/\s*\(.*\)/, '').replace(/"[^"]*"\s*/, '').toUpperCase(), 0, 0, 0.6, 0.035, { fill: contrast(spec.roof || base), italic: false, weight: '700' }));
  }
  // ---- 7. sponsor on the quarter panels (above/behind the rear wheel), and contingency decals
  for (const sd of sides) {
    const zq = rz + 0.02, rq = lay.at(zq);
    const s0 = rq.s.G1 + 0.05, s1 = rq.s.S0 - 0.05;
    const qh = Math.max(0.1, Math.min(0.24, s1 - s0));
    const qColor = spec.quarterColor;
    const quarterBg = spec.trunk && false ? spec.trunk : base;
    if (spec.quarterText) P.sideText(sd, rz - 0.05, (s0 + s1) / 2, (gg) => fitText(gg, spec.quarterText, 0, 0, 0.8, qh * 0.8, { fill: W_, stroke: K_, strokeW: 0.012 }));
    else if (spec.quarterLogo !== false) P.sideText(sd, rz - 0.05, (s0 + s1) / 2, (gg) => drawLogo(gg, racer, { ...spec, logoColor: qColor, bgAt: quarterBg }, 0.95, qh, spec.quarterLogo ? 'quarter' : 'small'));
    // contingency decals: front fender behind the front wheel arch, lower
    const n = spec.stickers;
    const zA = fz - ar - 0.04, zB = det.doorF + 0.02;
    const rr = lay.at((zA + zB) / 2);
    const cols = 2, rows = Math.ceil(Math.min(n, 10) / cols);
    const dw = 0.15, dh = 0.045;
    const s0c = rr.s.R2 - 0.06 - rows * (dh + 0.012);
    let k = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      if (k >= Math.min(n, 10)) break;
      const name = CONTINGENCY[(k * 7 + racer.number + (sd === 'left' ? 0 : 0)) % CONTINGENCY.length];
      const z = zA - 0.09 - j * (dw + 0.012) * 1.0;
      P.sideText(sd, z, s0c + i * (dh + 0.012), (gg) => drawContingency(gg, name, dw, dh, racer.id));
      k++;
    }
    if (spec.doorDecals) {
      for (let i = 0; i < 4; i++) P.sideText(sd, doorMid - 0.45 + i * 0.3, r_s(lay, doorMid, 'R2') - 0.1, (gg) => drawContingency(gg, CONTINGENCY[(i * 3 + 1) % 8], 0.26, 0.06, racer.id));
    }
    // Chick Hicks / McQueen: lots more stickers on the rear quarter and B-pillar
    if (n > 12) {
      for (let i = 0; i < Math.min(12, n - 10); i++) {
        const z = rz + ar + 0.08 + (i % 3) * 0.16, s = lay.at(rz + ar + 0.2).s.R2 - 0.08 - Math.floor(i / 3) * 0.06;
        P.sideText(sd, z, s, (gg) => drawContingency(gg, CONTINGENCY[(i * 5 + 3) % CONTINGENCY.length], 0.14, 0.045, racer.id + sd));
      }
    }
    // tyre-brand decal on the front fender top
    const zl = fz - 0.05, rl = lay.at(zl);
    P.sideText(sd, zl, rl.s.B + 0.06, (gg) => drawContingency(gg, 'Lightyear', 0.34, 0.07, racer.id));
  }
  // ---- 8. hood + roof + trunk
  const hoodLen = (zMax - 0.12) - (a.zCowl + 0.12);
  const hoodC = (zMax - 0.1 + a.zCowl + 0.1) / 2;
  const hoodW = 2 * lay.at(hoodC).w.E * 0.9;
  const hoodBg = spec.hood || (gr === 'split' ? G.upper : base);
  if (spec.hoodNum) {
    P.topText(hoodC + hoodLen * 0.15, 0, 'front', (gg) => drawNumber(gg, racer.number, Math.min(0.45, hoodLen * 0.4), spec.num));
    P.topText(hoodC - hoodLen * 0.25, 0, 'front', (gg) => drawLogo(gg, racer, { ...spec, bgAt: hoodBg }, Math.min(1.1, hoodW), 0.28, 'hood'));
  } else {
    const lh = Math.min(hoodLen * 0.5, 0.62);
    const isDino = spec.logo?.type === 'dinoco';
    P.topText(hoodC + (isDino ? 0.05 : 0), 0, 'front', (gg) => drawLogo(gg, racer, { ...spec, bgAt: hoodBg }, Math.min(1.4, hoodW * 1.05), lh * (isDino ? 1.15 : 0.82), 'hood'));
  }
  if (spec.slogan) P.topText(a.zCowl + 0.2, 0, 'front', (gg) => fitText(gg, spec.slogan, 0, 0, hoodW * 0.8, 0.045, { fill: '#1b4f8a', italic: true }));
  // roof number
  const roofC = (a.zHeader + a.zRoofBack) / 2;
  const roofLen = a.zHeader - a.zRoofBack;
  if (spec.toupee) P.clip('top', () => drawToupee(g, P, lay, a));
  if (spec.roofNum !== false) {
    const nh = Math.min(0.7, roofLen * 0.82);
    const maxW = 2 * lay.at(roofC).w.E1 * 0.9;
    const digits = String(racer.number).length;
    const hh = Math.min(nh, maxW / (digits * 0.68 + 0.1));
    if (spec.candyNum) P.topText(roofC, 0, 'rear', (gg) => drawCandyNumber(gg, racer.number, hh));
    else P.topText(roofC, 0, 'rear', (gg) => drawNumber(gg, racer.number, hh, { ...spec.num, skew: spec.num.skew * 0.5 }));
  }
  // trunk
  const trunkC = (a.zBackBase + zMin + 0.1) / 2;
  const trunkLen = a.zBackBase - zMin - 0.2;
  if (spec.trunkLogo || spec.logo?.type === 'rusteze') P.topText(trunkC, 0, 'rear', (gg) => drawLogo(gg, racer, { ...spec, bgAt: spec.trunk || base }, 1.0, Math.min(0.26, trunkLen * 0.5), 'quarter'));
  else P.topText(trunkC, 0, 'rear', (gg) => fitText(gg, (spec.logoText || racer.sponsor).toUpperCase(), 0, 0, 1.0, Math.min(0.1, trunkLen * 0.3), { fill: contrast(spec.trunk || base) }));
  // underbody strip (matte black reference area at the bottom of the atlas)
  g.fillStyle = '#0d0d0d'; g.fillRect(0, H * 0.9965, W, H);
  return { canvas: c, spec };
}

const r_s = (lay, z, k) => lay.at(z).s[k];

// ------------------------------------------------------------------ side graphics in the mirrored metric frame (x = metres back from the nose, y = s)
function drawSideGraphic(g, gr, G, spec, racer, lay, det, R) {
  const a = lay.a, zMax = lay.zMax;
  const X = (z) => zMax - z;                // z -> local x
  const S = (z, k) => lay.at(z).s[k];
  const fz = a.arch.axles[0].z, rz = a.arch.axles[1].z, ar = a.arch.rz;
  if (gr === 'bolt') {
    // McQueen: long lightning bolt, front fender -> rear quarter, yellow core with orange/red flame edge
    const pts = [];
    const z0 = fz - 0.05, z1 = rz - 0.35;
    const sB = (z) => S(z, 'B'), sS = (z) => S(z, 'S0'), sR = (z) => S(z, 'R2');
    const P1 = [[z0, sS(z0) - 0.04], [0.45, sB(0.45) + 0.1], [0.05, sS(0.05) - 0.02], [-0.55, sB(-0.55) + 0.05], [-0.62, sS(-0.62) + 0.06], [z1, sB(z1) + 0.05]];
    const P2 = [[z1, sB(z1) + 0.05], [-0.48, sR(-0.48) - 0.1], [-0.38, S(-0.38, 'S0') + 0.12], [0.18, sR(0.18) - 0.08], [0.28, sS(0.28) + 0.1], [z0, sS(z0) + 0.02]];
    const path = () => { g.beginPath(); [...P1, ...P2].forEach(([z, s], i) => (i ? g.lineTo(X(z), s) : g.moveTo(X(z), s))); g.closePath(); };
    g.lineJoin = 'miter';
    path(); g.strokeStyle = '#8a0f0f'; g.lineWidth = 0.05; g.stroke();
    path(); g.strokeStyle = '#f28c28'; g.lineWidth = 0.03; g.stroke();
    const grd = g.createLinearGradient(X(z0), 0, X(z1), 0);
    grd.addColorStop(0, '#fff176'); grd.addColorStop(0.45, '#f7d117'); grd.addColorStop(0.8, '#f5a623'); grd.addColorStop(1, '#f28c28');
    path(); g.fillStyle = grd; g.fill();
    return;
  }
  if (gr === 'flames') {
    const z0 = fz + 0.55, zEnd = -0.6;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      const base = (z) => S(z, 'R2') - 0.05;
      g.moveTo(X(z0), S(z0, 'B') + 0.08);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const zt = z0 - ((z0 - zEnd) * (i + 0.7)) / n * (1 - k * 0.12);
        const st = S(zt, 'B') + 0.08 + (i % 2) * 0.12 + k * 0.06;
        const zb = z0 - ((z0 - zEnd) * (i + 0.35)) / n;
        g.quadraticCurveTo(X(zb) - 0.05, S(zb, 'S0'), X(zt) + 0.02, st);
        g.quadraticCurveTo(X(zt - 0.05), S(zt, 'S0') + 0.08, X(zt - 0.12), base(zt) - 0.08 - (i % 3) * 0.05);
      }
      g.lineTo(X(z0), base(z0)); g.closePath();
      if (k === 0) { g.strokeStyle = G.edge; g.lineWidth = 0.045; g.lineJoin = 'round'; g.stroke(); g.fillStyle = G.color; g.fill(); }
      else { g.fillStyle = '#ffc04d'; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; }
    }
    return;
  }
  if (gr === 'swoosh') {
    const z0 = zMax, z1 = rz - 0.6;
    const f = (z, t) => { const r = lay.at(z); return r.s.B + (r.s.R2 - r.s.B) * t; };
    g.beginPath();
    g.moveTo(X(z0), f(z0, 0.45));
    for (let z = z0; z >= z1; z -= 0.05) { const t = (z0 - z) / (z0 - z1); g.lineTo(X(z), f(z, 0.45 - 0.35 * t)); }
    for (let z = z1; z <= z0; z += 0.05) { const t = (z0 - z) / (z0 - z1); g.lineTo(X(z), f(z, 0.45 - 0.35 * t + 0.42 * (1 - t) * (1 - t) + 0.06)); }
    g.closePath();
    if (G.edge) { g.strokeStyle = G.edge; g.lineWidth = 0.035; g.stroke(); }
    g.fillStyle = G.color; g.fill();
    return;
  }
  if (gr === 'slash') {
    const zc = det.doorR + 0.05;
    const top = (z) => S(z, 'B') + 0.04, bot = (z) => S(z, 'R2');
    g.beginPath(); g.moveTo(X(zc + 0.25), top(zc + 0.25)); g.lineTo(X(zc - 0.15), top(zc - 0.15)); g.lineTo(X(zc - 0.55), bot(zc - 0.55)); g.lineTo(X(lay.zMin), bot(lay.zMin)); g.lineTo(X(lay.zMin), lay.sMax);
    g.lineTo(X(zc - 0.2), lay.sMax); g.closePath();
    g.beginPath(); g.moveTo(X(zc + 0.25), top(zc + 0.25)); g.lineTo(X(lay.zMin - 0.1), top(lay.zMin)); g.lineTo(X(lay.zMin - 0.1), lay.sMax + 0.2); g.lineTo(X(zc - 0.25), lay.sMax + 0.2); g.closePath();
    if (G.edge) { g.strokeStyle = G.edge; g.lineWidth = 0.04; g.stroke(); }
    g.fillStyle = G.color; g.fill();
    return;
  }
  if (gr === 'arrows') {
    for (let i = 0; i < 5; i++) {
      const z = fz - 0.1 - i * 0.42, s = S(z, 'S0') - 0.02, h = 0.2;
      g.beginPath(); g.moveTo(X(z) + 0.18, s - h); g.lineTo(X(z) - 0.06, s); g.lineTo(X(z) + 0.18, s + h); g.lineTo(X(z) + 0.3, s + h); g.lineTo(X(z) + 0.06, s); g.lineTo(X(z) + 0.3, s - h); g.closePath();
      g.fillStyle = i % 2 ? G.color2 : G.color; g.fill();
    }
    return;
  }
  if (gr === 'circles') {
    const rr = rng(racer.id + 'circ');
    for (let i = 0; i < 9; i++) {
      const z = fz - 0.2 - rr() * 2.6, s = S(z, 'B') + 0.08 + rr() * 0.45, rad = 0.06 + rr() * 0.14;
      g.beginPath(); g.arc(X(z), s, rad, 0, 7); g.lineWidth = rad * 0.35; g.strokeStyle = G.color; g.stroke();
      if (i % 3 === 0) { g.beginPath(); g.arc(X(z), s, rad * 0.4, 0, 7); g.fillStyle = G.color; g.fill(); }
    }
    return;
  }
  if (gr === 'mud') {
    const rr = rng(racer.id + 'mud');
    // two-tone first: light blue lower side
    g.fillStyle = G.color;
    g.beginPath(); for (let z = lay.zMax; z >= lay.zMin; z -= 0.05) g.lineTo(X(z), S(z, 'S0') + 0.02 + 0.04 * Math.sin(z * 3)); g.lineTo(X(lay.zMin), lay.sMax + 0.2); g.lineTo(X(lay.zMax), lay.sMax + 0.2); g.closePath(); g.fill();
    for (let i = 0; i < 26; i++) {
      const z = lay.zMin + 0.1 + rr() * (lay.zMax - lay.zMin - 0.2), s = S(z, 'B') + 0.05 + rr() * 0.55;
      splat(g, X(z), s, 0.03 + rr() * 0.09, rr, rr() < 0.5 ? '#6b4a2b' : '#4e3520');
    }
    return;
  }
  if (gr === 'candy') {
    const rr = rng(racer.id + 'candy');
    // white lower side like icing, scalloped
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(X(lay.zMax), lay.sMax + 0.2);
    for (let z = lay.zMax; z >= lay.zMin; z -= 0.02) { const t = (z * 8) % 1; g.lineTo(X(z), S(z, 'S0') + 0.06 - Math.sin(Math.abs(t) * Math.PI) * 0.06); }
    g.lineTo(X(lay.zMin), lay.sMax + 0.2); g.closePath(); g.fill();
    const cols = ['#d9262c', '#3db54a', '#f7d117'];
    for (let i = 0; i < 16; i++) {
      const z = lay.zMin + 0.2 + rr() * (lay.zMax - lay.zMin - 0.4), s = S(z, 'B') + 0.06 + rr() * 0.5;
      candyPiece(g, X(z), s, 0.05 + rr() * 0.05, cols[i % 3], rr);
    }
    return;
  }
  if (gr === 'wrap') {
    const z0 = det.doorR + 0.25, z1 = det.doorF - 0.2;
    g.fillStyle = G.color;
    g.beginPath(); g.moveTo(X(z0), lay.sMin - 0.1); g.lineTo(X(z0 - 0.12), lay.sMax + 0.1); g.lineTo(X(z0 - 0.42), lay.sMax + 0.1); g.lineTo(X(z0 - 0.3), lay.sMin - 0.1); g.closePath(); g.fill();
    for (let z = lay.zMin; z <= lay.zMax; z += 0.02) { g.fillRect(X(z) - 0.011, S(z, 'B') + 0.05, 0.022, 0.06); }
  }
}

function splat(g, x, y, r, rr, color) {
  g.fillStyle = color; g.globalAlpha = 0.9;
  g.beginPath();
  const n = 10;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = r * (0.6 + rr() * 0.6); g.lineTo(x + Math.cos(a) * k * 1.4, y + Math.sin(a) * k); }
  g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + (rr() - 0.5) * r * 4, y + (rr() - 0.5) * r * 2.5, r * 0.18 * (0.5 + rr()), 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
function candyPiece(g, x, y, r, color, rr) {
  const k = Math.floor(rr() * 3);
  g.save(); g.translate(x, y);
  if (k === 0) { // peppermint swirl
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.fillStyle = color; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, (i * Math.PI) / 3, (i * Math.PI) / 3 + 0.5); g.closePath(); g.fill(); }
    g.strokeStyle = '#7a3d12'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
  } else if (k === 1) { // gumdrop
    g.fillStyle = color; g.beginPath(); g.moveTo(-r, r * 0.6); g.quadraticCurveTo(-r, -r, 0, -r); g.quadraticCurveTo(r, -r, r, r * 0.6); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(-r * 0.35, -r * 0.4, r * 0.18, 0, 7); g.fill();
  } else { // wrapped candy
    g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, r, r * 0.6, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.9, 0); g.lineTo(s * r * 1.7, -r * 0.6); g.lineTo(s * r * 1.7, r * 0.6); g.closePath(); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.15; g.beginPath(); g.moveTo(-r * 0.3, -r * 0.5); g.lineTo(r * 0.3, r * 0.5); g.stroke();
  }
  g.restore();
}
function drawTopGraphic(g, gr, G, racer, lay, R) {
  const rr = rng(racer.id + 'top' + gr);
  if (gr === 'mud') for (let i = 0; i < 14; i++) splat(g, lay.zMin + rr() * (lay.zMax - lay.zMin), (rr() - 0.5) * 1.6, 0.03 + rr() * 0.08, rr, rr() < 0.5 ? '#6b4a2b' : '#4e3520');
  if (gr === 'circles') for (let i = 0; i < 6; i++) { const x = lay.zMin + rr() * (lay.zMax - lay.zMin), y = (rr() - 0.5) * 1.4, r = 0.06 + rr() * 0.12; g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = r * 0.35; g.strokeStyle = G.color; g.stroke(); }
  if (gr === 'candy') {
    // white icing stripe along the centre, candies scattered
    g.fillStyle = '#ffffff';
    g.beginPath(); for (let x = lay.zMin; x <= lay.zMax; x += 0.03) g.lineTo(x, -0.28 - Math.abs(Math.sin(x * 12)) * 0.05); for (let x = lay.zMax; x >= lay.zMin; x -= 0.03) g.lineTo(x, 0.28 + Math.abs(Math.sin(x * 12)) * 0.05); g.closePath(); g.fill();
    const cols = ['#d9262c', '#3db54a', '#f7d117'];
    for (let i = 0; i < 10; i++) candyPiece(g, lay.zMin + 0.2 + rr() * (lay.zMax - lay.zMin - 0.4), (rr() - 0.5) * 1.3, 0.05 + rr() * 0.04, cols[i % 3], rr);
  }
}
function drawToupee(g, P, lay, a) {
  // black vinyl "toupee" on the roof, slightly matte (alpha < 1 marks matte in the shader), with a combed swoosh
  const z0 = a.zRoofBack - 0.05, z1 = a.zHeader - 0.02;
  const pts = [];
  for (let i = 0; i <= 20; i++) { const z = z0 + ((z1 - z0) * i) / 20; pts.push([z, lay.at(z).w.E1 - 0.01 - (i === 20 ? 0.1 : 0)]); }
  for (let i = 20; i >= 0; i--) { const z = z0 + ((z1 - z0) * i) / 20; pts.push([z, -(lay.at(z).w.E1 - 0.01) + Math.sin(i * 0.9) * 0.02]); }
  g.save();
  g.globalCompositeOperation = 'copy';
  P.pathTop(pts); g.fillStyle = 'rgba(14,12,12,0.45)'; g.fill();
  g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 30; i++) { P.pathTop([[z0 + 0.05, -0.6 + i * 0.04], [z1 - 0.1, -0.5 + i * 0.04 + 0.12]], false); g.strokeStyle = 'rgba(60,55,55,0.35)'; g.lineWidth = 1.2; g.stroke(); }
  g.restore();
}
function drawCandyNumber(g, num, h) {
  // number drawn as red-and-white candy cane strokes
  g.save();
  drawNumber(g, num, h, { fill: '#ffffff', outline: '#7a1010', skew: 0.1, weight: 0.2 });
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = '#d9262c'; g.lineWidth = h * 0.06;
  for (let x = -h * 3; x < h * 3; x += h * 0.16) { g.beginPath(); g.moveTo(x, -h); g.lineTo(x + h * 1.2, h); g.stroke(); }
  g.restore();
}
function drawHeadlight(g, sgn, l, racer, spec) {
  // photo-style headlight sticker: swept rounded lens, silver/white gradient, two projector reflectors, thin dark rim
  const x0 = sgn * (l.x - l.w / 2), x1 = sgn * (l.x + l.w / 2), y0 = -(l.y + l.h / 2), y1 = -(l.y - l.h / 2);
  const sl = -(l.slant || 0) * sgn * 1.0;
  const r = l.h * 0.35;
  const path = (inset) => {
    const ix = sgn * inset, iy = inset;
    const pts = [[x0 + ix, y0 + iy + sl * 0.15], [x1 - ix, y0 + iy + sl], [x1 - ix, y1 - iy + sl * 0.7], [x0 + ix, y1 - iy]];
    g.beginPath(); g.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    for (let i = 1; i <= 4; i++) { const p = pts[i % 4], q = pts[(i + 1) % 4]; g.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r); }
    g.closePath();
  };
  g.save();
  path(0); g.fillStyle = '#2a2d31'; g.fill();
  path(0.008);
  const grd = g.createLinearGradient(0, y0 + sl, 0, y1);
  grd.addColorStop(0, '#fdfdfd'); grd.addColorStop(0.35, '#d9dee3'); grd.addColorStop(0.7, '#a9b2bb'); grd.addColorStop(1, '#e9edf0');
  g.fillStyle = grd; g.fill();
  g.save(); path(0.008); g.clip();
  const cy = (y0 + y1) / 2 + sl * 0.5;
  for (const k of [0.27, 0.7]) {
    const lx = x0 + (x1 - x0) * k, ly = cy + sl * (k - 0.5) * 0.8, rr = l.h * 0.3;
    const rg = g.createRadialGradient(lx - rr * 0.3, ly - rr * 0.3, rr * 0.1, lx, ly, rr);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.55, '#e3e8ec'); rg.addColorStop(0.8, '#8e99a3'); rg.addColorStop(1, '#5d6670');
    g.beginPath(); g.arc(lx, ly, rr, 0, 7); g.fillStyle = rg; g.fill();
    g.beginPath(); g.arc(lx, ly, rr * 0.38, 0, 7); g.fillStyle = '#c3cbd2'; g.fill();
  }
  // amber turn-signal strip at the outer end + highlight streak
  g.fillStyle = 'rgba(255,170,40,0.85)'; g.fillRect(Math.min(x1, x1 - sgn * l.w * 0.1), y0 - 0.2, l.w * 0.1, 0.5);
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = l.h * 0.06; g.beginPath(); g.moveTo(x0 + (x1 - x0) * 0.08, y0 + l.h * 0.18 + sl * 0.2); g.lineTo(x0 + (x1 - x0) * 0.9, y0 + l.h * 0.18 + sl * 0.9); g.stroke();
  g.restore();
  if (spec.lampNum) { g.save(); fitText(g, String(racer.number), x0 + (x1 - x0) * 0.48, cy, l.w * 0.3, l.h * 0.45, { fill: spec.num.fill, stroke: spec.num.outline || '#111', strokeW: 0.008 }); g.restore(); }
  g.restore();
}
function drawTaillight(g, sgn, l, racer, spec) {
  const x0 = sgn * (l.x - l.w / 2), x1 = sgn * (l.x + l.w / 2), y0 = -(l.y + l.h / 2), y1 = -(l.y - l.h / 2);
  g.save();
  g.beginPath(); g.rect(Math.min(x0, x1), y0, Math.abs(x1 - x0), l.h);
  g.fillStyle = '#2a0303'; g.fill(); g.clip();
  const grd = g.createLinearGradient(0, y0, 0, y1); grd.addColorStop(0, '#ff5a4a'); grd.addColorStop(0.5, '#c4100c'); grd.addColorStop(1, '#7a0606');
  g.fillStyle = grd; g.fillRect(Math.min(x0, x1) + 0.01, y0 + 0.01, Math.abs(x1 - x0) - 0.02, l.h - 0.02);
  g.strokeStyle = 'rgba(40,0,0,0.6)'; g.lineWidth = 0.006;
  for (let i = 1; i < 5; i++) { const x = x0 + ((x1 - x0) * i) / 5; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  if (spec.lampNum) fitText(g, String(racer.number), (x0 + x1) / 2, (y0 + y1) / 2, l.w * 0.3, l.h * 0.6, { fill: '#ffffff', stroke: '#111', strokeW: 0.006 });
  g.restore();
}
