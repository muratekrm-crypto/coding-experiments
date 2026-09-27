// Small inline-SVG icon library. No external fonts/emoji (glyph coverage on headless/CI
// Chromium is unreliable) — everything is hand-drawn vector so it renders identically everywhere.
// Every icon uses `currentColor`, so CSS `color` drives fill/stroke.

// Every icon always fills its container (width/height 100%) so a plain <span style="width:20px">
// sizes it correctly with zero extra markup at the call site — an SVG with only a viewBox
// otherwise renders at the browser's intrinsic default (300x150 CSS px) and blows up the layout.
const svg = (viewBox, body, extra = '') => `<svg viewBox="${viewBox}" width="100%" height="100%" ${extra}>${body}</svg>`;

export const ICONS = {
  sun: svg('0 0 24 24', `
    <circle cx="12" cy="12" r="4.1" fill="currentColor"/>
    <g stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
      <path d="M12 2.2v2.6M12 19.2v2.6M21.8 12h-2.6M4.8 12H2.2"/>
      <path d="M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1L5.3 5.3"/>
    </g>`, 'fill="none"'),

  moon: svg('0 0 24 24', `<path d="M20.2 14.9A8.6 8.6 0 1 1 9.3 4a7.1 7.1 0 0 0 10.9 10.9z" fill="currentColor"/>`),

  cloudFew: svg('0 0 24 24', `
    <circle cx="9" cy="8.6" r="3.4" fill="currentColor" opacity="0.8"/>
    <path d="M6.8 18a4.1 4.1 0 0 1-.5-8.17A5.1 5.1 0 0 1 16.1 9.1 4.4 4.4 0 0 1 15.6 18H6.8z" fill="currentColor"/>`),

  cloudOvercast: svg('0 0 24 24', `
    <path d="M6.3 17.2a4.3 4.3 0 0 1-.5-8.55 5.6 5.6 0 0 1 10.95-1.4A4.5 4.5 0 0 1 16.3 17.2H6.3z" fill="currentColor"/>`),

  fog: svg('0 0 24 24', `
    <g stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none">
      <path d="M3 8.5h12.5M3 12h18M3 15.5h13.5M3 19h9"/>
    </g>`),

  warnTriangle: svg('0 0 24 24', `
    <path d="M12 2.6 23 21.4H1L12 2.6z" fill="currentColor"/>
    <rect x="11" y="8.6" width="2" height="6.4" fill="#0a0c10"/>
    <rect x="11" y="16.4" width="2" height="2" fill="#0a0c10"/>`),

  planePiston: svg('0 0 48 48', `
    <path fill="currentColor" d="M24 3c1.2 0 2 1 2 2.4v9.4l16 8.6v3l-16-4.4v9l4.4 3.2v2.4l-6.4-1.6-6.4 1.6v-2.4l4.4-3.2v-9l-16 4.4v-3l16-8.6V5.4C22 4 22.8 3 24 3z"/>`),

  planeJet: svg('0 0 48 48', `
    <path fill="currentColor" d="M23 2c1.3 0 2.3 1.1 2.3 2.6v14.6l14.7 7v2.6l-14.7-3.8v11l5 3v2l-7.3-1.7-7.3 1.7v-2l5-3v-11L6 29.8v-2.6l14.7-7V4.6C20.7 3.1 21.7 2 23 2z"/>`),

  planeFighter: svg('0 0 48 48', `
    <path fill="currentColor" d="M24 2c1 0 1.7.8 1.9 1.9l1.1 9.5 15 10v2.6l-15-5.2v6.6l9 8.2v2l-9-3.4-2 3.6h-2l-2-3.6-9 3.4v-2l9-8.2v-6.6l-15 5.2v-2.6l15-10 1.1-9.5C22.3 2.8 23 2 24 2z"/>`),

  speaker: svg('0 0 24 24', `
    <path fill="currentColor" d="M4 9v6h3.6l4.9 4.4V4.6L7.6 9H4z"/>
    <g stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round">
      <path d="M16.3 8.6a5 5 0 0 1 0 6.9"/><path d="M18.8 6.1a8.6 8.6 0 0 1 0 11.9" opacity="0.65"/>
    </g>`),

  gamepad: svg('0 0 24 24', `
    <path fill="none" stroke="currentColor" stroke-width="1.7" d="M6.6 7.2h11A4.6 4.6 0 0 1 22 12.4v2.2a3.4 3.4 0 0 1-6 2.2l-.9-1.2a2 2 0 0 0-1.6-.8h-3a2 2 0 0 0-1.6.8l-.9 1.2a3.4 3.4 0 0 1-6-2.2v-2.2A4.6 4.6 0 0 1 6.6 7.2z"/>
    <g stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M7.4 11.4h3.4M9.1 9.7v3.4"/><circle cx="15.6" cy="10.4" r="0.9" fill="currentColor"/><circle cx="17.9" cy="12.7" r="0.9" fill="currentColor"/></g>`),

  compassNeedle: svg('0 0 24 24', `<path fill="currentColor" d="M12 2l3.6 8.4L12 22l-3.6-11.6z"/>`),

  camera: svg('0 0 24 24', `
    <path fill="none" stroke="currentColor" stroke-width="1.7" d="M3 8.2A1.8 1.8 0 0 1 4.8 6.4h2.1l1-1.6h8.2l1 1.6h2.1A1.8 1.8 0 0 1 21 8.2v9A1.8 1.8 0 0 1 19.2 19H4.8A1.8 1.8 0 0 1 3 17.2v-9z"/>
    <circle cx="12" cy="12.6" r="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/>`),

  gear: svg('0 0 24 24', `<circle cx="12" cy="12" r="7.4" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="11" y="15" width="2" height="6" fill="currentColor"/>`),
};

/**
 * Stylised Golden Gate Bridge line art. `big=true` gives a taller, softer-stroke version for
 * the loading screen; the compact version is used as the small brand mark in the main menu.
 */
export function ggBridgeArt({ big = false } = {}) {
  const sw = big ? 1.4 : 2.1;
  const suspenders = [
    [14, 22.5], [22, 15], // left rise
    [40, 20], [47, 30.5], [54, 37], [60, 40], [66, 37], [73, 30.5], [80, 20], // mid sag
    [94, 15], [102, 22.5], // right fall
  ].map(([x, y]) => `<line x1="${x}" y1="${y}" x2="${x}" y2="44"/>`).join('');
  return svg('0 0 120 60', `
    <g stroke="currentColor" stroke-width="${sw}" fill="none" stroke-linecap="round" opacity="${big ? 0.9 : 1}">
      <path d="M2 44h116"/>
      <path d="M34 44V8M86 44V8"/>
      <path d="M29 17h10M29 27h10M81 17h10M81 27h10"/>
      <path d="M6 30 Q20 10 34 8 Q47 34 60 40 Q73 34 86 8 Q100 10 114 30"/>
      ${suspenders}
      <path d="M30 8h8M82 8h8" stroke-width="${sw * 1.3}"/>
    </g>`, 'fill="none"');
}

export function icon(name, className = '') {
  const s = ICONS[name] || '';
  if (!className) return s;
  return s.replace('<svg ', `<svg class="${className}" `);
}
