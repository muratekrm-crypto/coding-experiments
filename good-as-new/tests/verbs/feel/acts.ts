/**
 * One act for every cause a hand can find from the bonnet, and the trouble it is most easily taken for. Only what
 * is done with the mouse: the tests do it without a picture, and tools/plays/feel.mjs does the same on the page.
 */
export interface Act {
  readonly cause: string;
  readonly double: string;
  /** In a few words, also as the name of its pictures and sounds. */
  readonly act: string;
  readonly dock?: 'bay_front' | 'bay_left' | 'bay_right';
  /** Seconds the engine has been running, and still does unless it is `stopped`. */
  readonly warm?: number;
  readonly stopped?: true;
  /** Revolutions a minute somebody in the seat keeps it at. */
  readonly rev?: number;
  /** A part that has been taken off before, and a bolt that has been slackened. */
  readonly off?: string;
  readonly loose?: string;
  readonly tool?: string;
  readonly place: string;
  /** How long the button is down before anything moves. */
  readonly hold: number;
  /** And then so many pixels right and down in a picture 1280 wide, in so many seconds, and how long it stays there. */
  readonly pull?: readonly [x: number, y: number, seconds: number, stays: number];
  /** And once as far to the other side. */
  readonly back?: true;
}

const WARM = 8;
export const ACTS: readonly Act[] = [
  { cause: 'belt_slack', double: 'alt_bearing', act: 'a thumb on the belt', place: 'run:belt', hold: 0.7 },
  { cause: 'alt_bearing', double: 'pump_bearing', act: 'a push at the pulley', off: 'belt', place: 'rim:alternator', hold: 0.25, pull: [60, 0, 0.22, 1.2] },
  { cause: 'alt_bearing', double: 'belt_slack', act: 'the rod on the alternator', warm: WARM, tool: 'rod', place: 'rod:alternator', hold: 1.6 },
  { cause: 'pump_bearing', double: 'alt_bearing', act: 'rocking the fan', place: 'rim:fan', hold: 0.25, pull: [0, 26, 0.3, 0.6], back: true },
  { cause: 'pump_bearing', double: 'alt_bearing', act: 'the rod on the pump', warm: WARM, tool: 'rod', place: 'rod:water_pump', hold: 1.6 },
  { cause: 'clamp_dirty', double: 'belt_slack', act: 'twisting the clamp', dock: 'bay_right', place: 'clamp_neg', hold: 0.8 },
  { cause: 'manifold_leak', double: 'tappet_loose', act: 'soap on the gasket', warm: WARM, tool: 'soapy_water', place: 'port:4', hold: 1.4 },
  { cause: 'tappet_loose', double: 'manifold_leak', act: 'the rod on the rocker cover', warm: WARM, tool: 'rod', place: 'rod:rocker_cover', hold: 1.6 },
  { cause: 'vacuum_leak', double: 'plug_fouled', act: 'pinching the thin pipe', warm: WARM, place: 'on:vac_pipe', hold: 1.6 },
  { cause: 'vacuum_leak', double: 'manifold_leak', act: 'soap on the thin pipe', warm: WARM, tool: 'soapy_water', place: 'on:vac_pipe', hold: 1.4 },
  { cause: 'points_worn', double: 'plug_fouled', act: 'turning the distributor', dock: 'bay_left', warm: WARM, loose: 'dist_clamp', place: 'turn:dist', hold: 0.25, pull: [-18, 0, 0.8, 1.2] },
  { cause: 'lead_cracked', double: 'plug_fouled', act: 'water over the leads', dock: 'bay_left', warm: WARM, tool: 'water_bottle', place: 'on:lead_4', hold: 1.4 },
  { cause: 'loose_tin', double: 'manifold_leak', act: 'a finger on the shield', warm: WARM, rev: 2350, place: 'on:heat_shield', hold: 1.4 },
  { cause: 'hose_split', double: 'cap_weak', act: 'squeezing the warm hose', warm: 700, stopped: true, place: 'hose_top', hold: 0.8 },
];
