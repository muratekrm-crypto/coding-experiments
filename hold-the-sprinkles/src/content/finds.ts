// Finds: the objects hidden under the sprinkles (docs/SPEC.md, "Finds"). The
// world generator places them in this table's order, zone by zone
// (WORLD_GEN.findsPerZone), and puts the last row, the Hair, somewhere in
// zones 6 to 9; FindPlacement.index is an index into this table.
//
// Each find pays stars and a small permanent bonus: the named stat is
// multiplied by `mult` for the rest of the shift. A few also pay dollars once,
// worth `cashSecs` seconds of the player's income (like an order tip).
//
// Planned (M4): the rows have their first values; the card text is written in
// both languages when the system is built. `note` is a designer's note in
// English, never shown: what the object is and the draft of its one dry line.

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
  planned?: boolean;
}

export const FINDS: readonly FindDef[] = [
  // zone 1, classic
  { id: 'birthdayCandle', zone: 1, stars: 2, bonus: { stat: 'pluckRate', mult: 1.03 }, note: 'A birthday candle, unlit. The wish is presumably still in there.', planned: true },
  { id: 'contactLens', zone: 1, stars: 2, bonus: { stat: 'snapRadius', mult: 1.05 }, note: 'A contact lens. Things look sharper already.', planned: true },
  // zone 2, chocolate
  { id: 'raisin', zone: 2, stars: 2, bonus: { stat: 'raiseMult', mult: 1.02 }, note: 'A raisin. Allegedly.', planned: true },
  { id: 'button', zone: 2, stars: 2, bonus: { stat: 'pouchCap', mult: 1.03 }, note: 'A button off an apron. Sew it back on, there is room for a few more.', planned: true },
  // zone 3, confetti
  { id: 'fortuneSlip', zone: 3, stars: 2, bonus: { stat: 'tipMult', mult: 1.05 }, note: 'A fortune-cookie slip: "You will find something small."', planned: true },
  { id: 'paperUmbrella', zone: 3, stars: 2, bonus: { stat: 'pourRate', mult: 1.03 }, note: 'A cocktail umbrella, folded. Forecast: sprinkles.', planned: true },
  // zone 4, hundreds and thousands
  { id: 'guitarPick', zone: 4, stars: 2, bonus: { stat: 'brushRate', mult: 1.03 }, note: 'A guitar pick. The brush strokes come easier now.', planned: true },
  { id: 'tinyScrew', zone: 4, stars: 2, bonus: { stat: 'pushSpeed', mult: 1.03 }, note: 'A tiny screw. Nothing seems to be missing one. Yet.', planned: true },
  // zone 5, stars
  { id: 'scratchCard', zone: 5, stars: 2, bonus: { stat: 'tipMult', mult: 1.03 }, cashSecs: 120, note: 'A scratch card, already scratched. It won.', planned: true },
  { id: 'die', zone: 5, stars: 2, bonus: { stat: 'antRate', mult: 1.03 }, note: 'A die. It came up six. It always comes up six.', planned: true },
  // zone 6, pearls
  { id: 'pearlEarring', zone: 6, stars: 2, bonus: { stat: 'vacRange', mult: 1.03 }, note: 'A pearl earring. The only real pearl in the zone.', planned: true },
  { id: 'bottleCap', zone: 6, stars: 2, bonus: { stat: 'inletIntake', mult: 1.05 }, note: 'A bottle cap. Under it: "Try again."', planned: true },
  // zone 7, crunch
  { id: 'appointmentCard', zone: 7, stars: 2, bonus: { stat: 'walkSpeed', mult: 1.02 }, note: 'An appointment card. Dentist, Tuesday. Brisk walking recommended.', planned: true },
  { id: 'paperclip', zone: 7, stars: 2, bonus: { stat: 'pouchCap', mult: 1.03 }, note: 'A paperclip, bent into a small hook. Useful.', planned: true },
  { id: 'marble', zone: 7, stars: 2, bonus: { stat: 'rideSpeed', mult: 1.03 }, note: 'A marble. Somebody has lost one of theirs.', planned: true },
  // zone 8, coconut
  { id: 'seashell', zone: 8, stars: 2, bonus: { stat: 'vacSuction', mult: 1.03 }, note: 'A seashell. Hold it to your ear: it sounds like the crumb vac.', planned: true },
  { id: 'stamp', zone: 8, stars: 2, bonus: { stat: 'tipMult', mult: 1.03 }, note: 'A postage stamp, first class. It got here eventually.', planned: true },
  { id: 'domino', zone: 8, stars: 2, bonus: { stat: 'postPull', mult: 1.03 }, note: 'A domino, double six. It would like to knock something over.', planned: true },
  // zone 9, rock candy
  { id: 'key', zone: 9, stars: 2, bonus: { stat: 'botSpeed', mult: 1.03 }, note: 'A key. Not to anything here.', planned: true },
  { id: 'watchBattery', zone: 9, stars: 2, bonus: { stat: 'botWidth', mult: 1.03 }, note: 'A watch battery. Still has some charge. The busbots noticed.', planned: true },
  { id: 'oldCoin', zone: 9, stars: 2, bonus: { stat: 'raiseMult', mult: 1.01 }, cashSecs: 120, note: 'An old coin. It is worth more than it says.', planned: true },
  // zone 10, gilded
  { id: 'weddingRing', zone: 10, stars: 2, bonus: { stat: 'handPremium', mult: 1.05 }, note: "The cook's wedding ring. The cook will be relieved.", planned: true },
  { id: 'goldTooth', zone: 10, stars: 2, bonus: { stat: 'raiseMult', mult: 1.02 }, cashSecs: 90, note: 'A gold tooth. Nobody at the counter is smiling.', planned: true },
  { id: 'cufflink', zone: 10, stars: 2, bonus: { stat: 'deckWidth', mult: 1.03 }, note: 'A cufflink. Its other half is presumably at Table 7.', planned: true },
  // the Hair
  { id: 'hair', zone: 0, stars: 3, bonus: { stat: 'snapRadius', mult: 1.05 }, hair: true, note: 'A single hair. Better you than the customer.', planned: true },
];

/** Index of the Hair (the generator places it after every other find). */
export const HAIR_INDEX = FINDS.length - 1;
