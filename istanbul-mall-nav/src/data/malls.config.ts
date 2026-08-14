import type { MallSide } from '../engine/types';
import type { ArchetypeKind } from './layouts';

/**
 * Directory of Istanbul shopping malls covered by the app.
 *
 * Malls, districts and sides are real. Each mall is assigned the layout
 * archetype matching its actual interior form (Kanyon's curved canyon,
 * Akmerkez's triangular atrium, Vadistanbul's linear street...). Store
 * directories come from web research (`src/data/research`); floor plans
 * remain schematic approximations, not survey data.
 */
export type MallSize = 'S' | 'M' | 'L' | 'XL';

/** Documented position of a big-format tenant on the floor plate. */
export type AnchorHint = 'west-end' | 'east-end' | 'center' | 'near-entrance' | 'far-end';

export interface MallConfig {
  id: string;
  name: string;
  district: string;
  side: MallSide;
  size: MallSize;
  /** Fallback floor levels when research has none. */
  levels: number[];
  archetype: ArchetypeKind;
  /** arc archetype: bend amount in degrees (~220 reads as a coil). */
  sweepDeg?: number;
  /**
   * Source-documented tenant placements (see shape dossiers), matched by
   * name substring — e.g. { IKEA: 'far-end' }.
   */
  anchorHints?: Record<string, AnchorHint>;
  blurb: string;
}

