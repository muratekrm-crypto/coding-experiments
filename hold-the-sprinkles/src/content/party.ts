// The Staff Party Fund (docs/SPEC.md, "Economy" and "Cadence"): once the
// catalog is bought out, spare dollars go into the fund, and each threshold it
// passes adds a decoration to the diner that the ending shows. It is cosmetic
// only: it changes no number and gates nothing.
//
// `at` is the fund's total in dollars when the decoration goes up. First values
// follow the late income on the planned curve (a few million dollars a minute
// once the catalog is bought out, at about 85%), so that one goes up every
// couple of minutes to the end; the balance simulator sets them once the late
// zones exist (M5). Planned; `note` is a designer's note.

export interface PartyItem {
  id: string;
  at: number;
  note: string;
  planned?: boolean;
}

export const PARTY: readonly PartyItem[] = [
  { id: 'bunting', at: 1_000_000, note: 'Bunting over the counter.', planned: true },
  { id: 'balloons', at: 2_500_000, note: 'Balloons tied to the napkin dispenser.', planned: true },
  { id: 'stringLights', at: 5_000_000, note: 'String lights along the window.', planned: true },
  { id: 'banner', at: 10_000_000, note: 'A banner over the Pass, written in icing: WELL DONE.', planned: true },
  { id: 'cake', at: 20_000_000, note: 'A cake for the staff. Plain. Nobody asks why.', planned: true },
  { id: 'jukebox', at: 35_000_000, note: 'The jukebox gets new records.', planned: true },
  { id: 'confetti', at: 60_000_000, note: 'Confetti for the ending. Paper, not sugar.', planned: true },
  { id: 'band', at: 100_000_000, note: 'The house band stays for an encore.', planned: true },
];
