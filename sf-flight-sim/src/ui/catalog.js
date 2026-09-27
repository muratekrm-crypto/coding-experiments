// Display metadata: aircraft cards, spawn rows, map labels, inline SVG icons.
import { latLonToLocal } from '../core/geo.js';

/** Top-view silhouettes (nose up) in a 100×100 viewBox. */
const SIL = {
  c172: `<path d="M50 5c3 0 4.2 4 4.2 10l-.2 24-1.8 42-1.2 9h-2l-1.2-9-1.8-42-.2-24C45.8 9 47 5 50 5z"/>
    <path d="M6 25.5h88c1.2 0 2 .8 2 2v6c0 1.2-.8 2-2 2H6c-1.2 0-2-.8-2-2v-6c0-1.2.8-2 2-2z"/>
    <path d="M35 81.5h30l-1 7.5H36z"/><path d="M41 4.2h18v1.6H41z" opacity=".7"/>`,
  b737: `<path d="M50 3c3.2 0 4.6 5 4.6 12v62l-3 17h-3.2l-3-17V15c0-7 1.4-12 4.6-12z"/>
    <path d="M45.6 37 5 60.5v5.5l40.6-11.5zM54.4 37 95 60.5v5.5L54.4 54.5z"/>
    <rect x="24" y="44.5" width="6.4" height="12.5" rx="2.4"/><rect x="69.6" y="44.5" width="6.4" height="12.5" rx="2.4"/>
    <path d="M46.4 80 30 90v3.6l16.8-4.6zM53.6 80 70 90v3.6l-16.8-4.6z"/>`,
  fa18: `<path d="M50 2l3 12 2 16 1.2 38-1 24h-10.4l-1-24L45 30l2-16z"/>
    <path d="M47 20l-3.6 25L11 60v6.5l34-2.5zM53 20l3.6 25L89 60v6.5l-34-2.5z"/>
    <path d="M45.2 77 28 88.5l1.4 5 16-4.6zM54.8 77 72 88.5l-1.4 5-16-4.6z"/>
    <path d="M44 64l-5 15h2.2l4.2-13zM56 64l5 15h-2.2l-4.2-13z" opacity=".75"/>`,
};
const genericSil = SIL.c172;

export function aircraftSvg(id, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">${SIL[id] ?? genericSil}</svg>`;
}

export const AIRCRAFT_META = {
  c172: { tag: 'ac_c172_tag', desc: 'ac_c172_desc', cruiseKt: 122, engine: 'piston', vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 48 }, name: 'Cessna 172 Skyhawk' },
  b737: { tag: 'ac_b737_tag', desc: 'ac_b737_desc', cruiseKt: 450, engine: 'jet', vSpeeds: { vr: 145, vref: 140, vne: 340, stall: 112 }, name: 'Boeing 737-800' },
  fa18: { tag: 'ac_fa18_tag', desc: 'ac_fa18_desc', cruiseKt: 570, engine: 'jet', vSpeeds: { vr: 150, vref: 140, vne: 700, stall: 120 }, name: 'F/A-18 Hornet' },
};

/** Card data for one aircraft id, merging the flight config with UI metadata. */
export function aircraftCard(id, config, t) {
  const meta = AIRCRAFT_META[id] ?? {};
  const vs = { ...(meta.vSpeeds ?? {}), ...(config?.vSpeeds ?? {}) };
  const hasMeta = !!AIRCRAFT_META[id];
  return {
    id,
    name: config?.name ?? meta.name ?? id.toUpperCase(),
    tag: hasMeta ? t(meta.tag) : t('ac_generic_tag'),
    desc: hasMeta ? t(meta.desc) : config?.description ?? '',
    vSpeeds: vs,
    engine: config?.engine ?? meta.engine ?? 'piston',
    svg: aircraftSvg(id, 'sfui-sil'),
  };
}