export const MALL_CONFIGS: MallConfig[] = [
  // ── European side ────────────────────────────────────────────────
  {
    id: 'cevahir',
    name: 'İstanbul Cevahir',
    district: 'Şişli',
    side: 'european',
    size: 'XL',
    levels: [-1, 0, 1, 2, 3],
    archetype: 'racetrack',
    blurb: 'One of the largest malls in Europe, right on the M2 metro line.',
  },
  {
    id: 'istinye-park',
    name: 'İstinyePark',
    district: 'Sarıyer',
    side: 'european',
    size: 'XL',
    levels: [-1, 0, 1, 2],
    archetype: 'ring',
    blurb: 'Upscale shopping around a central ring with an open-air bazaar.',
  },
  {
    id: 'zorlu',
    name: 'Zorlu Center',
    district: 'Beşiktaş',
    side: 'european',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'ring',
    anchorHints: { Apple: 'center' },
    blurb: 'Luxury mall with the Zorlu PSM performance hall.',
  },
  {
    id: 'kanyon',
    name: 'Kanyon',
    district: 'Levent',
    side: 'european',
    size: 'M',
    levels: [-1, 0, 1, 2],
    archetype: 'arc',
    sweepDeg: 150,
    blurb: 'Iconic 26-meter-deep curved canyon on Büyükdere Avenue.',
  },
  {
    id: 'akmerkez',
    name: 'Akmerkez',
    district: 'Etiler',
    side: 'european',
    size: 'M',
    levels: [0, 1, 2, 3],
    archetype: 'triangle',
    blurb: 'Etiler classic built around a triangular atrium.',
  },
  {
    id: 'mall-of-istanbul',
    name: 'Mall of İstanbul',
    district: 'Başakşehir',
    side: 'european',
    size: 'XL',
    levels: [-1, 0, 1, 2],
    archetype: 'racetrack',
    anchorHints: { MOİPARK: 'center', Moipark: 'center' },
    blurb: 'Mega mall with the MOİPARK indoor theme park.',
  },
  {
    id: 'forum-istanbul',
    name: 'Forum İstanbul',
    district: 'Bayrampaşa',
    side: 'european',
    size: 'XL',
    levels: [0, 1],
    archetype: 'cross',
    anchorHints: { IKEA: 'far-end', 'SEA LIFE': 'far-end', Akvaryum: 'far-end' },
    blurb: 'Home of the İstanbul Akvaryum and LEGOLAND Discovery Centre.',
  },
  {
    id: 'marmara-forum',
    name: 'Marmara Forum',
    district: 'Bakırköy',
    side: 'european',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Big family mall near the E-5 in Bakırköy.',
  },
  {
    id: 'vadistanbul',
    name: 'Vadistanbul',
    district: 'Sarıyer',
    side: 'european',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'linear',
    blurb: 'A 500-meter covered shopping street in the valley.',
  },
  {
    id: 'citys-nisantasi',
    name: "City's Nişantaşı",
    district: 'Şişli',
    side: 'european',
    size: 'S',
    levels: [-1, 0, 1, 2, 3],
    archetype: 'ring',
    blurb: 'Boutique vertical mall in the heart of Nişantaşı.',
  },
  {
    id: 'historia',
    name: 'Historia',
    district: 'Fatih',
    side: 'european',
    size: 'M',
    levels: [-1, 0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Family mall overlooking the old city walls.',
  },
  {
    id: 'metrocity',
    name: 'Metrocity',
    district: 'Levent',
    side: 'european',
    size: 'M',
    levels: [-1, 0, 1, 2],
    archetype: 'ring',
    blurb: 'Connected directly to the Levent M2 metro station.',
  },
  {
    id: 'capacity',
    name: 'Capacity',
    district: 'Bakırköy',
    side: 'european',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Seaside-adjacent mall by the Bakırköy marina.',
  },
  {
    id: 'marmara-park',
    name: 'Marmara Park',
    district: 'Esenyurt',
    side: 'european',
    size: 'L',
    levels: [0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Planet-themed mega mall on the E-5 in Esenyurt.',
  },
  {
    id: 'venezia-mega-outlet',
    name: 'Venezia Mega Outlet',
    district: 'Gaziosmanpaşa',
    side: 'european',
    size: 'L',
    levels: [0, 1, 2],
    archetype: 'cross',
    blurb: 'Venice-themed outlet laid out along canals with gondolas.',
  },
  {
    id: '212-istanbul',
    name: '212 İstanbul Power Outlet',
    district: 'Bağcılar',
    side: 'european',
    size: 'M',
    levels: [0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Outlet destination near the Basın Ekspres road.',
  },
  // ── Asian side ───────────────────────────────────────────────────
  {
    id: 'akasya',
    name: 'Akasya',
    district: 'Üsküdar',
    side: 'asian',
    size: 'L',
    levels: [-1, 0, 1, 2, 3],
    archetype: 'arc',
    sweepDeg: 120,
    blurb: 'Acıbadem landmark curving around its garden, home to KidZania.',
  },
  {
    id: 'emaar-square',
    name: 'Emaar Square Mall',
    district: 'Üsküdar',
    side: 'asian',
    size: 'XL',
    levels: [-2, -1, 0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Luxury mall with an aquarium and underwater zoo.',
  },
  {
    id: 'palladium',
    name: 'Palladium',
    district: 'Ataşehir',
    side: 'asian',
    size: 'M',
    levels: [-1, 0, 1, 2, 3],
    archetype: 'racetrack',
    blurb: 'Ataşehir favourite with a distinctive glass dome.',
  },
  {
    id: 'metropol-istanbul',
    name: 'Metropol İstanbul',
    district: 'Ataşehir',
    side: 'asian',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'linear',
    blurb: 'At the foot of the tallest tower on the Asian side.',
  },
  {
    id: 'hilltown',
    name: 'Hilltown',
    district: 'Küçükyalı',
    side: 'asian',
    size: 'L',
    levels: [-1, 0, 1, 2],
    archetype: 'cross',
    blurb: 'Award-winning architecture above Küçükyalı marina.',
  },
  {
    id: 'buyaka',
    name: 'Buyaka',
    district: 'Ümraniye',
    side: 'asian',
    size: 'M',
    levels: [-1, 0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Ümraniye mall known for its twisted towers.',
  },
  {
    id: 'brandium',
    name: 'Brandium',
    district: 'Ataşehir',
    side: 'asian',
    size: 'M',
    levels: [0, 1, 2],
    archetype: 'racetrack',
    blurb: 'Residence-and-retail complex on the D-100.',
  },
  {
    id: 'tepe-nautilus',
    name: 'Tepe Nautilus',
    district: 'Kadıköy',
    side: 'asian',
    size: 'L',
    levels: [0, 1, 2],
    archetype: 'racetrack',
    blurb: "Kadıköy's pioneer mall, coiled like its nautilus namesake.",
  },
  {
    id: 'optimum',
    name: 'Optimum',
    district: 'Ataşehir',
    side: 'asian',
    size: 'L',
    levels: [0, 1, 2],
    archetype: 'arc',
    sweepDeg: 110,
    blurb: 'Outlet mall with an ice rink, near the Bosphorus bridge roads.',
  },
  {
    id: 'viaport-asia',
    name: 'Viaport Asia',
    district: 'Pendik',
    side: 'asian',
    size: 'XL',
    levels: [0, 1],
    archetype: 'cross',
    anchorHints: { Migros: 'near-entrance', '5M': 'near-entrance' },
    blurb: 'Sprawling outlet complex with the Viasea theme park.',
  },
  {
    id: 'watergarden',
    name: 'Watergarden',
    district: 'Ataşehir',
    side: 'asian',
    size: 'M',
    levels: [0, 1],
    archetype: 'ring',
    blurb: 'Food-and-entertainment promenade around a giant dancing fountain.',
  },
  {
    id: 'meydan-istanbul',
    name: 'Meydan İstanbul',
    district: 'Ümraniye',
    side: 'asian',
    size: 'L',
    levels: [0, 1],
    archetype: 'ring',
    anchorHints: { IKEA: 'far-end', 'Media Markt': 'far-end', MediaMarkt: 'far-end' },
    blurb: 'Open-square design with one of the city\'s biggest IKEA stores.',
  },
  {
    id: 'capitol',
    name: 'Capitol',
    district: 'Üsküdar',
    side: 'asian',
    size: 'M',
    levels: [-1, 0, 1, 2],
    archetype: 'triangle',
    blurb: 'Altunizade classic, one of the first malls on the Asian side.',
  },
];
