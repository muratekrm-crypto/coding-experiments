// Finds: the objects hidden under the sprinkles (docs/SPEC.md, "Finds"). The
// world generator places them in this table's order, zone by zone
// (WORLD_GEN.findsPerZone), and puts the last row, the Hair, somewhere in
// zones 6 to 9; FindPlacement.index is an index into this table.
//
// A find is uncovered when every sprinkle over it is gone, by anyone's hand,
// and picked up by walking up to it (FIND_TUNING.reach). It pays stars and a
// small permanent bonus: the named stat is multiplied by `mult` for the rest
// of the shift. The stat is one the player still has a use for when the find
// turns up: how fast a pour runs (pourRate, inletIntake) is not one, since the
// pouch empties at once from Instant Deposit on, which every player owns
// before the first zone with such a find is worked (tests/content/moves.test.ts).
// A few also pay dollars once, worth `cashSecs` seconds of the income of the
// last ten minutes (like an order tip). `note` is a designer's note in English,
// never shown: what the object is and the draft of its one dry line (the
// card's text lives in the strings table).

import type { StatKey } from './stats.ts';

export interface FindDef {
  id: string;
  /** Zone it is hidden in; 0 for the Hair, whose zone the generator draws from 6 to 9. */
  zone: number;
  stars: number;
  bonus: { stat: StatKey; mult: number };
  /** Dollars paid once when picked up, as seconds of the player's recent income. */
  cashSecs?: number;
  /** The Hair: no marker, no glint worth the name, found only with the fully upgraded fork. */
  hair?: boolean;
  note: string;
}

export const FINDS: readonly FindDef[] = [
  // zone 1, classic
  { id: 'birthdayCandle', zone: 1, stars: 2, bonus: { stat: 'pluckRate', mult: 1.03 }, note: 'A birthday candle, unlit. The wish is presumably still in there.' },
  { id: 'contactLens', zone: 1, stars: 2, bonus: { stat: 'snapRadius', mult: 1.05 }, note: 'A contact lens. Things look sharper already.' },
  // zone 2, chocolate
  { id: 'raisin', zone: 2, stars: 2, bonus: { stat: 'raiseMult', mult: 1.02 }, note: 'A raisin. Allegedly.' },
  { id: 'button', zone: 2, stars: 2, bonus: { stat: 'pouchCap', mult: 1.03 }, note: 'A button off an apron. Sew it back on, there is room for a few more.' },
  // zone 3, confetti
  { id: 'fortuneSlip', zone: 3, stars: 2, bonus: { stat: 'tipMult', mult: 1.05 }, note: 'A fortune-cookie slip: "You will find something small."' },
  { id: 'paperUmbrella', zone: 3, stars: 2, bonus: { stat: 'hookupRange', mult: 1.03 }, note: 'A cocktail umbrella, folded. Forecast: sprinkles.' },
  // zone 4, hundreds and thousands
  { id: 'guitarPick', zone: 4, stars: 2, bonus: { stat: 'brushRate', mult: 1.03 }, note: 'A guitar pick. The brush strokes come easier now.' },
  { id: 'tinyScrew', zone: 4, stars: 2, bonus: { stat: 'pushSpeed', mult: 1.03 }, note: 'A tiny screw. Nothing seems to be missing one. Yet.' },
  // zone 5, stars
  { id: 'scratchCard', zone: 5, stars: 2, bonus: { stat: 'tipMult', mult: 1.03 }, cashSecs: 120, note: 'A scratch card, already scratched. It won.' },
  { id: 'die', zone: 5, stars: 2, bonus: { stat: 'antRate', mult: 1.03 }, note: 'A die. It came up six. It always comes up six.' },
  // zone 6, pearls
  { id: 'pearlEarring', zone: 6, stars: 2, bonus: { stat: 'vacRange', mult: 1.03 }, note: 'A pearl earring. The only real pearl in the zone.' },
  { id: 'bottleCap', zone: 6, stars: 2, bonus: { stat: 'hopperCap', mult: 1.05 }, note: 'A bottle cap. Under it: "Try again."' },
  // zone 7, crunch
  { id: 'appointmentCard', zone: 7, stars: 2, bonus: { stat: 'walkSpeed', mult: 1.02 }, note: 'An appointment card. Dentist, Tuesday. Brisk walking recommended.' },
  { id: 'paperclip', zone: 7, stars: 2, bonus: { stat: 'pouchCap', mult: 1.03 }, note: 'A paperclip, bent into a small hook. Useful.' },
  { id: 'marble', zone: 7, stars: 2, bonus: { stat: 'rideSpeed', mult: 1.03 }, note: 'A marble. Somebody has lost one of theirs.' },
  // zone 8, coconut
  { id: 'seashell', zone: 8, stars: 2, bonus: { stat: 'vacSuction', mult: 1.03 }, note: 'A seashell. Hold it to your ear: it sounds like the crumb vac.' },
  { id: 'stamp', zone: 8, stars: 2, bonus: { stat: 'tipMult', mult: 1.03 }, note: 'A postage stamp, first class. It got here eventually.' },
  { id: 'domino', zone: 8, stars: 2, bonus: { stat: 'postPull', mult: 1.03 }, note: 'A domino, double six. It would like to knock something over.' },
  // zone 9, rock candy
  { id: 'key', zone: 9, stars: 2, bonus: { stat: 'botSpeed', mult: 1.03 }, note: 'A key. Not to anything here.' },
  { id: 'watchBattery', zone: 9, stars: 2, bonus: { stat: 'botWidth', mult: 1.03 }, note: 'A watch battery. Still has some charge. The busbots noticed.' },
  { id: 'oldCoin', zone: 9, stars: 2, bonus: { stat: 'raiseMult', mult: 1.01 }, cashSecs: 120, note: 'An old coin. It is worth more than it says.' },
  // zone 10, gilded
  { id: 'weddingRing', zone: 10, stars: 2, bonus: { stat: 'handPremium', mult: 1.05 }, note: "The cook's wedding ring. The cook will be relieved." },
  { id: 'goldTooth', zone: 10, stars: 2, bonus: { stat: 'raiseMult', mult: 1.02 }, cashSecs: 90, note: 'A gold tooth. Nobody at the counter is smiling.' },
  { id: 'cufflink', zone: 10, stars: 2, bonus: { stat: 'deckWidth', mult: 1.03 }, note: 'A cufflink. Its other half is presumably at Table 7.' },
  // the Hair
  { id: 'hair', zone: 0, stars: 3, bonus: { stat: 'snapRadius', mult: 1.05 }, hair: true, note: 'A single hair. Better you than the customer.' },
];

/** Index of the Hair (the generator places it after every other find). */
export const HAIR_INDEX = FINDS.length - 1;

/** Picking up and seeing finds. Distances in metres along the surface. */
export const FIND_TUNING = {
  /** How close the player must stand to pick an uncovered find up. */
  reach: 2.5,
} as const;
