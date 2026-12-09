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
