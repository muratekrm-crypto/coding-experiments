import { FAMILY_COLOUR } from './labels';

/**
 * Pictograms, drawn for this project in the plain, high-contrast manner of
 * ISO 7001 public-information symbols: one white figure on a solid ground.
 * Each is a single SVG path on a 24 × 24 grid, so the same data draws the
 * React icon and the map symbol.
 */
export const ICON_PATH: Record<string, string> = {
  wc: 'M8 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M5.5 8h5v6H9.3v7H6.7v-7H5.5z M16 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M16 8l3.2 7h-2v6h-2.4v-6h-2z',
  wc_male: 'M12 2.5a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M9 8h6v7h-1.5v7h-3v-7H9z',
  wc_female: 'M12 2.5a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M12 8l4 8h-2.5v6h-3v-6H8z',
  wc_family: 'M7 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M4.5 8h5v6H8.3v7H5.7v-7H4.5z M17 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M17 8l3 7h-1.8v6h-2.4v-6H14z M12 11a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3z M10.6 15h2.8v6h-2.8z',
  wc_accessible: 'M11 2.5a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M10 8h2.2v4.5H17v2h-4.2l2.2 5-1.9.8-2.6-5.8H10z M8.4 12.6a5.4 5.4 0 1 0 7.4 6.6l-1.9-.7a3.4 3.4 0 1 1-5-4.2z',
  baby_care: 'M12 3.5a3 3 0 1 0 0 6a3 3 0 0 0 0-6z M7 12h10a2 2 0 0 1 2 2v2a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-2a2 2 0 0 1 2-2z',
  elevator: 'M5 3h14v18H5z M7 5v14h10V5z M12 6.5l3 3.5H9z M12 17.5l-3-3.5h6z',
  escalator: 'M3 19h5.5l8-10H21V6h-6.5l-8 10H3z M5.5 5a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 0 0 0-3.2z M4.2 9h2.6v4.5H4.2z',
  travelator: 'M3 15h18v3H3z M8 8.2h6V5.5l5 4.2-5 4.2v-2.7H8z',
  stairs: 'M3 20v-3h4v-4h4V9h4V5h6v3h-3v4h-4v4h-4v4z',
  ramp: 'M3 19L21 8v11z',
  entrance: 'M13 3h7v18h-7v-2h5V5h-5z M3 10.5h7.5V7.5l5.5 4.5-5.5 4.5v-3H3z',
  info: 'M12 3a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8z M9.3 9h4.2v9h2v2.5h-6.7V18h1.9v-6.5H9.3z',
  atm: 'M3 6h18v12H3z M5 8v8h14V8z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z',
  prayer: 'M11.3 2h1.4v3.2h-1.4z M5 20v-6a7 7 0 0 1 14 0v6z M10.4 20v-3.4a1.6 1.6 0 0 1 3.2 0V20z',
  pharmacy: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
  first_aid: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
  // A figure running towards a door: the usual sense of an emergency-exit sign, drawn for this project.
  emergency_exit: 'M8.6 2.2a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8z M6.4 7.2l4.3-.7 3.6 2.7 2.2-.4.4 1.9-3.1.6-2.3-1.7.9 3.2 3.4 2.4-1.4 5.4-2-.5 1-3.9-3.3-2.2-1.6 3.3-4.9 1.6-.6-1.9 4-1.3 1.5-4.5-.6-2.1-2.1.7-1.2 2.6-1.8-.8 1.6-3.5z M18 3h4v18h-4v-2h2V5h-2z',
  health: 'M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z',
  parking: 'M7 3h6.5a5.5 5.5 0 0 1 0 11h-3v7H7z M10.5 6.5v4h3a2 2 0 0 0 0-4z',
  parking_pay: 'M4 3h6a5 5 0 0 1 0 10H7v8H4z M7 6v4h3a2 2 0 0 0 0-4z M17.5 13.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7z',
  taxi: 'M9.5 2.5h5v2h-5z M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11a2 2 0 0 1 2 2v5h-2.5v2H16v-2H8v2H5.5v-2H3v-5a2 2 0 0 1 2-2z M7.7 7.5L6.7 11h10.6l-1-3.5z',
  bus: 'M5 4h14a2 2 0 0 1 2 2v11h-2v3h-3v-3H8v3H5v-3H3V6a2 2 0 0 1 2-2z M5.5 7v5h13V7z',
  metro: 'M4 20V4h3.5L12 12l4.5-8H20v16h-3V10l-4 7h-2l-4-7v10z',
  play_area: 'M12 3a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 0 0 0-7.2z M3 17.5l18-4v2.6l-18 4z M10.4 21.5l1.6-3.4 1.6 3.4z',
  ev_charging: 'M13 2L5 13h5l-1 9 8-12h-5z',
  aed: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z',
  lost_found: 'M12 3a5 5 0 0 1 5 5c0 2.4-1.5 3.4-2.6 4.2-.9.6-1.2 1-1.2 1.8v.5h-2.6V13c0-1.8 1-2.7 2.1-3.4.9-.6 1.6-1.1 1.6-2.1a2.3 2.3 0 0 0-4.6 0H7a5 5 0 0 1 5-5z M10.6 17h2.8v3h-2.8z',
  stroller: 'M4 5h2.6l2 8H18a5 5 0 0 0-5-5V5a8 8 0 0 1 8 8v2H7.3L4.9 6.8H4z M8.5 17a2 2 0 1 0 0 4a2 2 0 0 0 0-4z M16.5 17a2 2 0 1 0 0 4a2 2 0 0 0 0-4z',
  food: 'M6 3h1.3v6h1.2V3h1.4v6h1.2V3h1.3v7a2.2 2.2 0 0 1-1.7 2.1V21H8.3v-8.9A2.2 2.2 0 0 1 6 10z M17.5 3v18h-2.2v-7H13v-5c0-3 1.4-5.2 4.5-6z',
  food_court: 'M6 3h1.3v6h1.2V3h1.4v6h1.2V3h1.3v7a2.2 2.2 0 0 1-1.7 2.1V21H8.3v-8.9A2.2 2.2 0 0 1 6 10z M17.5 3v18h-2.2v-7H13v-5c0-3 1.4-5.2 4.5-6z',
  shop: 'M6 8h12l1 13H5z M9 8V6a3 3 0 0 1 6 0v2h-1.8V6a1.2 1.2 0 0 0-2.4 0v2z',
  leisure: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.3l6.1-.7z',
  service: 'M20 7a5 5 0 0 1-6.6 4.7L6 19.1a2 2 0 0 1-2.9-2.9l7.4-7.4A5 5 0 0 1 17 3l-3 3 .9 3.1 3.1.9z',
  market: 'M4 9h16l-1.6 11H5.6z M8.2 9l3-5h1.6l3 5h-2.2L12 6.3 10.4 9z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z M12 6.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5z',
  start: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z',
  car: 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11a2 2 0 0 1 2 2v5h-2.5v2H16v-2H8v2H5.5v-2H3v-5a2 2 0 0 1 2-2z M7.7 7.5L6.7 11h10.6l-1-3.5z',
  unknown: 'M12 3a5 5 0 0 1 5 5c0 2.4-1.5 3.4-2.6 4.2-.9.6-1.2 1-1.2 1.8v.5h-2.6V13c0-1.8 1-2.7 2.1-3.4.9-.6 1.6-1.1 1.6-2.1a2.3 2.3 0 0 0-4.6 0H7a5 5 0 0 1 5-5z M10.6 17h2.8v3h-2.8z',
  search: 'M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.3 4.3-1.9 1.9-4.3-4.3A7.5 7.5 0 1 1 10.5 3z M10.5 5.6a4.9 4.9 0 1 0 0 9.8a4.9 4.9 0 0 0 0-9.8z',
  list: 'M4 5h3v3H4z M9 5h11v3H9z M4 10.5h3v3H4z M9 10.5h11v3H9z M4 16h3v3H4z M9 16h11v3H9z',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 6.2v11.6l6 2V8.2z',
  heart: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z',
  flag: 'M5 3h2v18H5z M8 4h11l-2.5 4L19 12H8z',
  swap: 'M7 4l-4 4h3v6h2V8h3z M17 20l4-4h-3v-6h-2v6h-3z',
  straight: 'M12 3l6 7h-4.5v11h-3V10H6z',
  left: 'M4 10l6-6v4h5a5 5 0 0 1 5 5v8h-3v-8a2 2 0 0 0-2-2h-5v4z',
  right: 'M20 10l-6-6v4H9a5 5 0 0 0-5 5v8h3v-8a2 2 0 0 1 2-2h5v4z',
  'slight-left': 'M6 4h7v3H10.6l6.4 7.5V21h-3v-5.4L8 8.6V11H6z',
  'slight-right': 'M18 4h-7v3h2.4L7 14.5V21h3v-5.4l6-7V11h2z',
  'u-turn': 'M7 21V9a5 5 0 0 1 10 0v5h3l-4.5 5L11 14h3V9a2 2 0 0 0-4 0v12z',
  arrive: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z M12 6.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 0 1 0-5z',
  'escalator-up': 'M3 19h5.5l8-10H21V6h-6.5l-8 10H3z M4 4h6v2H7.4l3 3-1.4 1.4-3-3V10H4z',
  'escalator-down': 'M3 19h5.5l8-10H21V6h-6.5l-8 10H3z M10 10H4V8h2.6l-3-3L5 3.6l3 3V4h2z',
  close: 'M5.6 4.2L12 10.6l6.4-6.4 1.4 1.4L13.4 12l6.4 6.4-1.4 1.4L12 13.4l-6.4 6.4-1.4-1.4L10.6 12 4.2 5.6z',
  layers: 'M12 3l9 5-9 5-9-5z M5.2 12.3L12 16l6.8-3.7L21 13.5 12 18.5 3 13.5z',
  contrast: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M12 5.5v13a6.5 6.5 0 0 0 0-13z',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M12 5.4a6.6 6.6 0 0 1 6.2 4.4H5.8A6.6 6.6 0 0 1 12 5.4z M5.4 12c0-.3 0-.5.1-.8h13c.1.3.1.5.1.8s0 .5-.1.8h-13c-.1-.3-.1-.5-.1-.8z M5.8 14.2h12.4a6.6 6.6 0 0 1-12.4 0z',
  warning: 'M12 3l10 18H2z M11 9.5h2v6h-2z M11 17h2v2h-2z',
  check: 'M9.5 16.2L5.3 12l-1.6 1.6 5.8 5.8L20.4 8.5l-1.6-1.6z',
  plus: 'M10.7 4h2.6v6.7H20v2.6h-6.7V20h-2.6v-6.7H4v-2.6h6.7z',
  minus: 'M4 10.7h16v2.6H4z',
  // Four corners of a frame: "show the whole plan again".
  fit: 'M4 4h6v2.4H6.4V10H4z M14 4h6v6h-2.4V6.4H14z M4 14h2.4v3.6H10V20H4z M17.6 14H20v6h-6v-2.4h3.6z',
  trash: 'M9 3h6l1 2h4v2.4H4V5h4z M6 9h12l-1 12H7z',
};

