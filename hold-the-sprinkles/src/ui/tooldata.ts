// The small line on the tool card: what the tool in hand takes in at once, as it stands now (docs/SPEC.md, "Heads-up
// display": "current tool and its footprint"). Words only, no DOM: src/ui/hud.ts draws it, and
// tests/e2e/toolcard.spec.ts reads it at every value the catalog can give a tool, where it must stand on one line.

import type { Derived } from '../content/stats.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_VAC } from '../content/tools.ts';
import { fmtInt, t } from '../i18n/index.ts';
import { fmtNum } from './values.ts';

/** The numbers the line is made of, for telling whether it changed without making it (the heads-up display asks every frame). */
export function footStats(tool: number, d: Derived, out: Float64Array): void {
  const ride = tool === TOOL_RIDE;
  out[0] = tool === TOOL_BRUSH ? d.brushRadius : tool === TOOL_SCRAPER ? d.bladeWidth : tool === TOOL_VAC ? d.vacRange : ride ? d.deckWidth : tool === TOOL_FAN ? d.gustLength : d.multiPluck;
  out[1] = tool === TOOL_BRUSH ? d.brushRate : tool === TOOL_SCRAPER ? d.pushSpeed : tool === TOOL_VAC ? d.vacCone : ride ? d.rideSpeed : tool === TOOL_FAN ? d.gustWidth : d.snapRadius;
  out[2] = tool === TOOL_VAC ? d.vacSuction : tool === TOOL_FAN ? d.fanCooldown : 0;
}

export function toolFoot(tool: number, d: Derived): string {
  if (tool === TOOL_BRUSH) return t('hud.foot.brush', { r: fmtNum(d.brushRadius * 100, 1), n: fmtNum(d.brushRate, 2) });
  if (tool === TOOL_SCRAPER) return t('hud.foot.scraper', { w: fmtNum(d.bladeWidth, 2), s: fmtNum(d.pushSpeed, 2) });
  if (tool === TOOL_VAC) return t('hud.foot.vac', { r: fmtNum(d.vacRange, 2), a: fmtInt(Math.round(d.vacCone * 2)), n: fmtInt(Math.round(d.vacSuction)) });
  if (tool === TOOL_RIDE) return t('hud.foot.ride', { w: fmtNum(d.deckWidth, 2), s: fmtNum(d.rideSpeed, 2) });
  if (tool === TOOL_FAN) return t('hud.foot.fan', { l: fmtNum(d.gustLength, 1), w: fmtNum(d.gustWidth, 1), c: fmtNum(d.fanCooldown, 1) });
  return t('hud.foot.tweezers', { n: fmtInt(Math.max(1, Math.round(d.multiPluck))), r: fmtNum(d.snapRadius * 100, 1) });
}
