// Procedural SVG illustration of the Golden Gate (loading-screen hero base layer, no network needed).
// heroSVG(variant) -> SVG markup string. Variants: 'golden' (sunset), 'fog' (morning marine layer), 'night'.
// Pure string code (no DOM) so tools/H/render_heroes.mjs can rasterize the same art into placeholder JPGs.

const PAL = {
  golden: { sky: ['#0f1a33', '#2b3a66', '#8a5a78', '#f08a4b', '#ffc27a'], sun: '#fff1c9', glow: '#ffb46a', hillFar: '#6d5c7d', hillMid: '#3c3552',
    hillNear: '#1d1a2b', bridge: '#15131f', water: ['#6b4f63', '#2a2438', '#0e0d17'], fog: '#f6d9c2', fogA: 0.55, lights: 0, stars: 0 },
  fog: { sky: ['#5f7fa8', '#8fa9c7', '#bfcad6', '#e7e1d8', '#f3e9dc'], sun: '#fffaf0', glow: '#fff3dd', hillFar: '#9aa7b8', hillMid: '#6f7d92',
    hillNear: '#3a4353', bridge: '#8e3a2a', water: ['#9fb0c2', '#62758c', '#2c3747'], fog: '#ffffff', fogA: 0.9, lights: 0, stars: 0 },
  night: { sky: ['#02040b', '#06112a', '#0d2148', '#1d3565', '#3b4f7c'], sun: '#dfe8ff', glow: '#6d86c4', hillFar: '#15203a', hillMid: '#0c1426',
    hillNear: '#060a14', bridge: '#05070d', water: ['#1a2a4a', '#0b1428', '#03060e'], fog: '#8fa3cc', fogA: 0.28, lights: 1, stars: 1 },
};

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function heroSVG(variant = 'golden') {
  const p = PAL[variant] || PAL.golden, R = rng(variant.length * 7919 + 17);
  const W = 1920, H = 1080, deckY = 612, waterY = 700;
  const T1 = 700, T2 = 1400, top = 300;                 // tower centres / top
  const sunX = variant === 'night' ? 1560 : 1120, sunY = variant === 'night' ? 210 : variant === 'fog' ? 420 : 560;
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`);
  o.push('<defs>');
  o.push(`<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${p.sky.map((c, i) => `<stop offset="${[0, 0.28, 0.5, 0.66, 0.72][i]}" stop-color="${c}"/>`).join('')}</linearGradient>`);
  o.push(`<radialGradient id="sun" cx="${sunX}" cy="${sunY}" r="520" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${p.sun}" stop-opacity="1"/><stop offset="0.06" stop-color="${p.glow}" stop-opacity="0.9"/><stop offset="0.35" stop-color="${p.glow}" stop-opacity="0.25"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>`);
  o.push(`<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.water[0]}"/><stop offset="0.35" stop-color="${p.water[1]}"/><stop offset="1" stop-color="${p.water[2]}"/></linearGradient>`);
  o.push(`<linearGradient id="refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.glow}" stop-opacity="0.75"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></linearGradient>`);
  o.push(`<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[3]}" stop-opacity="0"/><stop offset="1" stop-color="${p.sky[3]}" stop-opacity="0.55"/></linearGradient>`);
  o.push('<filter id="blur40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>');
  o.push('<filter id="blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>');
  o.push('<filter id="blur3"><feGaussianBlur stdDeviation="2.5"/></filter>');
  o.push('</defs>');
  o.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  if (p.stars) for (let i = 0; i < 160; i++) o.push(`<circle cx="${(R() * W).toFixed(0)}" cy="${(R() * 520).toFixed(0)}" r="${(0.6 + R() * 1.2).toFixed(1)}" fill="#fff" opacity="${(0.25 + R() * 0.6).toFixed(2)}"/>`);
  o.push(`<rect width="${W}" height="${H}" fill="url(#sun)"/>`);
  if (variant === 'night') o.push(`<circle cx="${sunX}" cy="${sunY}" r="24" fill="#eef2ff"/><circle cx="${sunX - 7}" cy="${sunY - 5}" r="5" fill="#cfd6ea"/><circle cx="${sunX + 8}" cy="${sunY + 7}" r="3.5" fill="#d4dbee"/>`);
  else o.push(`<circle cx="${sunX}" cy="${sunY}" r="${variant === 'fog' ? 48 : 38}" fill="${p.sun}" opacity="${variant === 'fog' ? 0.55 : 0.95}"/>`);
  // Far hills (Marin Headlands) with haze
  const hill = (pts, fill, op = 1) => o.push(`<path d="M${pts.map((q) => q.join(' ')).join(' L')} Z" fill="${fill}" opacity="${op}"/>`);
  hill([[0, 560], [140, 520], [300, 470], [430, 455], [560, 490], [700, 520], [860, 540], [1020, 560], [1200, 575], [1400, 560], [1560, 520], [1700, 480], [1820, 470], [1920, 490], [1920, 700], [0, 700]], p.hillFar, 0.9);
  o.push(`<rect y="430" width="${W}" height="270" fill="url(#haze)"/>`);
  hill([[0, 600], [120, 575], [260, 560], [380, 585], [460, 612], [520, 640], [520, 700], [0, 700]], p.hillMid);
  hill([[1560, 700], [1620, 640], [1700, 600], [1800, 575], [1920, 560], [1920, 700]], p.hillMid);
  // Fog bank behind the bridge
  for (let i = 0; i < 9; i++) {
    const cx = 620 + i * 170 + R() * 60, cy = 640 + R() * 40, rx = 220 + R() * 160, ry = 38 + R() * 26;
    o.push(`<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" fill="${p.fog}" opacity="${(p.fogA * (0.6 + R() * 0.4)).toFixed(2)}" filter="url(#blur40)"/>`);
  }
  if (variant === 'fog') for (let i = 0; i < 6; i++) o.push(`<ellipse cx="${300 + i * 300}" cy="${540 + R() * 60}" rx="340" ry="60" fill="#fff" opacity="0.55" filter="url(#blur40)"/>`);
  // Water
  o.push(`<rect y="${waterY}" width="${W}" height="${H - waterY}" fill="url(#water)"/>`);
  if (variant !== 'night' || true) o.push(`<ellipse cx="${sunX}" cy="${waterY + 170}" rx="${variant === 'night' ? 70 : 150}" ry="190" fill="url(#refl)" opacity="${variant === 'fog' ? 0.35 : 0.8}" filter="url(#blur14)"/>`);
  for (let i = 0; i < 70; i++) {
    const y = waterY + 8 + Math.pow(R(), 1.6) * (H - waterY - 10), w = 20 + R() * 140 * (0.4 + (y - waterY) / 380), x = sunX + (R() - 0.5) * (260 + (y - waterY) * 1.4);
    o.push(`<rect x="${(x - w / 2).toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${(1.2 + (y - waterY) / 180).toFixed(1)}" rx="1" fill="${p.sun}" opacity="${(0.08 + R() * 0.25).toFixed(2)}"/>`);
  }
  // Bridge: cables, suspenders, deck, towers
  const b = p.bridge, cy = 2 * (deckY - 12) - top;       // quadratic control y so the mid-span cable dips to the deck
  const q = (x0, y0, cx, cyy, x1, y1, t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cyy + t * t * y1];
  const sus = [];
  for (let i = 1; i < 60; i++) { const [x, y] = q(T1, top + 8, (T1 + T2) / 2, cy, T2, top + 8, i / 60); sus.push(`M${x.toFixed(1)} ${y.toFixed(1)}V${deckY}`); }
  for (let i = 1; i < 18; i++) { const [x, y] = q(T1, top + 8, 560, 520, 360, deckY, i / 18); sus.push(`M${x.toFixed(1)} ${y.toFixed(1)}V${deckY}`); }
  for (let i = 1; i < 18; i++) { const [x, y] = q(T2, top + 8, 1540, 520, 1740, deckY, i / 18); sus.push(`M${x.toFixed(1)} ${y.toFixed(1)}V${deckY}`); }
  o.push(`<path d="${sus.join('')}" stroke="${b}" stroke-width="1.3" opacity="0.8"/>`);
  o.push(`<path d="M${T1} ${top + 8} Q${(T1 + T2) / 2} ${cy} ${T2} ${top + 8} M${T1} ${top + 8} Q560 520 360 ${deckY} M${T2} ${top + 8} Q1540 520 1740 ${deckY}" stroke="${b}" stroke-width="5" fill="none"/>`);
  o.push(`<rect x="250" y="${deckY}" width="1560" height="10" fill="${b}"/><rect x="250" y="${deckY + 10}" width="1560" height="9" fill="${b}" opacity="0.75"/>`);
  for (let x = 262; x < 1800; x += 24) o.push(`<path d="M${x} ${deckY + 10}l12 9l12 -9" stroke="${b}" stroke-width="1.4" fill="none" opacity="0.9"/>`);
  o.push(`<path d="M250 ${deckY + 10} L150 ${deckY + 40} L0 ${deckY + 70} L0 ${deckY + 60} L150 ${deckY + 30} Z" fill="${b}"/>`);
  for (const [px, ph] of [[300, 90], [360, 80], [1760, 80], [1700, 88]]) o.push(`<rect x="${px - 5}" y="${deckY + 18}" width="10" height="${ph}" fill="${b}"/>`);
  const tower = (x) => {
    const legW = 17, gap = 30, x0 = x - gap / 2 - legW, x1 = x + gap / 2;
    const s = [];
    s.push(`<path d="M${x0} ${waterY + 6} L${x0 + 2} ${top} L${x0 + legW - 1} ${top} L${x0 + legW} ${waterY + 6} Z M${x1} ${waterY + 6} L${x1 + 1} ${top} L${x1 + legW - 2} ${top} L${x1 + legW} ${waterY + 6} Z" fill="${b}"/>`);
    for (const [yy, hh] of [[top, 14], [top + 70, 12], [top + 150, 12], [top + 230, 12], [deckY - 10, 26]]) s.push(`<rect x="${x0 + 2}" y="${yy}" width="${gap + 2 * legW - 4}" height="${hh}" fill="${b}"/>`);
    for (const yy of [top - 10, top + 58, top + 138]) s.push(`<rect x="${x0 + 3}" y="${yy}" width="${legW - 4}" height="10" fill="${b}"/><rect x="${x1 + 2}" y="${yy}" width="${legW - 4}" height="10" fill="${b}"/>`);
    s.push(`<rect x="${x0 - 14}" y="${waterY - 4}" width="${gap + 2 * legW + 28}" height="18" fill="${b}"/>`);
    if (p.lights) s.push(`<circle cx="${x0 + legW / 2}" cy="${top - 14}" r="4" fill="#ff3b30"/><circle cx="${x1 + legW / 2}" cy="${top - 14}" r="4" fill="#ff3b30"/><circle cx="${x}" cy="${top - 10}" r="18" fill="#ff3b30" opacity="0.25" filter="url(#blur14)"/>`);
    return s.join('');
  };
  o.push(tower(T1), tower(T2));
  if (p.lights) {
    for (let x = 270; x < 1800; x += 38) o.push(`<circle cx="${x}" cy="${deckY - 3}" r="2.4" fill="#ffd79a"/>`);
    o.push(`<rect x="250" y="${deckY - 12}" width="1560" height="18" fill="#ffc977" opacity="0.18" filter="url(#blur14)"/>`);
    for (let i = 0; i < 90; i++) o.push(`<rect x="${(R() * 1920).toFixed(0)}" y="${(waterY + 10 + R() * 360).toFixed(0)}" width="${(4 + R() * 30).toFixed(0)}" height="1.5" fill="#ffd79a" opacity="${(0.05 + R() * 0.2).toFixed(2)}"/>`);
  }
  // Foreground cliffs (Presidio / Fort Point) + a small aircraft for scale
  hill([[0, 660], [70, 640], [150, 650], [210, 690], [260, 760], [300, 1080], [0, 1080]], p.hillNear);
  hill([[1920, 760], [1830, 720], [1760, 730], [1700, 790], [1660, 1080], [1920, 1080]], p.hillNear);
  const px = 1500, py = variant === 'night' ? 380 : 250;
  o.push(`<g transform="translate(${px} ${py}) rotate(-6) scale(1.3)" fill="${variant === 'fog' ? '#3a4353' : '#11101a'}"><path d="M-34 0 L26 -2 Q34 -1 36 2 Q34 4 26 4 L-30 4 Z"/><path d="M-6 -3 L6 -3 L10 -5 L-2 -5 Z"/><path d="M-10 -2 L-12 -3 L-36 -3 L-36 -1 Z"/><path d="M-30 0 L-38 -9 L-34 -9 L-24 0 Z"/><path d="M-4 2 L4 2 L-8 16 L-12 16 Z" opacity="0.9"/></g>`);
  if (variant === 'night') o.push(`<circle cx="${px - 40}" cy="${py + 6}" r="3" fill="#ff4d4d"/><circle cx="${px + 44}" cy="${py - 6}" r="2.5" fill="#fff"/>`);
  o.push('</svg>');
  return o.join('');
}