const EVEN_ODD = new Set([
  'elevator', 'atm', 'parking', 'parking_pay', 'taxi', 'bus', 'pin', 'start', 'car', 'search', 'map', 'arrive',
  'contrast', 'globe', 'warning', 'prayer', 'entrance',
]);

export function Icon({ name, size = 20, title, className }: { name: string; size?: number; title?: string; className?: string }) {
  const d = ICON_PATH[name] ?? ICON_PATH.unknown!;
  // Sized in rem: an icon grows with the reader's text size, like the label beside it.
  const side = `${size / 16}rem`;
  return (
    <svg
      width={size}
      height={size}
      style={{ inlineSize: side, blockSize: side }}
      viewBox="0 0 24 24"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <path d={d} fill="currentColor" fillRule={EVEN_ODD.has(name) ? 'evenodd' : 'nonzero'} />
    </svg>
  );
}

/**
 * A facility badge: white pictogram on its family colour.
 *
 * `unknown` adds a question mark in the corner: the sign for something that
 * is there but whose details are not verified (an escalator whose direction
 * nobody has checked). The mark is a shape, so it does not rely on colour.
 */
export function Badge({ name, family, size = 28, title, unknown = false }: { name: string; family: string; size?: number; title?: string; unknown?: boolean }) {
  return (
    <span className="badge" data-unknown={unknown ? 'true' : undefined} style={{ background: FAMILY_COLOUR[family] ?? '#39424e', width: size, height: size }} title={title}>
      <Icon name={name} size={Math.round(size * 0.72)} title={title} />
      {unknown && <span className="badge-mark" aria-hidden="true">?</span>}
    </span>
  );
}

