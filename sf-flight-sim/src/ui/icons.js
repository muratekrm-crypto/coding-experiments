// Inline SVG icons (static, trusted strings). Stroke icons inherit currentColor via CSS.

const svg = (vb, body, extra = '') => `<svg viewBox="${vb}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

/** Brand mark: Golden Gate towers + main cable. */
export const LOGO = svg(
  '0 0 32 32',
  '<g fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5.5v21M23 5.5v21"/><path d="M2.5 15 9 6.5Q16 23 23 6.5l6.5 8.5"/><path d="M2.5 19.5h27"/></g>',
);

/** Top-view silhouettes (nose up), filled with currentColor. */
export const AIRCRAFT_SIL = {
  c172: svg(
    '0 0 64 64',
    '<g fill="currentColor"><rect x="26" y="4.2" width="12" height="1.7" rx="0.85"/><path d="M32 6c2 0 3 3 3.3 7l.4 11-1 16-1.3 14.5h-2.8L29.3 40l-1-16 .4-11c.3-4 1.3-7 3.3-7z"/><path d="M4.5 19.6h55c.9 0 1.4.6 1.4 1.4v3.7c0 .8-.5 1.4-1.4 1.4h-55c-.9 0-1.4-.6-1.4-1.4V21c0-.8.5-1.4 1.4-1.4z"/><path d="M21.5 49.5h21l-.9 5.2H22.4z"/></g>',
  ),
  b737: svg(
    '0 0 64 64',
    '<g fill="currentColor"><path d="M32 2.5c2.1 0 3.1 3 3.1 7v40.5l-1.5 10.5h-3.2l-1.5-10.5V9.5c0-4 1-7 3.1-7z"/><path d="M35 24.5 59.5 39v3.2L35 34.2z"/><path d="M29 24.5 4.5 39v3.2L29 34.2z"/><rect x="40.6" y="26.5" width="3.6" height="8.5" rx="1.6"/><rect x="19.8" y="26.5" width="3.6" height="8.5" rx="1.6"/><path d="M34.8 50.5l10.4 6.3v2.4l-10.7-3.1z"/><path d="M29.2 50.5l-10.4 6.3v2.4l10.7-3.1z"/></g>',
  ),
  fa18: svg(
    '0 0 64 64',
    '<g fill="currentColor"><path d="M32 2.5l2 9.5.6 18 .9 22-.5 8h-6l-.5-8 .9-22 .6-18z"/><path d="M34.2 16.5l2.8 10.5 15.5 10.2.7 5.3-17.5 2z"/><path d="M29.8 16.5 27 27 11.5 37.2l-.7 5.3 17.5 2z"/><path d="M35.6 49.5l10.6 6.3v4.4l-10.6-1.2z"/><path d="M28.4 49.5l-10.6 6.3v4.4l10.6-1.2z"/><path d="M36.4 42.5h1.6l3.3 11h-1.6z"/><path d="M27.6 42.5H26l-3.3 11h1.6z"/></g>',
  ),
};

/** Mission icons (32 px, stroke). */
export const MISSION_ICONS = {
  bridge: svg('0 0 32 32', '<path d="M9 6.5v21M23 6.5v21"/><path d="M2 17 9 7q7 18 14 0l7 10"/><path d="M2 20.5h28"/><path d="M3 27q2.5-1.6 5 0t5 0 5 0 5 0 5 0"/>'),
  island: svg('0 0 32 32', '<path d="M3.5 22.5q5-5.5 11-4 3-3.5 6.5-1.5 4 .2 7.5 5.5z"/><path d="M18 17.2V9.5M16.3 9.5h3.4M18 7v2.5"/><path d="M3 27q2.5-1.6 5 0t5 0 5 0 5 0 5 0"/><path d="M24 6.5q3 1.3 5 4.5"/>'),
  bridge2: svg('0 0 32 32', '<path d="M2 20.5h28"/><path d="M7 21V9M14 21V9M18 21V9M25 21V9"/><path d="M7 9q3.5 9 7 0M18 9q3.5 9 7 0M2 15l5-6M14 9l2 5 2-5M25 9l5 6"/><path d="M3 27q2.5-1.6 5 0t5 0 5 0 5 0 5 0"/>'),
  city: svg('0 0 32 32', '<path d="M3 28.5h26"/><path d="M6 28.5V12q0-4.5 3-4.5t3 4.5v16.5"/><path d="M14.5 28.5 18.5 4l4 24.5"/><path d="M24.5 28.5V16h4v12.5"/><path d="M3 9q4 3 1.5 7T7 23" stroke-dasharray="2 2.4"/>'),
  landing: svg('0 0 32 32', '<path d="M10.5 29.5 14 14h4l3.5 15.5z"/><path d="M16 16.5v2M16 21v2.2M16 25.8v2.2"/><path d="M29 3 19.5 11" stroke-dasharray="2 2.2"/><path d="M27.5 2.5l2 2-2.5 3.2-1.4-1.4z"/><path d="M3.5 29.5h25"/>'),
};

/** UI icons (24 px). Stroke unless noted. */
export const ICON = {
  plane: svg('0 0 24 24', '<path d="M12 2.8l1.4 6.6 7.6 4.1v2l-7.6-2-.4 4.6 2.5 2v1.2L12 20.4l-3.5.9v-1.2l2.5-2-.4-4.6-7.6 2v-2l7.6-4.1z"/>'),
  flag: svg('0 0 24 24', '<path d="M5 21.5V3.5"/><path d="M5 4h12.5l-2.3 4.3 2.3 4.2H5"/>'),
  sliders: svg('0 0 24 24', '<path d="M4 7h9M17 7h3M15 5v4M4 17h4M12 17h8M10 15v4"/>'),
  runway: svg('0 0 24 24', '<path d="M7.5 21 10.3 3h3.4l2.8 18z"/><path d="M12 6v2.2M12 11v2.2M12 16v2.2"/>'),
  gate: svg('0 0 24 24', '<path d="M3.5 20.5V10l8.5-5 8.5 5v10.5"/><path d="M9 20.5v-5.5h6v5.5"/><path d="M2 20.5h20"/>'),
  glide: svg('0 0 24 24', '<path d="M3 5.5l14.5 10"/><path d="M14 20.5h8"/><path d="M15.5 14.4l3.4 1.4-1.6 3.1"/>'),
  play: svg('0 0 24 24', '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>'),
  pause: svg('0 0 24 24', '<rect x="5.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="14" y="4" width="4.5" height="16" rx="1.2"/>'),
  check: svg('0 0 24 24', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  close: svg('0 0 24 24', '<path d="M6 6l12 12M18 6 6 18"/>'),
  crash: svg('0 0 24 24', '<path d="M12 7.5v6.5"/><path d="M12 17.6v.4"/><path d="M10.3 3.6 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z"/>'),
  restart: svg('0 0 24 24', '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5v4.3h4.3"/>'),
  home: svg('0 0 24 24', '<path d="M4 11.5 12 4.5l8 7"/><path d="M6.5 9.5v10h11v-10"/>'),
  keyboard: svg('0 0 24 24', '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9"/>'),
  next: svg('0 0 24 24', '<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>'),
  bulb: svg('0 0 24 24', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2.1h5c0-.9.3-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
  gear: svg('0 0 24 24', '<circle cx="12" cy="15.5" r="4"/><path d="M12 11.5V4M8 4h8"/>'),
  flapsUp: svg('0 0 24 24', '<path d="M3 12h11l5-2"/><path d="M15.5 17.5 18 15l2.5 2.5"/>'),
  flapsDown: svg('0 0 24 24', '<path d="M3 9h11l5 4"/><path d="M15.5 16 18 18.5l2.5-2.5"/>'),
  brake: svg('0 0 24 24', '<circle cx="12" cy="12" r="7"/><path d="M12 8.5v4M12 15.5v.1"/>'),
  camera: svg('0 0 24 24', '<path d="M3.5 8.5h3l2-2.5h7l2 2.5h3v10h-17z"/><circle cx="12" cy="13" r="3.2"/>'),
  map: svg('0 0 24 24', '<path d="M3.5 6.5 9 4l6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'),
  star: svg('0 0 24 24', '<path d="M12 2.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/>'),
};

/** A star icon element string with on/off state. */
export const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${on ? 'on' : ''}"><path d="M12 2.6l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>`;
