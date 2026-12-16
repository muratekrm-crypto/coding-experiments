// The Staff Party Fund (docs/SPEC.md, "Economy" and "Cadence"; content/party.ts).
// Once the catalog is bought out, nothing is left to spend wages on, so the
// spare dollars go into the fund by themselves: the money in hand at the
// buy-out, and from then on every payment, after the half that still goes to a
// certificate issued on credit (removal.ts, pay). It needs no input, so it is
// no chore. Each threshold the fund's total passes puts up a decoration at the
// Pass for the staff party, which the ending shows. It is cosmetic: it changes
// no number about play and gates nothing.

import { PARTY, partyMc } from '../content/party.ts';
import { boughtOut } from './catalog.ts';
import type { Sim } from './state.ts';

/**
 * Open the fund once the catalog is bought out, moving the money in hand into
 * it, then put up every decoration the fund's total has reached.
 */
export function updateParty(sim: Sim): void {
  const s = sim.s;
  if (s.fundAt < 0) {
    if (!boughtOut(s)) return;
    s.fundAt = s.tick;
    sim.ev.push({ t: 'fundOpen' });
  }
  // the money in hand at the opening (payments go straight in from then on: removal.ts)
  if (s.money > 0) {
    s.fund += s.money;
    s.money = 0;
  }
  while (s.party < PARTY.length && s.fund >= partyMc(s.party)) {
    sim.ev.push({ t: 'party', index: s.party });
    s.party++;
  }
}