/** Spawn display text: translated for known ids, else the airport agent's name. */
export function spawnText(spawn, t) {
  const key = `sp_${String(spawn.id).replace(/-/g, '_')}`;
  const gate = /gate\s+([A-Z]?\d+[A-Z]?)/i.exec(spawn.name ?? '')?.[1] ?? '';
  const name = t(key, { gate }).replace(/\s+$/, '');
  const sub = t(`${key}_sub`, { gate });
  return {
    name: name !== key ? name : spawn.name ?? spawn.id,
    sub: sub !== `${key}_sub` ? sub : spawn.onGround ? t('on_ground') : t('airborne'),
  };
}

const L = (lat, lon, text, kind = 'place', pri = 2) => ({ ...latLonToLocal(lat, lon), text, kind, pri });

/**
 * Map labels. `text` starting with "lbl_" is an i18n key; others are proper nouns.
 * kind: 'landmark' | 'place' | 'airport' | 'water' | 'peak'; pri: 1 (always) .. 3 (zoomed in only)
 */
export const MAP_LABELS = [
  L(37.8199, -122.4783, 'lbl_ggb', 'landmark', 1),
  L(37.8267, -122.423, 'Alcatraz', 'landmark', 1),
  L(37.7897, -122.3972, 'lbl_downtown', 'place', 1),
  L(37.7983, -122.3778, 'lbl_baybridge', 'landmark', 1),
  L(37.6213, -122.379, 'SFO', 'airport', 1),
  L(37.7213, -122.2208, 'OAK', 'airport', 2),
  L(37.8044, -122.2712, 'Oakland', 'place', 1),
  L(37.8591, -122.4853, 'Sausalito', 'place', 2),
  L(37.7544, -122.4477, 'Twin Peaks', 'peak', 2),
  L(37.7552, -122.4528, 'Sutro Tower', 'landmark', 3),
  L(37.9235, -122.5965, 'Mt Tamalpais', 'peak', 2),
  L(37.8609, -122.4326, 'lbl_angel', 'place', 3),
  L(37.8235, -122.3706, 'lbl_treasure', 'place', 3),
  L(37.8716, -122.2727, 'Berkeley', 'place', 2),
  L(37.7652, -122.2416, 'Alameda', 'place', 3),
  L(37.6138, -122.4869, 'Pacifica', 'place', 3),
  L(37.6879, -122.4702, 'Daly City', 'place', 3),
  L(37.563, -122.3255, 'San Mateo', 'place', 2),
  L(37.6880, -122.435, 'lbl_sanbruno', 'peak', 3),
  L(37.7694, -122.4862, 'lbl_ggpark', 'place', 3),
  L(37.8735, -122.4566, 'Tiburon', 'place', 3),
  L(37.8003, -122.4662, 'Presidio', 'place', 3),
  L(37.7599, -122.5540, 'lbl_pacific', 'water', 1),
  L(37.6900, -122.2950, 'lbl_bay', 'water', 1),
];

/** Small UI icons (24×24, stroke currentColor). */
export const ICON = {
  runway: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 3 7 21M15 3l2 18M12 5v2.5M12 10.5v3M12 16.5v3"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z" transform="translate(1 0)"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3"/></svg>',
  keys: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10" stroke-linecap="round"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.3"/></svg>',
  warning: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 1.8 20.5h20.4zm-1 6h2v6h-2zm0 7.5h2v2h-2z"/></svg>',
  volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  wheel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/></svg>',
  flaps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 10.5c5-3 11-3.5 15-2l-1 3.5c-4-.8-9-.3-14-1.5z"/><path d="M17.5 12.5 21 17"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  fog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 9h13M6 13h15M3 17h12M9 5h9"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 18.5h10.5a4 4 0 0 0 .4-8A6 6 0 0 0 6.4 9.2 4.7 4.7 0 0 0 7 18.5z"/></svg>',
  bridge: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8v32M35 8v32M3 30h42"/><path d="M13 10c3 12 8 17 11 17s8-5 11-17M3 21c4 3 7 6 10 9M45 21c-4 3-7 6-10 9"/><path d="M13 14h0M35 14h0" stroke-width="3.4"/></svg>',
};
