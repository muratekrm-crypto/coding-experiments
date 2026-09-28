// FDM source selection + patches for SF Flight (agent P). Used by tools/P/bundle-fdm.mjs and the Node tests.
//
// Every aircraft becomes a set of MEMFS files { 'aircraft/<model>/<model>.xml': text, 'engine/x.xml': text, ... }
// (JSBSim root layout: aircraft/ engine/ systems/). Patches are applied here, never to the source trees.
import fs from 'node:fs';
import path from 'node:path';
import { flattenPropertyList } from './proplist.mjs';

export const JSBSIM = process.env.JSBSIM_SRC || '/home/user/tools/jsbsim';
export const FG_C172P = '/home/user/c172p-team/c172p';
export const FG_A320 = '/home/user/fg/A320-family';
export const FG_F16 = '/home/user/fg/f16';

const read = (p) => fs.readFileSync(p, 'utf8');

/** Replace the <location name="NAME" unit="..."> x/y/z of a JSBSim XML text. */
export function setLocation(xml, name, unit, [x, y, z]) {
  const re = new RegExp(`<location\\s+name="${name}"\\s+unit="\\w+"\\s*>[\\s\\S]*?</location>`);
  if (!re.test(xml)) throw new Error(`location ${name} not found`);
  return xml.replace(re, `<location name="${name}" unit="${unit}"> <x> ${x} </x> <y> ${y} </y> <z> ${z} </z> </location>`);
}
/** Replace the location of a named <contact>. */
export function setContactLocation(xml, contactName, unit, [x, y, z]) {
  const re = new RegExp(`(<contact\\s+type="\\w+"\\s+name="${contactName}"\\s*>\\s*)<location\\s+unit="\\w+"\\s*>[\\s\\S]*?</location>`);
  if (!re.test(xml)) throw new Error(`contact ${contactName} not found`);
  return xml.replace(re, `$1<location unit="${unit}"> <x> ${x} </x> <y> ${y} </y> <z> ${z} </z> </location>`);
}
export function replaceOnce(xml, a, b, label = '') {
  if (typeof a === 'string' ? !xml.includes(a) : !a.test(xml)) throw new Error(`patch target not found ${label}: ${String(a).slice(0, 80)}`);
  return xml.replace(a, b);
}

/** Minify for shipping: drop comments + indentation, keep line structure (tableData is line based). */
export function minifyXml(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n') + '\n';
}


// ---------------------------------------------------------------------------------------------
// FlightGear FDM glue: FG aircraft read properties that FlightGear's JSBSim interface or Nasal scripts provide.
// P emulates the FG interface at run time (src/aircraft/fdm/flightmodel.js, FG_IFACE) and declares the rest with
// sensible "ready to fly" values in a generated system file (<property value="v">/path</property>).

const COMPONENTS = 'fcs_function|switch|pure_gain|summer|lag_filter|actuator|pid|kinematic|scheduled_gain|aerosurface_scale|integrator|deadband|sensor|lead_lag_filter|washout_filter|second_order_filter|accelerometer|gyro|magnetometer|distributor|angle|linear_actuator|waypoint_heading|waypoint_distance';

/** Absolute property paths read by a set of JSBSim XML texts but not produced by them. */
export function externalAbsolutePaths(texts) {
  const produced = new Set(), used = new Set();
  const reComp = new RegExp(`<(?:${COMPONENTS})\\s+name="(/[^"]+)"`, 'g');
  for (const raw of texts) {
    const t = raw.replace(/<!--[\s\S]*?-->/g, '');
    for (const m of t.matchAll(reComp)) produced.add(m[1]);
    for (const m of t.matchAll(/<output>\s*(\/[^<\s]+)\s*<\/output>/g)) produced.add(m[1]);
    for (const m of t.matchAll(/<property[^>]*\bvalue="[^"]*"[^>]*>\s*(\/[^<\s]+)\s*<\/property>/g)) produced.add(m[1]);
    for (const m of t.matchAll(/(?<![\w.\]\/-])-?(\/[A-Za-z_][\w-]*(?:\[\d+\])?(?:\/[\w-]+(?:\[\d+\])?)+)/g)) used.add(m[1]);
  }
  return [...used].filter((p) => !produced.has(p)).sort();
}

/** <system> file declaring properties with values. */
export function glueSystem(name, values, comment = '') {
  const lines = Object.entries(values).map(([p, v]) => `  <property value="${Number(v) || 0}">${p}</property>`);
  return `<?xml version="1.0"?>\n<!-- ${comment} -->\n<system name="${name}">\n${lines.join('\n')}\n</system>\n`;
}

