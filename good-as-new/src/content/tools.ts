/**
 * Sixteen tools: eight hang on the wall on the first morning, three you are given, five lie in Nurten
 * Hanım's window. Each of the eight that come later opens a question nobody could ask before, or spares
 * your wrists. Its outline is painted on the wall long before you own it.
 */
import type { ToolSpec } from '../sim/trade/types.ts';

export const tools: Record<string, ToolSpec> = {
  spanners: { name: 'a roll of spanners', price: 0, first: true },
  screwdrivers: { name: 'five screwdrivers', price: 0, first: true },
  lamp: { name: 'a lamp on a long lead', price: 0, first: true, opens: ['look'] },
  rag: { name: 'a rag', price: 0, first: true, opens: ['wipe'] },
  bottle: { name: 'a bottle of water', price: 0, first: true, opens: ['splash', 'mist', 'soap'] },
  glass: { name: 'a tea glass', price: 0, first: true, opens: ['tea'] },
  jack: { name: 'a jack', price: 0, first: true },
  matchbox: { name: 'the lid of a matchbox', price: 0, first: true },

  /** Sabri has had it for longer than this shop. */
  rod: { name: 'the listening rod', price: 0, from: 'sabri', scene: 'the rod', opens: ['rod'] },
  scribbler: { name: 'the Scribbler', price: 0, from: 'sabri', scene: 'the rod', opens: ['strip'] },
  /** Lent. Doktor Cengiz never says until when. */
  puller: { name: 'a puller', price: 0, from: 'cengiz', scene: 'a puller from across', saves: { 'part.off': 0.6 } },

  feeler: { name: 'a set of feeler gauges', price: 40, from: 'nurten', opens: ['feeler'], saves: { 'part.adjust': 0.5 } },
  test_lamp: { name: 'a test lamp', price: 45, from: 'nurten', opens: ['current'] },
  torque: { name: 'a torque wrench', price: 240, from: 'nurten', clicks: true, saves: { 'bolt.turn': 0.75 } },
  timing: { name: 'a timing light', price: 95, from: 'nurten', opens: ['timing'] },
  compression: { name: 'a compression gauge', price: 110, from: 'nurten', opens: ['compression'] },
};
