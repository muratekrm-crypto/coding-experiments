// Inline SVG icons (stroke/fill = currentColor). Procedural, no assets.
const w = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
const st = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';

export const ICON = {
  flag: w('<path d="M5 21V3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6.3 4.2c3-1.6 5.2 1.6 8 .2 1.6-.8 2.9-.9 4.2-.4v8c-1.3-.5-2.6-.4-4.2.4-2.8 1.4-5-1.8-8-.2z" fill="currentColor"/>'),
  stopwatch: w(`<circle cx="12" cy="13.5" r="7.5" ${st}/><path d="M12 13.5V9.2M9.5 2.6h5M12 2.6v3.4M18.6 6.4l1.3-1.3" ${st}/>`),
  car: w('<path d="M1.5 16.2v-3.1c0-.5.3-.9.8-1.1l2.3-.8 2.4-3.5c.4-.6 1-.9 1.7-.9h6.1c.7 0 1.3.3 1.8.8l2.6 3.1 2.3.8c.6.2 1 .7 1 1.3v3.4h-2.4a3 3 0 0 0-5.8 0H9.8a3 3 0 0 0-5.8 0z" fill="currentColor"/><circle cx="7" cy="17" r="2.1" fill="#0b0d12" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="17" r="2.1" fill="#0b0d12" stroke="currentColor" stroke-width="1.6"/>'),
  cog: w('<path fill-rule="evenodd" fill="currentColor" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8zM10.3 2h3.4l.5 2.7 1.6.7 2.3-1.6 2.4 2.4-1.6 2.3.7 1.6 2.7.5v3.4l-2.7.5-.7 1.6 1.6 2.3-2.4 2.4-2.3-1.6-1.6.7-.5 2.7h-3.4l-.5-2.7-1.6-.7-2.3 1.6-2.4-2.4 1.6-2.3-.7-1.6L2 13.7v-3.4l2.7-.5.7-1.6-1.6-2.3 2.4-2.4 2.3 1.6 1.6-.7z"/>'),
  pad: w('<path fill="currentColor" d="M7.2 6.5h9.6a5 5 0 0 1 4.8 3.7l1.1 4.6a3 3 0 0 1-5.1 2.7L15.9 15.7H8.1l-1.7 1.8A3 3 0 0 1 1.3 14.8l1.1-4.6a5 5 0 0 1 4.8-3.7z"/><path d="M7 9.3v3.4M5.3 11h3.4" stroke="#0b0d12" stroke-width="1.5" stroke-linecap="round"/><circle cx="16.6" cy="9.8" r="1.1" fill="#0b0d12"/><circle cx="18.7" cy="12" r="1.1" fill="#0b0d12"/>'),
  info: w(`<circle cx="12" cy="12" r="9.5" ${st}/><path d="M12 11v6M12 7.3v.1" ${st}/>`),
  play: w('<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>'),
  restart: w(`<path d="M20 12a8 8 0 1 1-2.7-6M20 3.8V9h-5.2" ${st}/>`),
  quit: w(`<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" ${st}/>`),
  back: w(`<path d="M15 5l-7 7 7 7" ${st}/>`),
  search: w(`<circle cx="10.5" cy="10.5" r="6.5" ${st}/><path d="M15.5 15.5L21 21" ${st}/>`),
  star: w('<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="currentColor"/>'),
  fuel: w('<path d="M5 21V5.5A2.5 2.5 0 0 1 7.5 3h5A2.5 2.5 0 0 1 15 5.5V21M3.5 21h13M15 9h2.2a1.8 1.8 0 0 1 1.8 1.8V16a1.5 1.5 0 0 0 3 0V8.5l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="7.5" y="6" width="5" height="4" fill="currentColor"/>'),
  radio: w(`<rect x="3" y="8" width="18" height="12" rx="2" ${st}/><path d="M7 8l9-5M7.5 14h5M7.5 17h3" ${st}/><circle cx="17" cy="14.5" r="1.6" fill="currentColor"/>`),
  trophy: w('<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3.5c0 3.2 1.4 5 3.9 5.6M17 5h3.5c0 3.2-1.4 5-3.9 5.6M12 14v4M8 21h8l-1.2-3H9.2z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'),
  chevron: w(`<path d="M9 5l7 7-7 7" ${st}/>`),
  draft: w('<path d="M3 7h9l4-3v16l-4-3H3zM19 8c1.5 1 1.5 7 0 8" fill="currentColor"/>'),
  wrench: w('<path d="M14.7 6.3a4.5 4.5 0 0 0 5.4 5.4L21 14 14.7 20.3a2.8 2.8 0 0 1-4-4L3.3 9.7a2.8 2.8 0 0 1 0-4L6 3l1.5 1.5L9 3l3.5 3.5z" fill="currentColor"/>'),
};
export const icon = (name) => { const t = document.createElement('template'); t.innerHTML = ICON[name] || ''; return t.content.firstElementChild; };

// Piston Cup emblem (procedural trophy): used on the main menu / loading / results
let _eid = 0;
/** Piston Cup emblem markup; every call gets its own gradient id (ids inside hidden SVGs break references in other copies). */
export const emblem = () => { const id = 'pcg' + (++_eid); return EMBLEM_TPL.replace(/pcg/g, id); };
const EMBLEM_TPL = `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="pcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".45" stop-color="#ffc20e"/><stop offset="1" stop-color="#b8780a"/></linearGradient></defs>
<path d="M17 7h30v14c0 11-7 18-15 19-8-1-15-8-15-19z" fill="url(#pcg)"/>
<path d="M17 11H7c0 10 4 15 11 16M47 11h10c0 10-4 15-11 16" fill="none" stroke="url(#pcg)" stroke-width="3.4" stroke-linecap="round"/>
<path d="M27 40h10v9H27z" fill="url(#pcg)"/><path d="M19 56h26l-3-7H22z" fill="#e3112d"/><path d="M19 56h26v2.5H19z" fill="#98091d"/>
<path d="M32 12v18M26 18h12" stroke="#c88a10" stroke-width="2.2" stroke-linecap="round" opacity=".55"/></svg>`;