/** Look up a FlightGear property default (tries the path as is and without [0] indices). */
function fgDefault(map, p) {
  if (map[p] !== undefined) return map[p];
  const q = p.replace(/\[0\]/g, '');
  if (map[q] !== undefined) return map[q];
  return undefined;
}

const A320_READY = {
  '/controls/fctl/switches/elac1': 1, '/controls/fctl/switches/elac2': 1, '/controls/fctl/switches/sec1': 1, '/controls/fctl/switches/sec2': 1,
  '/controls/fctl/switches/sec3': 1, '/controls/fctl/switches/fac1': 1, '/controls/fctl/switches/fac2': 1,
  '/systems/hydraulic/blue-psi': 3000, '/systems/hydraulic/green-psi': 3000, '/systems/hydraulic/yellow-psi': 3000, '/systems/hydraulic/yellow-accumulator-psi': 3000,
  '/systems/navigation/adr/operating-1': 1, '/systems/navigation/adr/operating-2': 1, '/systems/navigation/adr/operating-3': 1,
  '/services/chocks/enable': 0, '/controls/engines/engine[0]/cutoff': 0, '/controls/engines/engine[1]/cutoff': 0,
  '/engines/engine[0]/state': 3, '/engines/engine[1]/state': 3, '/FMGC/internal/vmo-mmo': 350, '/FMGC/FCU-working': 1,
  '/controls/gear/lever-cockpit': 3, '/controls/gear/lever': 1, '/controls/gear/nws-switch': 1,
  '/systems/acconfig/options/separate-tiller-axis': 1, '/controls/flight/aileron-drives-tiller': 0,
  '/it-fbw/law': 0, '/it-fbw/yaw-law': 0, '/systems/fbw/sidestick/active[0]': 1, '/systems/fbw/sidestick/active[1]': 0,
  '/options/maxflap': 0.8, '/systems/fadec/limit/flex-active': 0,
};

