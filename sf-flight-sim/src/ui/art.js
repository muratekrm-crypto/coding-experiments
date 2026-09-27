// Vector art for the UI (inline SVG — no image files): icons, aircraft blueprint illustrations,
// mission thumbnails. Icons use a 24×24 stroke style (currentColor).

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function svgEl(markup, cls = '') {
  const tpl = document.createElementNS(NS, 'svg');
  tpl.innerHTML = markup;
  return tpl;
}

// ---- icons ----------------------------------------------------------------------------------
const P = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const ICONS = {
  plane: P('M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0v4.7l-8 5v2l8-2.5v5l-2.2 1.6V21l3.7-1 3.7 1v-1.4L13 18v-5z', 'fill="currentColor" stroke="none"'),
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  sliders: P('M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1') + '<circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  check: P('M4 12.5l5 5L20 6.5', 'stroke-width="3"'),
  play: P('M7 4.5v15l12.5-7.5z', 'fill="currentColor" stroke="none"'),
  help: '<circle cx="12" cy="12" r="9"/>' + P('M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4') + '<circle cx="12" cy="17.3" r="0.6" fill="currentColor"/>',
  close: P('M6 6l12 12M18 6L6 18'),
  plus: P('M12 5v14M5 12h14'),
  minus: P('M5 12h14'),
  crosshair: '<circle cx="12" cy="12" r="7"/>' + P('M12 2v4M12 18v4M2 12h4M18 12h4'),
  sunrise: P('M12 3v5M8.5 6.5L12 3l3.5 3.5M4 20h16M6 16a6 6 0 0 1 12 0'),
  sunset: P('M12 8V3M8.5 4.5L12 8l3.5-3.5M4 20h16M6 16a6 6 0 0 1 12 0'),
  sun: '<circle cx="12" cy="12" r="4"/>' + P('M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4'),
  moon: P('M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'),
  gear: '<circle cx="12" cy="16" r="4"/><circle cx="12" cy="16" r="1.3" fill="currentColor"/>' + P('M12 12V4M8 4h8'),
  flaps: P('M3 9h13l5 2M3 9l2 3h9l5 5'),
  flapsUp: P('M6 15l6-6 6 6'),
  flapsDown: P('M6 9l6 6 6-6'),
  alert: P('M12 3.5L2.8 19.5h18.4z') + P('M12 10v4.5') + '<circle cx="12" cy="17" r="0.7" fill="currentColor"/>',
  wheel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>' + P('M12 4v5M12 15v5M4 12h5M15 12h5'),
  camera: P('M3 8.5A1.5 1.5 0 0 1 4.5 7h2.8L9 4.8h6L16.7 7h2.8A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z') + '<circle cx="12" cy="13" r="3.6"/>',
  eye: P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z') + '<circle cx="12" cy="12" r="3"/>',
  eyeOff: P('M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.3 6.8C3.9 8.5 2.5 12 2.5 12S6 18.5 12 18.5c1.7 0 3.2-.5 4.5-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2'),
  brake: '<circle cx="12" cy="12" r="8.5"/>' + P('M9.5 16.5v-9h3.2a2.6 2.6 0 0 1 0 5.2H9.5'),
  lights: P('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'),
  map: P('M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z') + P('M9 4v13.5M15 6.5V20'),
  menu: P('M9 5v14M15 5v14', 'stroke-width="3"'),
  pause: P('M8.5 5v14M15.5 5v14', 'stroke-width="3"'),
  restart: P('M4 12a8 8 0 1 0 2.4-5.7L4 8.6M4 4v4.6h4.6'),
  home: P('M3.5 11L12 4l8.5 7M5.5 9.5V20h13V9.5'),
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/>' + P('M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7 14h10'),
  gamepad: P('M7 8h10a4.5 4.5 0 0 1 4.3 5.8l-1 3.3a2.2 2.2 0 0 1-3.8.8L14.4 16H9.6l-2.1 1.9a2.2 2.2 0 0 1-3.8-.8l-1-3.3A4.5 4.5 0 0 1 7 8z') + P('M7.5 11v3M6 12.5h3M16 11.5h.01M18 13h.01'),
  mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/>' + P('M12 7v3'),
  touch: P('M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.8-2.4L4.5 15.8a1.6 1.6 0 0 1 2.4-2L9 15.5'),
  globe: '<circle cx="12" cy="12" r="9"/>' + P('M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'),
  speedbrake: P('M3 14h8l8-6M11 14l7 3'),
  clock: '<circle cx="12" cy="12" r="9"/>' + P('M12 7v5l3.5 2'),
  info: '<circle cx="12" cy="12" r="9"/>' + P('M12 11v6') + '<circle cx="12" cy="7.8" r="0.7" fill="currentColor"/>',
  runway: P('M9 21L10.5 3M15 21L13.5 3M12 5v2M12 10v2.5M12 16v3'),
  gate: P('M3 20h18M5 20V9l7-4 7 4v11M9 20v-5h6v5'),
  approach: P('M3 20h18M4 17L16 7') + P('M18.5 4.8l-4.2 1.4 2.9 2.9z', 'fill="currentColor"'),
  air: P('M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0v4.7l-8 5v2l8-2.5v5l-2.2 1.6V21l3.7-1 3.7 1v-1.4L13 18v-5z', 'fill="currentColor" stroke="none"'),
  crash: P('M12 2.5l1.9 5.2 5.4-1.8-2.6 5 4.8 3-5.6.7.4 5.7-4.3-3.7-4.3 3.7.4-5.7-5.6-.7 4.8-3-2.6-5 5.4 1.8z'),
  flag: P('M5 21V4M5 4h11l-2 4 2 4H5'),
  trophy: P('M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7M10 17h4'),
  chevron: P('M9 6l6 6-6 6'),
};

