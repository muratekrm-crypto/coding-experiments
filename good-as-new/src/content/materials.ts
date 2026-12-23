/**
 * The fourteen things on the shelf that aren't spare parts. Ratings from 0, useless, to 5,
 * excellent, are those of docs/design/faults.md; what they mean in degrees, bar and hours is in
 * `src/sim/car/patch.ts`. Nothing says which patch works where: that follows.
 */
import type { Material } from '../sim/car/types.ts';

export const materials: Record<string, Material> = {
  tape: {
    name: 'insulating tape',
    does: { seal: 2, bind: 3, tension: 1, conduct: 0, insulate: 4, fill: 1, hush: 1 },
    stands: { heat: 1, pressure: 1, water: 1, petrol: 1, oil: 1, shaking: 3 },
    fussy: 0.8,
    sudden: 0.25,
    dies: {
      heat: 'slid off in its own glue', pressure: 'was blown off', water: 'let go in the wet',
      petrol: 'dissolved', oil: 'slid off on the oil', shaking: 'worked loose',
    },
    harms: { smears: 0.15 },
  },
  tube: {
    name: 'inner tube',
    does: { seal: 4, bind: 3, tension: 2, conduct: 0, insulate: 3, fill: 3, hush: 3 },
    stands: { heat: 2, pressure: 1, water: 5, petrol: 1, oil: 1, shaking: 4 },
    // Rubber stretched over a hole balloons, unless something holds it down.
    tied: { pressure: 3 },
    fussy: 0.25,
    sudden: 0.7,
    dies: {
      heat: 'went hard and split', pressure: 'ballooned and split beside the clip', water: 'rotted',
      petrol: 'swelled up and tore', oil: 'swelled up and tore', shaking: 'wore through',
    },
    harms: {},
  },
  wire: {
    name: 'wire',
    does: { seal: 0, bind: 4, tension: 4, conduct: 3, insulate: 0, fill: 1, hush: 0 },
    stands: { heat: 5, pressure: 5, water: 4, petrol: 5, oil: 5, shaking: 2 },
    fussy: 0.1,
    sudden: 1,
    dies: {
      heat: 'burnt through', pressure: 'was pulled apart', water: 'rusted through', petrol: 'rusted through',
      oil: 'slipped', shaking: 'got tired and snapped',
    },
    harms: { stiff: 0.6 },
  },
  tie: {
    name: 'cable tie',
    does: { seal: 0, bind: 4, tension: 2, conduct: 0, insulate: 1, fill: 0, hush: 1 },
    stands: { heat: 1, pressure: 5, water: 5, petrol: 3, oil: 4, shaking: 4 },
    fussy: 0,
    sudden: 1,
    dies: {
      heat: 'melted', pressure: 'was pulled apart', water: 'went brittle', petrol: 'went brittle',
      oil: 'slipped', shaking: 'snapped',
    },
    harms: {},
  },
  tights: {
    name: 'tights',
    does: { seal: 0, bind: 2, tension: 3, conduct: 0, insulate: 0, fill: 1, hush: 1 },
    stands: { heat: 2, pressure: 5, water: 3, petrol: 4, oil: 2, shaking: 3 },
    fussy: 0,
    sudden: 0.5,
    dies: {
      heat: 'melted', pressure: 'stretched', water: 'stretched until it hung loose', petrol: 'frayed',
      oil: 'slipped off, soaked in oil', shaking: 'frayed and tore',
    },
    harms: {},
  },
  rope: {
    name: 'rope',
    does: { seal: 0, bind: 3, tension: 3, conduct: 0, insulate: 0, fill: 1, hush: 2 },
    stands: { heat: 1, pressure: 5, water: 2, petrol: 4, oil: 3, shaking: 3 },
    fussy: 0,
    sudden: 0.6,
    dies: {
      heat: 'burnt through', pressure: 'was pulled apart', water: 'went slack in the wet', petrol: 'frayed',
      oil: 'slipped', shaking: 'frayed through',
    },
    harms: {},
  },
  soap: {
    name: 'soap',
    does: { seal: 3, bind: 0, tension: 0, conduct: 0, insulate: 0, fill: 2, hush: 4 },
    stands: { heat: 1, pressure: 1, water: 0, petrol: 5, oil: 3, shaking: 2 },
    fussy: 0.2,
    sudden: 0,
    dies: {
      heat: 'dried to dust', pressure: 'was pushed out', water: 'washed out', petrol: 'dried to dust',
      oil: 'was rubbed away', shaking: 'crumbled away',
    },
    harms: { glazes: 0.05 },
  },
  gum: {
    name: 'chewing gum',
    does: { seal: 3, bind: 1, tension: 0, conduct: 0, insulate: 1, fill: 2, hush: 1 },
    stands: { heat: 0, pressure: 1, water: 4, petrol: 0, oil: 2, shaking: 3 },
    fussy: 0.6,
    sudden: 0.3,
    dies: {
      heat: 'melted and ran', pressure: 'was pushed out', water: 'came unstuck', petrol: 'dissolved',
      oil: 'came unstuck', shaking: 'crumbled away',
    },
    harms: { smears: 0.1, clogs: 0.05 },
  },
  tin: {
    name: 'tin can and clips',
    does: { seal: 3, bind: 3, tension: 1, conduct: 4, insulate: 0, fill: 1, hush: 0 },
    stands: { heat: 5, pressure: 1, water: 3, petrol: 5, oil: 5, shaking: 2 },
    fussy: 0.1,
    sudden: 0.4,
    dies: {
      heat: 'burnt through', pressure: 'was blown open', water: 'rusted through', petrol: 'rusted through',
      oil: 'slipped', shaking: 'worked its clips loose',
    },
    harms: { tears: 0.25, stiff: 0.3 },
  },
  card: {
    name: 'cardboard',
    does: { seal: 2, bind: 0, tension: 0, conduct: 0, insulate: 2, fill: 3, hush: 2 },
    stands: { heat: 2, pressure: 1, water: 1, petrol: 1, oil: 2, shaking: 3 },
    fussy: 0.3,
    sudden: 0.3,
    dies: {
      heat: 'charred', pressure: 'was blown out', water: 'soaked and washed out', petrol: 'soaked and washed out',
      oil: 'soaked through', shaking: 'wore to shreds',
    },
    harms: {},
  },
  foil: {
    name: 'kitchen foil',
    does: { seal: 1, bind: 1, tension: 0, conduct: 5, insulate: 0, fill: 1, hush: 0 },
    stands: { heat: 4, pressure: 0, water: 4, petrol: 5, oil: 5, shaking: 1 },
    fussy: 0.1,
    sudden: 0.5,
    dies: {
      heat: 'burnt through', pressure: 'was blown to shreds', water: 'corroded', petrol: 'tore', oil: 'tore',
      shaking: 'tore',
    },
    harms: {},
  },
  egg: {
    name: 'an egg',
    does: { seal: 3, bind: 0, tension: 0, conduct: 0, insulate: 0, fill: 1, hush: 0 },
    stands: { heat: 3, pressure: 2, water: 5, petrol: 5, oil: 5, shaking: 4 },
    inside: true,
    fussy: 0.1,
    sudden: 0.6,
    dies: {
      heat: 'flaked off', pressure: 'was pushed out', water: 'flaked off', petrol: 'flaked off',
      oil: 'flaked off', shaking: 'flaked off',
    },
    harms: { clogs: 0.18 },
  },
  putty: {
    name: 'two-part putty',
    does: { seal: 4, bind: 3, tension: 1, conduct: 0, insulate: 2, fill: 4, hush: 2 },
    stands: { heat: 3, pressure: 3, water: 4, petrol: 3, oil: 3, shaking: 3 },
    fussy: 0.9,
    sets: 1,
    brittle: true,
    sudden: 1,
    dies: {
      heat: 'cracked in the heat', pressure: 'was pushed off', water: 'came off', petrol: 'softened and came off',
      oil: 'never took on the oily metal', shaking: 'cracked',
    },
    harms: {},
  },
  honey: {
    name: 'Engine Molasses',
    does: { seal: 1, bind: 0, tension: 0, conduct: 0, insulate: 0, fill: 1, hush: 5 },
    stands: { heat: 2, pressure: 1, water: 0, petrol: 1, oil: 5, shaking: 5 },
    fussy: 0,
    sudden: 0,
    dies: {
      heat: 'thinned out and burnt off', pressure: 'was squeezed out', water: 'washed out',
      petrol: 'dissolved', oil: 'thinned out', shaking: 'ran off',
    },
    harms: { thickens: 0.5, clogs: 0.03 },
  },
};
