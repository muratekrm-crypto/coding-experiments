// The Staff Party Fund (docs/SPEC.md, "Economy" and "Cadence"; content/party.ts).
// Once the catalog is bought out, nothing is left to spend wages on: the spare
// dollars are the fund, and each threshold they pass puts up a decoration at
// the Pass for the staff party, which the ending shows. It is cosmetic: it
// changes no number, takes no money and gates nothing.

import { PARTY, partyMc } from '../content/party.ts';
import { boughtOut } from './catalog.ts';
import type { Sim } from './state.ts';

/** Open the fund once the catalog is bought out, then put up every decoration the spare wages have reached. */
export function updateParty(sim: Sim): void {
  const s = sim.s;
  if (s.fundAt < 0) {
    if (!boughtOut(s)) return;
    s.fundAt = s.tick;
    sim.ev.push({ t: 'fundOpen' });
  }
  while (s.party < PARTY.length && s.money >= partyMc(s.party)) {
    sim.ev.push({ t: 'party', index: s.party });
    s.party++;
  }
}
