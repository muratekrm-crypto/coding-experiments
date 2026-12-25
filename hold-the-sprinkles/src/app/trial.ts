// The trial shift (docs/SPEC.md, stretch goals: "a demo build flag that ends after zone 3 (about an hour) with a
// "shift's over" card and carries its save into the full game"; job S-1). A build of its own (`npm run build:trial`,
// `__TRIAL__`; the test build has it on a page opened with `?trial=1`), with the same rules, prices and saves as the
// release, which holds none of this. The shift is over once zone 4 is certified, bought or on credit: the
// certificate's ceremony plays, the world stands still for good, the shift is saved, and a card says so
// (ui/trial.ts). Nothing the player presses there brings play back. A shift that comes in already past zone 3 opens on
// the card and is not touched: no time away is credited to it, and nothing is written to its slot.
//
// This decides when; src/main.ts stops the world and puts the card up.

import { topCertified } from '../sim/catalog.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import type { Game } from './game.ts';

/** The zones of a trial shift: the first three. */
export const TRIAL_ZONES = 3;

/** Seconds of play the certificate's ceremony has before the card: about as long as its line on the display stands (bought, on credit). */
export const CEREMONY = { bought: 4.5, credit: 7.5 } as const;

/** Is the trial shift over? The certificate of a zone past the trial's is held, however it came. */
export function trialOver(sim: Sim): boolean {
  return topCertified(sim) > TRIAL_ZONES;
}

/** A short scene is under way that the card does not cut off: a pour, a ride down a tube, the certificate's wave of light, a banner, a find rising, a staged moment. */
export function sceneOn(game: Game): boolean {
  const s = game.sim.s;
  return s.pourInlet >= 0 || s.unloadInlet >= 0 || s.p.travelT > 0 || game.staged || game.slowed || game.parts.hud.bannerUp || game.parts.renderer.juice.sheens.active().wave > 0;
}

/** The end of a trial shift in time. */
export class TrialClock {
  /** The shift is over: the world stands still from here on, until another shift is opened. */
  over = false;
  /** Seconds of the ceremony still to run. */
  private left: number = CEREMONY.bought;

  /** Another shift is on screen: is it over already? */
  begin(sim: Sim): boolean {
    this.left = CEREMONY.bought;
    this.over = trialOver(sim);
    return this.over;
  }

  /** Back on the title. */
  reset(): void {
    this.over = false;
  }

  event(ev: SimEvent): void {
    if (ev.t === 'cert' && ev.zone > TRIAL_ZONES) this.left = ev.credit ? CEREMONY.credit : CEREMONY.bought;
  }

  /**
   * `dt` seconds of play passed with the world in view (no screen open over it, no break). True once: when the
   * ceremony is over and no short scene is on (`scene`).
   */
  update(dt: number, sim: Sim, scene: () => boolean): boolean {
    if (this.over || !trialOver(sim)) return false;
    this.left -= dt;
    if (this.left > 0 || scene()) return false;
    this.over = true;
    return true;
  }
}