// ---------------------------------------------------------------------------------------------
// Aircraft definitions
// ---------------------------------------------------------------------------------------------
export const SOURCES = {
  // Cessna 172P — JSBSim repository model (standalone, no FlightGear dependencies), with the visual reference
  // point moved so that the gear sits where the FlightGear c172p 3D model (agent M) has its wheels.
  c172p: {
    model: 'c172p',
    origin: 'JSBSim aircraft/c172p (JSBSim team, LGPL-2.1)',
    files() {
      let xml = read(`${JSBSIM}/aircraft/c172p/c172p.xml`);
      // FG c172p-team VRP equivalent: main gear at (23.3, ±43, -51.0) in rel. VRP, nose (-41.3, 0, -56.0)
      xml = setLocation(xml, 'VRP', 'IN', [34.9, 0, 35.5]);
      return {
        'aircraft/c172p/c172p.xml': xml,
        'engine/eng_io320.xml': read(`${JSBSIM}/engine/eng_io320.xml`),
        'engine/prop_75in2f.xml': read(`${JSBSIM}/engine/prop_75in2f.xml`),
      };
    },
  },
  // Airbus A320-214 (CFM56-5B4) — FlightGear A320-family FDE by Josh Davidson (Octal450) et al. (GPL-2.0):
  // aerodynamics, ground reactions, mass, CFM56 engines and the flight-control systems (normal-law FBW, FCS, spoilers,
  // FADEC). The FG systems that are driven by Nasal (electrics, hydraulics, pneumatics, ECAM, FMGC, fuel transfer...) are
  // left out; their outputs are declared "ready to fly" in Systems/sfsim-a320-glue.xml, and the FG interface properties
  // (/velocities, /orientation, /gear, /engines, /controls ...) are driven by flightmodel.js each step.
  a320: {
    model: 'A320',
    origin: 'FlightGear A320-family FDE (Josh Davidson/Octal450 et al., GPL-2.0), reduced to the flight-relevant systems',
    keepSystems: ['a320-core', 'a320-fbw', 'a320-fcs', 'a320-spoilers', 'a320-cfm56-5b4-engine-fadec'],
    files() {
      const B = FG_A320, keep = this.keepSystems;
      let main = read(`${B}/FDE/A320-200-CFM.xml`);
      main = main.replace(/<system\s+file="([^"]+)"\s*\/>/g, (m, f) => (keep.includes(f) ? m : `<!-- sfsim: ${f} not used -->`));
      main = replaceOnce(main, '<system file="a320-core"/>', '<system file="sfsim-a320-glue"/>\n\t<system file="a320-core"/>', 'a320 glue');
      // engines feed straight from the centre + wing tanks (FG's transfer logic into 10-lb pipe tanks lives in Nasal/electrics)
      main = replaceOnce(main, /<engine file="cfm56-5b4_1">\s*<feed>5<\/feed>/, '<engine file="cfm56-5b4_1">\n\t\t\t<feed>2</feed> <feed>1</feed> <feed>0</feed>', 'feed 1');
      main = replaceOnce(main, /<engine file="cfm56-5b4_2">\s*<feed>6<\/feed>/, '<engine file="cfm56-5b4_2">\n\t\t\t<feed>2</feed> <feed>3</feed> <feed>4</feed>', 'feed 2');
      // the APU (engine[2]) is simulated by FG Nasal; drop it so set-running does not start it
      main = replaceOnce(main, /<engine file="APS3200">[\s\S]*?<\/engine>/, '<!-- sfsim: APU engine removed -->', 'apu');
      const out = { 'aircraft/A320/A320.xml': main };
      for (const f of fs.readdirSync(`${B}/FDE/Config`)) out[`aircraft/A320/FDE/Config/${f}`] = read(`${B}/FDE/Config/${f}`);
      for (const f of keep) out[`aircraft/A320/Systems/${f}.xml`] = read(`${B}/Systems/${f}.xml`);
      for (const f of ['cfm56-5b4_1.xml', 'cfm56-5b4_2.xml', 'direct.xml']) out[`aircraft/A320/Engines/${f}`] = read(`${B}/Engines/${f}`);
      // glue: every absolute FG property the kept files read but do not produce
      const ext = externalAbsolutePaths(Object.values(out));
      const defs = flattenPropertyList(read(`${B}/A320-main.xml`));
      const values = {};
      for (const p of ext) {
        let v = A320_READY[p];
        if (v === undefined) {
          if (p.startsWith('/systems/electrical/bus/')) v = /26v/.test(p) ? 26 : /\/ac/.test(p) ? 115 : 28;
          else if (p.startsWith('/systems/failures/')) v = 0;
          else v = fgDefault(defs, p);
        }
        values[p] = typeof v === 'number' ? v : 0;
      }
      values['inertia/empty-weight-x-in'] = -95.81;   // FG's JSBSim exposes this; 1.3.2 does not (a320-core cg calc)
      values.zero = 0;
      out['aircraft/A320/Systems/sfsim-a320-glue.xml'] = glueSystem('sfsim: FlightGear/Nasal-provided properties (ready to fly)', values,
        'Generated by tools/P/fdm-sources.mjs: defaults from A320-main.xml, overridden for a powered, ready-to-fly aircraft.');
      return out;
    },
  },
  // F-16 — JSBSim repository model (NASA TP-1538 data), VRP aligned to the FlightGear f16 model (VRP = model origin)
  f16: {
    model: 'f16',
    origin: 'JSBSim aircraft/f16 (Erik Hofman et al., LGPL-2.1)',
    files() {
      let xml = read(`${JSBSIM}/aircraft/f16/f16.xml`);
      xml = setLocation(xml, 'VRP', 'IN', [-180.65, 0, -0.9]);
      // FG f16 nose gear sits 3.5 in lower relative to the mains; match it so the model attitude on the ground agrees
      xml = setContactLocation(xml, 'NOSE_LG', 'IN', [-299.65, 0, -76.4]);
      const out = { 'aircraft/f16/f16.xml': xml };
      for (const f of fs.readdirSync(`${JSBSIM}/aircraft/f16/Systems`)) out[`aircraft/f16/Systems/${f}`] = read(`${JSBSIM}/aircraft/f16/Systems/${f}`);
      out['engine/F100-PW-229.xml'] = read(`${JSBSIM}/engine/F100-PW-229.xml`);
      out['engine/direct.xml'] = read(`${JSBSIM}/engine/direct.xml`);
      return out;
    },
  },
};

/** { rel: text } for one aircraft id (patched, not minified). */
export function aircraftFiles(id) {
  const src = SOURCES[id];
  if (!src) throw new Error(`unknown aircraft ${id}`);
  return src.files();
}

export function listSourceFiles() { return Object.keys(SOURCES); }
export { path };
