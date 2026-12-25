/**
 * The cars of Demirkuyu: whose they are, and what the years have done to them before anybody brings
 * them to you. There is one of each, and each remembers everything. Then the people who come once,
 * with whatever they were driving. Who the others are is in `people/`.
 */
import type { Cause, SlotId } from '../sim/car/types.ts';
import type { Passer, Town } from '../sim/day/types.ts';

/** No town in Turkey has this number, so nobody's car is meant. */
const plate = (letters: string, number: string): string => `82 ${letters} ${number}`;

/** Parts that have seen better days. Not broken, and a good mechanic says so. */
const tired = (parts: Readonly<Record<SlotId, number>>): Cause => (car, roll) => {
  for (const [slot, wear] of Object.entries(parts)) {
    const own = car.parts[slot];
    // Another model may do without it.
    if (own !== undefined) own.wear = Math.max(own.wear, wear * roll.range(0.92, 1.04));
  }
};

/** What is worn on whose car from the beginning, as causes, so that it gets there by the same door as everything else. */
export const wear: Readonly<Record<string, Cause>> = {
  /** Four kilometres a day. Nothing is worn, and all the rubber is as old as the car. */
  'worn: cream': tired({ hose_top: 0.45, hose_heater: 0.5, belt: 0.35, silencer: 0.6 }),
  /** Seventy thousand a year, and somebody on every seat. */
  'worn: taxi': tired({
    points: 0.45, plug_1: 0.5, plug_2: 0.5, plug_3: 0.5, plug_4: 0.5, air_filter: 0.6, clutch: 0.5, pads_fl: 0.6, pads_fr: 0.6,
    seat_driver: 0.85, seat_rear: 0.7, mat_driver: 0.85,
  }),
  /** Two hundred kilos of melons. */
  'worn: pickup': tired({ clutch: 0.6, hose_top: 0.5, hose_bottom: 0.5, shoes_rl: 0.6, shoes_rr: 0.6, damper_rl: 0.6, damper_rr: 0.6 }),
  /** Put together from three others by a cousin. */
  'worn: patchwork': tired({ belt: 0.4, lead_2: 0.5, plug_3: 0.55, hose_bottom: 0.55, air_filter: 0.6, silencer: 0.6, damper_fl: 0.6 }),
  /** Night, hill, potholes. */
  'worn: red': tired({ damper_fl: 0.55, damper_fr: 0.6, pads_fl: 0.5, pads_fr: 0.5, clutch: 0.45 }),
  /** Fourteen hours a day, and the boss says it's fine. */
  'worn: minibus': tired({ pads_fl: 0.6, pads_fr: 0.6, clutch: 0.55, points: 0.45, oil_filter: 0.6, air_filter: 0.6 }),
  /** Salt. */
  'worn: van': tired({ silencer: 0.6, exhaust_mid: 0.6, clamp_neg: 0.4, hanger_3: 0.6 }),
  /** It shines. That it runs is a bonus. */
  'worn: airliner': tired({ hose_top: 0.55, hose_bottom: 0.55, belt: 0.4, fuel_filter: 0.6, plug_1: 0.5, plug_4: 0.5 }),
  /** From the hairdresser's to the bus station and back, and nobody ever looks at the water. There is just enough left for the way to work. */
  'worn: ribbon': (car, roll) => {
    const { coolant } = car.fluids;
    coolant.level = Math.min(coolant.level, 0.585 + 0.001 * roll.wobble());
  },
  /** Nothing wrong with it, only time. */
  'oil is due': (car) => {
    const filter = car.parts['oil_filter'];
    if (filter !== undefined) filter.wear = 0.9;
    car.fluids.oil.age = 9000;
  },
};

const by = (name: string, as: string, colour: string, letters: string, number: string, odo: number): Passer =>
  ({ name, as, colour, plate: plate(letters, number), odo });