/** Returns a new <svg> icon element. */
export function icon(name, cls = '') {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', 'currentColor');
  el.setAttribute('stroke-width', '2');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('aria-hidden', 'true');
  if (cls) el.setAttribute('class', cls);
  el.innerHTML = ICONS[name] ?? ICONS.info;
  return el;
}

/** Five-point star (filled gold when `on`). */
export function star(on) {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  if (on) el.setAttribute('class', 'on');
  const fill = on ? '#ffc940' : 'rgba(255,255,255,0.14)';
  const stroke = on ? '#ffe08a' : 'rgba(255,255,255,0.22)';
  el.innerHTML = `<path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8l-5.8 3.3 1.4-6.4-4.9-4.4 6.5-.7z" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`;
  return el;
}

/** App logo: Golden Gate tower silhouette. */
export function logo() {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 32 32');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <path d="M9 27V6.5M23 27V6.5M7.5 10h3M21.5 10h3M7.5 15.5h3M21.5 15.5h3" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M1.5 12.5Q9 6.5 9 6.5T16 20t7-13.5 7.5 6" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>
    <path d="M1.5 22.5h29" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
  return el;
}

// ---- aircraft blueprints ------------------------------------------------------------------------
// Top-view planforms in a 100×100 box (nose up, true-ish proportions), shown diagonally in the card.
const PLANFORMS = {
  c172: {
    accent: '#d8463b',
    body: ['#f7f9fc', '#aab5c3'],
    parts: [
      // horizontal tail, wing, fuselage, fin, windows, prop
      ['M36,78 L64,78 L66.5,85.5 L33.5,85.5 Z', 'body'],
      ['M4,33 Q3,33 3,34.2 L3,41.8 Q3,43 4,43 L96,43 Q97,43 97,41.8 L97,34.2 Q97,33 96,33 Z', 'body'],
      ['M50,13 C53,13 55,16 55.5,20 L56,31 L55.5,46 L51.6,85 L48.4,85 L44.5,46 L44,31 L44.5,20 C45,16 47,13 50,13 Z', 'body'],
      ['M49.3,70 L50.7,70 L50.9,88 L49.1,88 Z', 'accent'],
      ['M46,44 L54,44 L53.2,51 L46.8,51 Z', 'glass'],
      ['M3,36.5 L97,36.5', 'stripe'],
      ['M41,12 L59,12', 'prop'],
    ],
  },
  b737: {
    accent: '#d8463b',
    body: ['#f7f9fc', '#a3afbf'],
    parts: [
      ['M54.4,38 L92.5,59 L92.5,62.5 L67,60.5 L54.4,57 Z', 'body'],
      ['M45.6,38 L7.5,59 L7.5,62.5 L33,60.5 L45.6,57 Z', 'body'],
      ['M52,82 L67,91 L67,93.6 L52,91.6 Z', 'body'],
      ['M48,82 L33,91 L33,93.6 L48,91.6 Z', 'body'],
      ['M61,35.5 Q63.5,34.5 66,35.5 L66,46.5 Q63.5,47.5 61,46.5 Z', 'engine'],
      ['M39,35.5 Q36.5,34.5 34,35.5 L34,46.5 Q36.5,47.5 39,46.5 Z', 'engine'],
      ['M50,3 C53.4,3 54.4,8 54.4,14 L54.4,78 C54.4,86 52.4,93.5 50,97 C47.6,93.5 45.6,86 45.6,78 L45.6,14 C45.6,8 46.6,3 50,3 Z', 'body'],
      ['M49.2,77 L50.8,77 L50.9,97 L49.1,97 Z', 'accent'],
      ['M47.6,8.5 Q50,6.5 52.4,8.5 L52,10.5 Q50,9.5 48,10.5 Z', 'glass'],
      ['M92.5,59 L92.5,62.5 M7.5,59 L7.5,62.5', 'stripe'],
    ],
  },
  fa18: {
    accent: '#d8463b',
    body: ['#c3ccd7', '#6f7c8c'],
    parts: [
      ['M58.5,44 L82.5,57.5 L82.5,63.5 L57,68 Z', 'body'],
      ['M41.5,44 L17.5,57.5 L17.5,63.5 L43,68 Z', 'body'],
      ['M56,78 L68.5,86 L68.5,91.5 L56,91.5 Z', 'body'],
      ['M44,78 L31.5,86 L31.5,91.5 L44,91.5 Z', 'body'],
      ['M50,4 C51.6,8 52.8,14 53.2,20 L53.8,27 L56.5,33 L58.5,42 L57.5,62 L57,88 L43,88 L42.5,62 L41.5,42 L43.5,33 L46.2,27 L46.8,20 C47.2,14 48.4,8 50,4 Z', 'body'],
      ['M55.5,63 L57.5,63 L61.5,85 L59.5,85 Z', 'accent'],
      ['M44.5,63 L42.5,63 L38.5,85 L40.5,85 Z', 'accent'],
      ['M50,15.5 C51.8,15.5 52.3,20 52.3,23 C52.3,27 51.3,29.5 50,29.5 C48.7,29.5 47.7,27 47.7,23 C47.7,20 48.2,15.5 50,15.5 Z', 'glass'],
      ['M83.5,52 L83.5,67 M16.5,52 L16.5,67', 'missile'],
      ['M46,88 L46,93.5 M54,88 L54,93.5', 'nozzle'],
    ],
  },
};

