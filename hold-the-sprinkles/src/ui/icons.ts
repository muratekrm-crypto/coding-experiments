// Icons drawn as inline SVG (the bundled fonts have no arrows or stars; see
// decision D6). Colours come from the palette through currentColor and CSS.

const svg = (viewBox: string, body: string, cls = ''): string =>
  `<svg class="icon ${cls}" viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;

/** A canvas apron pouch with a drawstring; the fill rect is clipped to the bag. */
export const POUCH = svg(
  '0 0 40 40',
  `<defs><clipPath id="pouch-clip"><path d="M9 14 C7 24 8 33 13 36 L27 36 C32 33 33 24 31 14 Z"/></clipPath></defs>
   <path d="M9 14 C7 24 8 33 13 36 L27 36 C32 33 33 24 31 14 Z" fill="#FAFAF7"/>
   <rect class="pouch-fill" x="0" y="36" width="40" height="0" clip-path="url(#pouch-clip)"/>
   <path d="M9 14 C7 24 8 33 13 36 L27 36 C32 33 33 24 31 14 Z" fill="none" stroke="#3B2218" stroke-width="2.6" stroke-linejoin="round"/>
   <path d="M8 14 L32 14" stroke="#3B2218" stroke-width="3" stroke-linecap="round"/>
   <path d="M15 14 C13 9 17 6 20 9 C23 6 27 9 25 14" fill="none" stroke="#D7263D" stroke-width="2.2" stroke-linecap="round"/>`,
  'icon-pouch',
);

/** Plating tweezers, tips to the upper right. */
export const TWEEZERS = svg(
  '0 0 40 40',
  `<path d="M6 34 L31 7" stroke="#3B2218" stroke-width="6.5" stroke-linecap="round"/>
   <path d="M6 34 L34 11" stroke="#3B2218" stroke-width="6.5" stroke-linecap="round"/>
   <path d="M6 34 L31 7" stroke="#C9CED6" stroke-width="3.2" stroke-linecap="round"/>
   <path d="M6 34 L34 11" stroke="#C9CED6" stroke-width="3.2" stroke-linecap="round"/>
   <path d="M13 26 L18 21" stroke="#D7263D" stroke-width="3.4" stroke-linecap="round"/>
   <path d="M14 27 L20 22.5" stroke="#D7263D" stroke-width="3.4" stroke-linecap="round"/>`,
  'icon-tool',
);

const ARROW_BODY = '<path d="M4 12 H19 M13 6 L19 12 L13 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';

/** An arrow pointing right, turned by CSS for the other directions. */
export function arrow(dir: 'up' | 'down' | 'left' | 'right'): string {
  return svg('0 0 24 24', ARROW_BODY, `icon-arrow arrow-${dir}`);
}

const ARROWS: Record<string, 'up' | 'down' | 'left' | 'right'> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** A key cap for a binding label; arrow characters become drawn arrows. */
export function keycap(label: string): string {
  let html = '';
  for (const ch of label) html += ARROWS[ch] ? arrow(ARROWS[ch]) : escapeHtml(ch);
  return `<kbd class="keycap">${html}</kbd>`;
}

// --- tools, catalog pictures and item states -------------------------------------
// Chunky shapes with a chocolate outline, in the palette. Each tool has its own
// silhouette and accent (brief, "In the hand").

const O = 'stroke="#3B2218" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';

/** A pastry brush: wooden handle, butter-yellow bristles. */
export const BRUSH = svg(
  '0 0 40 40',
  `<path d="M27 5 L19 19" stroke="#3B2218" stroke-width="7" stroke-linecap="round"/>
   <path d="M27 5 L19 19" stroke="#D9A05B" stroke-width="3.6" stroke-linecap="round"/>
   <path d="M15 18 L23 22 L18 33 C15 37 8 35 7 31 Z" fill="#FFD25A" ${O}/>
   <path d="M12 27 L9 32 M15 28 L12 34 M18 29 L16 34" stroke="#3B2218" stroke-width="1.6" stroke-linecap="round"/>
   <path d="M15 18 L23 22" stroke="#C9CED6" stroke-width="3" stroke-linecap="round"/>`,
  'icon-tool',
);

/** A bench scraper: a wide steel blade with an aqua grip. */
export const SCRAPER = svg(
  '0 0 40 40',
  `<rect x="6" y="20" width="28" height="13" rx="2" fill="#C9CED6" ${O}/>
   <path d="M8 30 L32 30" stroke="#FAFAF7" stroke-width="1.6"/>
   <rect x="9" y="9" width="22" height="11" rx="5" fill="#3FE0D0" ${O}/>`,
  'icon-tool',
);

export const APRON = svg(
  '0 0 40 40',
  `<path d="M12 6 L28 6 L28 13 L34 15 L31 35 L9 35 L6 15 L12 13 Z" fill="#FAFAF7" ${O}/>
   <path d="M11 22 L19 22 L19 30 L11 30 Z M21 22 L29 22 L29 30 L21 30 Z" fill="#FF9EC0" ${O}/>`,
);

export const TUB = svg(
  '0 0 40 40',
  `<path d="M5 13 L35 13 L31 33 L9 33 Z" fill="#C9CED6" ${O}/>
   <path d="M3 13 L37 13" stroke="#3B2218" stroke-width="4" stroke-linecap="round"/>
   <circle cx="15" cy="10" r="2.2" fill="#E8364F"/><circle cx="21" cy="9" r="2.2" fill="#3D8BFF"/><circle cx="26" cy="10.5" r="2.2" fill="#FFD23F"/>`,
);

export const HOPPER = svg(
  '0 0 40 40',
  `<path d="M10 5 L30 5 L32 30 L24 36 L16 36 L8 30 Z" fill="#1F7A78" ${O}/>
   <path d="M13 12 L27 12" stroke="#FAFAF7" stroke-width="2.4" stroke-linecap="round"/>
   <path d="M7 10 C3 16 3 24 7 30 M33 10 C37 16 37 24 33 30" fill="none" stroke="#3B2218" stroke-width="2.6"/>`,
);

export const FUNNEL = svg(
  '0 0 40 40',
  `<path d="M5 8 L35 8 L23 22 L23 34 L17 34 L17 22 Z" fill="#C9CED6" ${O}/>
   <circle cx="14" cy="5" r="2" fill="#E8364F"/><circle cx="21" cy="4" r="2" fill="#3DBE6C"/><circle cx="27" cy="5.5" r="2" fill="#9B5DE5"/>`,
);

/** A tube inlet: a funnel mouth on a pipe that goes down into the donut. */
export const INLET = svg(
  '0 0 40 40',
  `<path d="M16 22 L24 22 L24 37 L16 37 Z" fill="#1F7A78" ${O}/>
   <path d="M6 7 L34 7 L26 22 L14 22 Z" fill="#3FE0D0" ${O}/>
   <path d="M10 11 L30 11" stroke="#FAFAF7" stroke-width="2" stroke-linecap="round"/>`,
);

export const SHOE = svg(
  '0 0 40 40',
  `<path d="M6 14 L16 14 L18 20 L31 23 C35 24 36 28 34 30 L6 30 Z" fill="#FAFAF7" ${O}/>
   <path d="M5 30 L35 30 L35 34 L5 34 Z" fill="#3B2218"/>
   <path d="M17 19 L21 17 M20 21 L24 19" stroke="#D7263D" stroke-width="2" stroke-linecap="round"/>`,
);

export const SKATE = svg(
  '0 0 40 40',
  `<path d="M8 6 L18 6 L19 16 L30 19 C34 20 35 24 33 26 L8 26 Z" fill="#FF4FA3" ${O}/>
   <path d="M7 26 L34 26" stroke="#3B2218" stroke-width="3" stroke-linecap="round"/>
   <circle cx="12" cy="32" r="4" fill="#FFD25A" ${O}/><circle cx="28" cy="32" r="4" fill="#FFD25A" ${O}/>`,
);

export const ANT = svg(
  '0 0 40 40',
  `<path d="M14 14 L8 8 M17 13 L15 6 M14 26 L8 32 M22 26 L24 34 M26 20 L34 16 M26 20 L35 24" stroke="#3B2218" stroke-width="2.2" stroke-linecap="round"/>
   <ellipse cx="11" cy="20" rx="5" ry="4.5" fill="#3B2218"/>
   <ellipse cx="19" cy="20" rx="4" ry="3.5" fill="#3B2218"/>
   <ellipse cx="28" cy="20" rx="6.5" ry="5.5" fill="#3B2218"/>
   <circle cx="9.5" cy="19" r="1.2" fill="#FAFAF7"/>`,
);

export const CERT = svg(
  '0 0 40 40',
  `<rect x="5" y="6" width="30" height="24" rx="2" fill="#DCEBD3" ${O}/>
   <path d="M10 13 L30 13 M10 18 L26 18 M10 23 L20 23" stroke="#3B2218" stroke-width="2" stroke-linecap="round"/>
   <circle cx="28" cy="27" r="6" fill="#D7263D" ${O}/>
   <path d="M25 32 L23 38 L28 35 L33 38 L31 32" fill="#D7263D" ${O}/>`,
);

export const COIN = svg(
  '0 0 40 40',
  `<circle cx="20" cy="20" r="14" fill="#FFD25A" ${O}/>
   <circle cx="20" cy="20" r="9.5" fill="none" stroke="#3B2218" stroke-width="1.6"/>
   <path d="M23 15.5 C21 14 16 14.5 16.5 17.5 C17 20 23 19.5 23.5 22.5 C24 25.5 19 26 16.5 24.5 M20 12.5 L20 27.5" fill="none" stroke="#3B2218" stroke-width="2" stroke-linecap="round"/>`,
);

/** A finished tile: a square of clean glaze with a shine. */
export const TILE = svg(
  '0 0 40 40',
  `<rect x="6" y="6" width="28" height="28" rx="3" fill="#FF9EC0" ${O}/>
   <path d="M11 26 L26 11 M15 29 L29 15" stroke="#FAFAF7" stroke-width="2.6" stroke-linecap="round"/>`,
);

/** A rosette for a finished zone. */
export const ROSETTE = svg(
  '0 0 40 40',
  `<path d="M14 24 L9 37 L15 34 L18 39 L21 27 M26 24 L31 37 L25 34 L22 39 L19 27" fill="#1F7A78" ${O}/>
   <circle cx="20" cy="17" r="12" fill="#FF4FA3" ${O}/>
   <circle cx="20" cy="17" r="6" fill="#FFD25A" ${O}/>`,
);

// State marks on the price tag: shape carries the meaning as well as colour.

/** Affordable: a full coin. */
/** A five-pointed star: the stars a ticket, a find or a milestone pays (butter yellow, chocolate outline). */
export const STAR = svg(
  '0 0 24 24',
  '<path d="M12 2.6 L14.7 8.8 L21.4 9.4 L16.3 13.8 L17.9 20.4 L12 16.9 L6.1 20.4 L7.7 13.8 L2.6 9.4 L9.3 8.8 Z" fill="#FFD25A" stroke="#3B2218" stroke-width="2" stroke-linejoin="round"/>',
  'icon-star',
);

export const MARK_AFFORD = svg('0 0 24 24', '<circle cx="12" cy="12" r="8.5" fill="#FFD25A" stroke="#3B2218" stroke-width="2.4"/><path d="M8 12.5 L11 15.5 L16.5 9" fill="none" stroke="#3B2218" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>', 'mark');
/** Nearly affordable: a half coin. */
export const MARK_NEAR = svg('0 0 24 24', '<circle cx="12" cy="12" r="8.5" fill="#FAFAF7" stroke="#3B2218" stroke-width="2.4"/><path d="M12 3.5 A8.5 8.5 0 0 1 12 20.5 Z" fill="#FFD25A" stroke="#3B2218" stroke-width="1.6"/>', 'mark');
/** Saving up: an empty coin. */
export const MARK_SHORT = svg('0 0 24 24', '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#3B2218" stroke-width="2.4" stroke-dasharray="3.2 2.6"/>', 'mark');
/** Locked: a padlock. */
export const MARK_LOCK = svg('0 0 24 24', '<path d="M7.5 11 V8 A4.5 4.5 0 0 1 16.5 8 V11" fill="none" stroke="#3B2218" stroke-width="2.4"/><rect x="5" y="11" width="14" height="10" rx="2" fill="#C9CED6" stroke="#3B2218" stroke-width="2.4"/><circle cx="12" cy="16" r="1.6" fill="#3B2218"/>', 'mark');
/** Maxed: a ribbon with a check. */
export const MARK_MAX = svg('0 0 24 24', '<path d="M7 13 L4 22 L8 20 L10 23 L12 16 M17 13 L20 22 L16 20 L14 23 L12 16" fill="#1F7A78" stroke="#3B2218" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="9.5" r="7" fill="#3FE0D0" stroke="#3B2218" stroke-width="2.2"/><path d="M9 9.8 L11.2 12 L15 7.8" fill="none" stroke="#3B2218" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 'mark');

/** The picture on each catalog row: by item where it differs, else by group. */
const PIC_BY_ITEM: Record<string, string> = {
  'carry.apron': APRON,
  'carry.tub': TUB,
  'carry.hopper': HOPPER,
  'carry.intake': INLET,
  'legs.walk': SHOE,
  'legs.skates': SKATE,
  'paper.tileBonus': TILE,
  'paper.zoneBonus': ROSETTE,
  'paper.premium': TWEEZERS,
};
const PIC_BY_GROUP: Record<string, string> = {
  tweezers: TWEEZERS,
  brush: BRUSH,
  scraper: SCRAPER,
  pouch: APRON,
  funnel: FUNNEL,
  legs: SHOE,
  tubes: INLET,
  ants: ANT,
  certs: CERT,
  pay: COIN,
};

export function itemPicture(id: string, group: string): string {
  return PIC_BY_ITEM[id] ?? PIC_BY_GROUP[group] ?? COIN;
}

/** The HUD's tool chip picture, by tool index (tools not built yet fall back to the tweezers). */
export const TOOL_ICONS = [TWEEZERS, BRUSH, SCRAPER];
