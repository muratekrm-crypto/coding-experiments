// The Staff Party Fund (docs/SPEC.md, "Economy" and "Cadence"): once the
// catalog is bought out, spare dollars go into the fund by themselves, and each
// threshold its total passes adds a decoration to the diner that the ending
// shows. It is cosmetic only: it changes no number about play and gates nothing
// (sim/party.ts).
//
// `at` is the fund's total in dollars when the decoration goes up: the money in
// hand at the buy-out plus every spare dollar paid since. The values follow the late
// income the balance simulator measures once the catalog is bought out (tens
// of millions of dollars a minute; D179), so that the first goes up within a
// minute of the fund opening and one follows every minute or two: the
// reference puts up all eight before Last Call, the casual player most of
// them. `note` is a designer's note.

export interface PartyItem {
  id: string;
  at: number;
  note: string;
}

export const PARTY: readonly PartyItem[] = [
  { id: 'bunting', at: 10_000_000, note: 'Bunting over the counter.' },
  { id: 'balloons', at: 40_000_000, note: 'Balloons tied to the service bell. It still rings.' },
  { id: 'stringLights', at: 80_000_000, note: 'String lights along the ticket rail. Two bulbs out.' },
  { id: 'banner', at: 130_000_000, note: 'A banner over the Pass, written in icing: WELL DONE.' },
  { id: 'cake', at: 190_000_000, note: 'A plain cake on the Time Clock. Nobody asks why.' },
  { id: 'jukebox', at: 260_000_000, note: 'New records in the jukebox window.' },
  { id: 'confetti', at: 340_000_000, note: 'Confetti for the ending. Paper, not sugar.' },
  { id: 'mirrorBall', at: 430_000_000, note: 'A mirror ball over the Pass. It turns slowly.' },
];

/** Decoration `i`'s threshold in mc (1 dollar = 100,000 mc). */
export function partyMc(i: number): number {
  return PARTY[i].at * 100_000;
}

/** How many decorations a fund of `fundMc` has put up: the thresholds it has reached. */
export function partyUp(fundMc: number): number {
  let n = 0;
  while (n < PARTY.length && fundMc >= partyMc(n)) n++;
  return n;
}