const passers: readonly Passer[] = [
  by('Nuri', 'Nuri, who sells lottery tickets', 'white', 'AC', '418', 71_000),
  by('Müjgan Hanım', 'Müjgan Hanım, whose parrot answers for her', 'mustard', 'AF', '207', 48_000),
  by('Sergeant Cemal', 'Sergeant Cemal, on leave', 'green', 'AH', '733', 83_000),
  by('the imam', 'the imam, late for a wedding', 'grey', 'AK', '119', 62_000),
  by('Tülay', 'Tülay, with a cake on the back seat', 'red', 'AL', '566', 39_000),
  by('Hüsnü', 'Hüsnü, who is moving house, all of it on the roof', 'blue', 'BC', '902', 91_000),
  by('Doctor Selim', 'Doctor Selim, a real one', 'white', 'BE', '331', 44_000),
  by('Pakize', 'Pakize, who has never driven this far', 'beige', 'BH', '054', 27_000),
  by('Kâzım', 'Kâzım, with nine pigeons', 'brown', 'BK', '640', 87_000),
  by('Müzeyyen', 'Müzeyyen, who sews wedding dresses and has one on the back seat', 'white', 'BN', '276', 52_000),
  by('Rasim', 'Rasim, who sells carpets and has one with him', 'orange', 'CA', '488', 76_000),
  by('Sevim Hanım', 'Sevim Hanım, back from the notary', 'grey', 'CE', '161', 58_000),
  by('Ferit', 'Ferit, one of twins, and he won’t say which', 'yellow', 'CF', '222', 66_000),
  by('Orhan', 'Orhan, goalkeeper, second division', 'green', 'CK', '001', 80_000),
  by('Fahriye', 'Fahriye, with her mother and her mother’s chair', 'blue', 'CL', '377', 69_000),
  by('Mümtaz Bey', 'Mümtaz Bey, a judge, retired', 'black', 'DA', '010', 41_000),
  by('Dursun', 'Dursun, who has come down from the mountain', 'white', 'DE', '845', 94_000),
  by('Leman', 'Leman, from the bank', 'red', 'DF', '513', 33_000),
  by('the beekeeper', 'a beekeeper, and it is better not to ask what is in the boot', 'brown', 'DH', '706', 85_000),
  by('Turgut', 'Turgut, who has a cousin in Germany', 'silver', 'DK', '194', 60_000),
  by('Hatice Teyze', 'Hatice Teyze, seventy-nine, driving since Tuesday', 'beige', 'EA', '068', 36_000),
  by('Ziya', 'Ziya, who tunes the minaret loudspeakers', 'grey', 'EC', '459', 73_000),
  by('the magician', 'a magician, on his way to a birthday', 'purple', 'EF', '777', 55_000),
  by('Suat', 'Suat, with the exam papers of a whole school', 'white', 'EH', '326', 64_000),
  by('Gönül', 'Gönül, who has just been left, or has just left', 'blue', 'EK', '580', 49_000),
  by('Bahri', 'Bahri, from the lighthouse', 'white', 'FA', '143', 78_000),
  by('the referee', 'a referee, looking behind him', 'black', 'FC', '090', 57_000),
  by('Nimet', 'Nimet, with eleven dozen eggs', 'orange', 'FE', '611', 70_000),
  by('Ekrem', 'Ekrem, who collects clocks', 'brown', 'FH', '249', 46_000),
  by('Sıdıka Hanım', 'Sıdıka Hanım, whose late husband always did this', 'green', 'FK', '835', 31_000),
  by('Yaşar', 'Yaşar, who paints the lines on roads', 'yellow', 'HA', '402', 89_000),
  by('the cellist', 'a cellist, or rather a cello with somebody behind it', 'grey', 'HC', '177', 54_000),
  by('Celal', 'Celal, who has sold it already and hasn’t said so', 'red', 'HE', '964', 92_000),
  by('Meliha', 'Meliha, driving instructor', 'white', 'HF', '050', 77_000),
  by('İlyas', 'İlyas, with a goat', 'blue', 'HK', '318', 88_000),
  by('Aysel', 'Aysel, who is going to the sea', 'yellow', 'KA', '729', 43_000),
];

export const town: Town = {
  cars: {
    cream: { model: 'keklik', owner: 'hayri', colour: 'cream', plate: plate('AB', '210'), odo: 38_000, worn: 'worn: cream', wears: ['hayri'] },
    taxi: { model: 'keklik', owner: 'fikret', colour: 'yellow', plate: plate('T', '0077'), odo: 86_000, worn: 'worn: taxi', wears: ['taxi'] },
    pickup: { model: 'keklik', owner: 'bayram', colour: 'blue', plate: plate('AR', '355'), odo: 79_000, worn: 'worn: pickup' },
    deluxe: { model: 'keklik', owner: 'perihan', colour: 'dark green', plate: plate('AA', '001'), odo: 29_000 },
    seven: { model: 'keklik', owner: 'rustu', colour: 'white', plate: plate('RE', '007'), odo: 61_000 },
    red: { model: 'findik', owner: 'gulizar', colour: 'red', plate: plate('GE', '903'), odo: 74_000, worn: 'worn: red' },
    blue: { model: 'findik', owner: 'anahit', colour: 'pale blue', plate: plate('MA', '440'), odo: 35_000 },
    patchwork: { model: 'findik', owner: 'onur', colour: 'red, green and primer', plate: plate('PT', '666'), odo: 91_000, worn: 'worn: patchwork' },
    minibus: { model: 'kervan', owner: 'nevzat', driver: 'adem', colour: 'cream and turquoise', plate: plate('M', '0134'), odo: 84_000, worn: 'worn: minibus' },
    van: { model: 'kervan', owner: 'salih', colour: 'grey, once', plate: plate('SF', '612'), odo: 82_000, worn: 'worn: van' },
    airliner: { model: 'tayyare', owner: 'zeki', colour: 'pink and white', plate: plate('ZZ', '058'), odo: 95_000, worn: 'worn: airliner' },
    /** The card over the plate says something else, and only today. */
    ribbon: { model: 'keklik', owner: 'bride', colour: 'white', plate: plate('BN', '275'), odo: 52_000, worn: 'worn: ribbon' },
    turna: { model: 'turna', owner: 'sabri', colour: 'pearl grey', plate: plate('SM', '067'), odo: 66_000 },
    black: { model: 'keklik gt', owner: 'cengiz', colour: 'black', plate: plate('DR', '100'), odo: 22_000 },
  },
  model: 'keklik',
  passers,
};
