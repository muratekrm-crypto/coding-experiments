/**
 * What the tapes of the second shelf have on them. The words of the game never name a cause
 * (tests/sim/signs.test.ts), so the tapes in `src/content/listen.ts` don't either. The notes do: they
 * go to whoever has to repair the sound.
 */
import type { TapeId } from '../content/listen.ts';

type Ill = Extract<TapeId, `ill_${string}`>;

export const CAUSES = {
  ill_belt: 'belt_slack', ill_alternator: 'alt_bearing', ill_pump: 'pump_bearing', ill_tappet: 'tappet_loose',
  ill_manifold: 'manifold_leak', ill_plug: 'plug_fouled', ill_lead: 'lead_cracked', ill_points: 'points_worn',
  ill_clamp: 'clamp_dirty', ill_hose: 'hose_split', ill_vacuum: 'vacuum_leak', ill_cap: 'cap_weak',
  ill_hanger: 'hanger_broken', ill_roller: 'boot_roller', ill_tin: 'loose_tin', ill_tool: 'tool_left',
} as const satisfies Record<Ill, string>;

export const codeOf = (id: string): string => (CAUSES as Readonly<Record<string, string>>)[id] ?? id;
