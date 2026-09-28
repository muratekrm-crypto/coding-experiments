// In-app credits. LEAD: complete CREDITS below (it is rendered as-is, grouped by section); data-source
// attributions reported at runtime by the data loaders (engine.data.attributions, or tiles.json "attribution")
// are appended automatically under "Map & terrain data".
import { h, icon } from './dom.js';

export const CREDITS = [
  { section: 'cr.software', items: [
    { name: 'three.js', detail: 'WebGL 3D engine (incl. GLTFLoader, meshopt decoder, earcut)', license: 'MIT' },
    { name: 'JSBSim', detail: 'Flight dynamics model (the FDM used by FlightGear and Unreal Engine\'s JSBSim plugin), compiled to WebAssembly', license: 'LGPL-2.1' },
    { name: 'd3-celestial data', detail: 'Star catalogue and Milky Way outlines (Olaf Frohn)', license: 'BSD-3-Clause' },
    { name: 'Rendering techniques', detail: 'Hillaire 2020 atmosphere, Schneider/Vos cloudscapes, Tessendorf FFT ocean, CDLOD terrain, GTAO, AMD CAS — reimplemented', license: '' },
  ] },
  { section: 'cr.aircraft', items: [
    { name: 'Cessna 172P', detail: 'FlightGear c172p team (A. Gidenstam, G. Agostinho, W. Bragg, J. Vera del Campo, C. de l\'Hamaide et al.) — model, cockpit, sounds; FDM: JSBSim team', license: 'GPL-2.0' },
    { name: 'Airbus A320', detail: 'FlightGear A320-family (Josh Davidson, Jonathan Redpath, Matthew Maring et al.; 3D Semir Gebran, Thorsten Herrmann) — model, FDM/FBW, sounds (CFM56 by SASA)', license: 'GPL-2.0' },
    { name: 'F-16 Fighting Falcon', detail: 'FlightGear F-16 (Erik Hofman, Nikolai V. Chr. et al.) — model, cockpit, sounds (Timi, GEED, FGUK); FDM: JSBSim team', license: 'GPL-2.0' },
    { name: 'AI and static airliners', detail: 'FlightGear AI aircraft (fgdata) and their livery authors', license: 'GPL-2.0' },
    { name: 'FlightGear base sounds', detail: 'fgdata: wind, rumble, tyre squeal, gear, flaps, warnings', license: 'GPL-2.0' },
  ] },
  { section: 'cr.data', items: [
    { name: 'Copernicus Sentinel-2', detail: 'Contains modified Copernicus Sentinel-2 data (2023–2025), ESA', license: '' },
    { name: 'Satellogic EarthView', detail: 'High-resolution imagery strips', license: 'CC BY 4.0' },
    { name: 'USGS 3D Elevation Program', detail: 'DEMs and LiDAR point clouds (CA_SanFrancisco_1_B23, CA_CaliforniaGaps_3_B23, NoCal Wildfires QL1 2018, CA_AlamedaCo_3_2021)', license: 'Public domain' },
    { name: 'NOAA NCEI CUDEM', detail: 'San Francisco Bay topobathy', license: 'Public domain' },
    { name: 'Mapzen / AWS Terrain Tiles', detail: 'Elevation fallback', license: 'Public domain / attribution' },
    { name: 'ESA WorldCover 2021', detail: 'Land cover', license: 'CC BY 4.0' },
    { name: 'Overture Maps Foundation', detail: 'Buildings, roads, land use, water, infrastructure — © OpenStreetMap contributors (ODbL), Esri Community Maps (CC BY 4.0), Microsoft ML Buildings (ODbL), CDLA-Permissive-2.0 sources', license: 'ODbL / CDLA' },
    { name: 'X-Plane Scenery Gateway', detail: 'SFO and OAK airport layouts (apt.dat, via FlightGear)', license: 'GPL-2.0' },
  ] },
  { section: 'cr.team', items: [
    { name: 'San Francisco Flight', detail: 'Built with Claude (Opus 5.5) by a team of parallel agents', license: '' },
  ] },
];

export function buildCreditsSheet(ui) {
  const e = ui.engine;
  const extra = [].concat(e.data?.attributions || e.data?.attribution || e.data?.tiles?.index?.attribution || []).filter(Boolean).map(String);
  const sections = CREDITS.map((s) => ({ ...s, items: [...s.items] }));
  if (extra.length) {
    let d = sections.find((s) => s.section === 'cr.data');
    if (!d) sections.push((d = { section: 'cr.data', items: [] }));
    for (const a of extra) if (!d.items.some((i) => i.name === a || i.detail === a)) d.items.push({ name: a, detail: '', license: '' });
  }
  const body = h('div.hx-sheet-body.hx-credits',
    ...sections.map((s) => h('section.hx-cr-sec',
      h('div.hx-key-sec-title', icon(s.section === 'cr.team' ? 'heart' : s.section === 'cr.data' ? 'globe' : s.section === 'cr.aircraft' ? 'plane' : 'monitor'), h('span', { i18n: s.section })),
      ...s.items.map((it) => h('div.hx-cr-row',
        h('div.hx-cr-main', h('div.hx-cr-name', { text: it.name }), it.detail ? h('div.hx-cr-detail', { text: it.detail }) : null),
        it.license ? h('div.hx-cr-lic', { text: it.license }) : null)))),
    h('div.hx-cr-note', { i18n: 'cr.license' }));
  const el = h('div.hx-sheet-inner', h('div.hx-sheet-head', h('div.hx-sheet-title', { i18n: 'cr.title' })), body);
  return { el };
}
