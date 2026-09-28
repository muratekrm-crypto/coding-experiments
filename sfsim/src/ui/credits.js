// In-app credits. LEAD: complete CREDITS below (it is rendered as-is, grouped by section); data-source
// attributions reported at runtime by the data loaders (engine.data.attributions, or tiles.json "attribution")
// are appended automatically under "Map & terrain data".
import { h, icon } from './dom.js';

export const CREDITS = [
  { section: 'cr.software', items: [
    { name: 'three.js', detail: 'WebGL 3D engine', license: 'MIT' },
    { name: 'JSBSim', detail: 'Flight dynamics model, compiled to WebAssembly', license: 'LGPL-2.1' },
  ] },
  { section: 'cr.aircraft', items: [
    { name: 'Cessna 172P', detail: 'FlightGear c172p team — model, cockpit, sounds', license: 'GPL-2.0' },
    { name: 'Airbus A320-family', detail: 'FlightGear A320-family (J. Davidson et al.) — model; CFM56 sounds by SASA', license: 'GPL-2.0' },
    { name: 'F-16 Fighting Falcon', detail: 'FlightGear F-16 team — model; engine sounds by Timi, GEED, FGUK', license: 'GPL-2.0' },
    { name: 'FlightGear base sounds', detail: 'fgdata: wind, rumble, squeal, gear, flaps', license: 'GPL-2.0' },
  ] },
  { section: 'cr.data', items: [
    { name: 'X-Plane Scenery Gateway', detail: 'SFO airport layout (apt.dat, via FlightGear)', license: 'GPL-2.0' },
  ] },
  { section: 'cr.team', items: [
    { name: 'San Francisco Flight', detail: 'Built with Claude by a team of agents', license: '' },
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