/** Colour of the "not verified" question mark on a badge. */
export const UNKNOWN_MARK_COLOUR = '#b54f00';

/**
 * Raster image of a badge for the map (MapLibre symbol layers need bitmaps).
 * With `unknownMark`, the same question mark as the React badge is drawn in
 * the top corner.
 */
export function badgeImage(name: string, colour: string, scale = 2, unknownMark: string | null = null): ImageData | null {
  if (typeof document === 'undefined') return null;
  const size = 30;
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, 0, 0, size, size, 8);
  ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, 1.5, 1.5, size - 3, size - 3, 6.5);
  ctx.fill();
  ctx.save();
  ctx.translate(4.5, 4.5);
  ctx.scale(21 / 24, 21 / 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill(new Path2D(ICON_PATH[name] ?? ICON_PATH.unknown!), EVEN_ODD.has(name) ? 'evenodd' : 'nonzero');
  ctx.restore();
  if (unknownMark) {
    // A disc in the top corner with a white ring and a white question mark.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(21.5, 8.5, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = unknownMark;
    ctx.beginPath();
    ctx.arc(21.5, 8.5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(21.5 - 5.4, 8.5 - 5.4);
    ctx.scale(10.8 / 24, 10.8 / 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill(new Path2D(ICON_PATH.unknown!));
    ctx.restore();
  }
  return ctx.getImageData(0, 0, size * scale, size * scale);
}

/**
 * A five-pointed star, for the sample venue's mark on the overview map. Drawn
 * here rather than typed as "★" so that the map never asks for a glyph range
 * the app does not host.
 */
export function starImage(colour: string, scale = 2): ImageData | null {
  if (typeof document === 'undefined') return null;
  const size = 14;
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? size / 2 : size / 5;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(size / 2 + radius * Math.cos(angle), size / 2 + radius * Math.sin(angle));
  }
  ctx.closePath();
  ctx.fill();
  return ctx.getImageData(0, 0, size * scale, size * scale);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Diagonal hatch, so "not public" and "open to below" do not rely on colour. */
export function hatchImage(colour: string, scale = 2): ImageData | null {
  if (typeof document === 'undefined') return null;
  const size = 8;
  const canvas = document.createElement('canvas');
  canvas.width = size * scale;
  canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2, 10);
  ctx.lineTo(10, -2);
  ctx.moveTo(-2, 2);
  ctx.lineTo(2, -2);
  ctx.moveTo(6, 10);
  ctx.lineTo(10, 6);
  ctx.stroke();
  return ctx.getImageData(0, 0, size * scale, size * scale);
}