/**
 * Blueprint-style aircraft illustration (top view, diagonal pose, soft ground shadow).
 * Unknown ids get the C172 silhouette.
 */
export function aircraftArt(id) {
  const pf = PLANFORMS[id] ?? PLANFORMS.c172;
  const n = ++uid;
  const g = `sfg${n}`;
  const parts = pf.parts
    .map(([d, kind]) => {
      switch (kind) {
        case 'body':
          return `<path d="${d}" fill="url(#${g}b)" stroke="rgba(255,255,255,.85)" stroke-width=".5"/>`;
        case 'engine':
          return `<path d="${d}" fill="url(#${g}e)" stroke="rgba(255,255,255,.7)" stroke-width=".4"/>`;
        case 'accent':
          return `<path d="${d}" fill="${pf.accent}"/>`;
        case 'glass':
          return `<path d="${d}" fill="#1d2a3a" opacity=".85"/>`;
        case 'stripe':
          return `<path d="${d}" stroke="${pf.accent}" stroke-width="1.1" fill="none" opacity=".9"/>`;
        case 'prop':
          return `<path d="${d}" stroke="#2a3441" stroke-width="1.6" stroke-linecap="round"/><circle cx="50" cy="12.5" r="1.6" fill="#2a3441"/>`;
        case 'missile':
          return `<path d="${d}" stroke="#e8edf3" stroke-width="1.3" stroke-linecap="round"/>`;
        case 'nozzle':
          return `<path d="${d}" stroke="#3a4350" stroke-width="3.2" stroke-linecap="round"/>`;
        default:
          return '';
      }
    })
    .join('');
  const shadow = pf.parts
    .filter(([, k]) => k === 'body' || k === 'engine')
    .map(([d]) => `<path d="${d}"/>`)
    .join('');
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 200 120');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <defs>
      <linearGradient id="${g}b" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${pf.body[0]}"/><stop offset="1" stop-color="${pf.body[1]}"/>
      </linearGradient>
      <linearGradient id="${g}e" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#8c97a6"/><stop offset=".5" stop-color="#e3e8ef"/><stop offset="1" stop-color="#7a8595"/>
      </linearGradient>
      <radialGradient id="${g}r" cx=".5" cy=".55" r=".6">
        <stop offset="0" stop-color="rgba(255,255,255,.10)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/>
      </radialGradient>
      <pattern id="${g}p" width="10" height="10" patternUnits="userSpaceOnUse">
        <path d="M10 0H0V10" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="200" height="120" fill="url(#${g}p)"/>
    <ellipse cx="100" cy="64" rx="86" ry="50" fill="url(#${g}r)"/>
    <g transform="translate(106 72) rotate(45) scale(1.02) translate(-50 -50)" fill="rgba(0,0,0,.38)">${shadow}</g>
    <g transform="translate(97 58) rotate(45) scale(1.02) translate(-50 -50)">${parts}</g>`;
  return el;
}

// ---- mission thumbnails ----------------------------------------------------------------------
const MISSION_ART = {
  free: `
    <rect width="64" height="64" fill="url(#SKY)"/>
    <path d="M0 50 Q16 44 30 48 T64 46 V64 H0Z" fill="#1d3a52"/>
    <path d="M44 22l-10 3-9-5-2 1 6 6-7 2-3-2-2 1 3 4 9-1 9 1 8-4c2-1 1-3-2-2z" fill="#fff"/>`,
  'gg-under': `
    <rect width="64" height="64" fill="url(#SKY)"/>
    <rect y="46" width="64" height="18" fill="#1e4966"/>
    <path d="M0 24 Q16 38 32 38 T64 24" fill="none" stroke="#e0523f" stroke-width="1.4"/>
    <path d="M14 14v34M50 14v34" stroke="#c0362c" stroke-width="4"/>
    <path d="M14 14 Q32 40 50 14" fill="none" stroke="#e0523f" stroke-width="1.6"/>
    <path d="M-2 30 Q7 22 14 14 M50 14 Q57 22 66 30" fill="none" stroke="#e0523f" stroke-width="1.6"/>
    <rect x="0" y="36" width="64" height="3" fill="#b3372c"/>
    <path d="M38 43l-7 1.5-5-3-1.2.6 3 3.6-4 .9-1.6-1.1-1 .5 1.6 2.4 5-.4 5 .4 4.7-2.3c1.2-.6.7-1.9-1.4-1.3z" fill="#fff"/>`,
  alcatraz: `
    <rect width="64" height="64" fill="#1b4462"/>
    <ellipse cx="32" cy="34" rx="22" ry="15" fill="none" stroke="#ffd166" stroke-width="1.6" stroke-dasharray="3 3"/>
    <path d="M18 38 Q24 30 34 31 T47 36 Q40 41 30 41 T18 38z" fill="#6b7a4a"/>
    <path d="M27 31h10v5H27z" fill="#d9d2c0"/><path d="M38 22h2v9h-2z" fill="#e8e3d6"/><path d="M37.5 21h3v2h-3z" fill="#ffd166"/>
    <circle cx="10" cy="34" r="3" fill="none" stroke="#ff7a59" stroke-width="1.6"/>
    <circle cx="54" cy="34" r="3" fill="none" stroke="#ff7a59" stroke-width="1.6"/>
    <circle cx="32" cy="19" r="3" fill="none" stroke="#ff7a59" stroke-width="1.6"/>`,
  'bay-bridge': `
    <rect width="64" height="64" fill="url(#SKY)"/>
    <rect y="44" width="64" height="20" fill="#1e4966"/>
    <path d="M10 12v32M28 12v32M40 12v32M58 12v32" stroke="#c9d2dc" stroke-width="2.6"/>
    <path d="M-4 30 Q4 22 10 12 Q19 32 28 12 M40 12 Q49 32 58 12 Q62 22 68 30" fill="none" stroke="#dfe6ee" stroke-width="1.2"/>
    <rect x="0" y="30" width="64" height="3" fill="#aeb8c3"/>
    <path d="M26 39l-7 1.5-5-3-1.2.6 3 3.6-4 .9-1.6-1.1-1 .5 1.6 2.4 5-.4 5 .4 4.7-2.3c1.2-.6.7-1.9-1.4-1.3z" fill="#fff"/>`,
  'sfo-28l': `
    <rect width="64" height="64" fill="url(#SKY)"/>
    <path d="M0 40 H64 V64 H0Z" fill="#2e4a3a"/>
    <path d="M24 64 L29 40 H35 L40 64Z" fill="#3a4048"/>
    <path d="M32 44v3M32 50v4M32 57v5" stroke="#fff" stroke-width="1.2"/>
    <text x="32" y="63" text-anchor="middle" font-size="6" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">28L</text>
    <path d="M29.5 41.5l-3 .6-2-1.2-.5.3 1.2 1.4-1.6.4-.6-.4-.4.2.6 1 2-.2 2 .2 1.9-.9c.5-.3.3-.8-.6-.5z" fill="#fff" transform="translate(4 -14) scale(1.6)"/>
    <path d="M40 18 L32 40" stroke="#ffd166" stroke-width="1" stroke-dasharray="2 2"/>`,
  downtown: `
    <rect width="64" height="64" fill="url(#SKY)"/>
    <path d="M6 64V40h6v24M13 64V30h7v34M22 64V14l4-8 4 8v50M32 64V36h6v28M40 64V22l3-4 3 4v42M48 64V34h7v30M56 64V44h6v20" fill="#26374a"/>
    <path d="M26 6l-4 8h8z" fill="#c9d2dc"/>
    <path d="M2 50 Q12 26 20 40 T36 30 T52 42 T64 26" fill="none" stroke="#ffd166" stroke-width="1.5" stroke-dasharray="3 2"/>`,
};

/** 64×64 mission thumbnail. */
export function missionArt(id) {
  const n = ++uid;
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 64 64');
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    `<defs><linearGradient id="sky${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d5f8a"/><stop offset="1" stop-color="#e59a6b"/></linearGradient></defs>` +
    (MISSION_ART[id] ?? MISSION_ART.free).replace(/url\(#SKY\)/g, `url(#sky${n})`);
  return el;
}

export { svgEl };
