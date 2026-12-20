// Colour named in words (docs/SPEC.md, "Eyes": "colour orders also name the colour, and the reticle names
// the variant it is on"; M6-13): the reticle's label (src/ui/reticledata.ts) names the piece the tweezers'
// next pluck takes first, every piece's name says its variant in both languages, and every colour order
// says its colour in both languages, as printed and when reprinted for another zone or colour.

import { describe, expect, it } from 'vitest';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { LOCALES, pieceNameKey, setLocale, tIn, ticketOrderKey, ticketOrderText, variantNameKey, type Locale } from '../../src/i18n/index.ts';
import { tileOfCell } from '../../src/sim/geom.ts';
import { BTN_USE, step, type InputFrame } from '../../src/sim/index.ts';
import { variantAt } from '../../src/sim/tools.ts';
import { candySlot, isCandyCell } from '../../src/sim/worldgen.ts';
import { reticleNameKey } from '../../src/ui/reticledata.ts';
import { aimAtNearest, newSim } from './helpers.ts';

const lower = (loc: Locale, s: string): string => s.toLocaleLowerCase(loc === 'tr' ? 'tr' : 'en');

describe('the reticle names the piece it is on', () => {
  it('names nothing until the tweezers have a piece in their catch, then the one their next pluck takes first', () => {
    const sim = newSim();
    expect(reticleNameKey(sim)).toBeNull();
    let named = 0;
    for (let turn = 0; turn < 6; turn++) {
      const aim = aimAtNearest(sim, turn, 0.8 + turn * 0.2);
      expect(aim).not.toBeNull();
      // aimed, not plucking: the tweezers' catch is found every tick
      const look: InputFrame = { ...aim!, buttons: aim!.buttons & ~BTN_USE };
      step(sim, look);
      expect(sim.aim.n).toBeGreaterThan(0);
      const cell = sim.aim.cells[0];
      const slot = sim.aim.slots[0];
      const zone = sim.world.tileZone[tileOfCell(cell)];
      const want = isCandyCell(sim.world, cell) && candySlot(sim.world, cell) === slot ? 'piece.candy' : pieceNameKey(ZONES[zone - 1].topping, variantAt(sim, cell, slot));
      expect(reticleNameKey(sim)).toBe(want);
      named++;
    }
    expect(named).toBe(6);
    // nothing in the catch (another tool in hand, or the aim off the glaze): no name
    sim.aim.n = 0;
    expect(reticleNameKey(sim)).toBeNull();
  });

  it('gives every variant of every topping a name of one piece that says its variant, in both languages', () => {
    for (const loc of LOCALES) {
      const seen = new Set<string>();
      for (let i = 0; i < TOPPINGS.length; i++) {
        for (let v = 0; v < TOPPINGS[i].variants.length; v++) {
          const name = tIn(loc, pieceNameKey(i, v));
          expect(lower(loc, name), `${loc} ${TOPPINGS[i].id} ${TOPPINGS[i].variants[v].key}`).toContain(lower(loc, tIn(loc, variantNameKey(i, v))));
          // short enough to sit under the reticle
          expect(name.length, name).toBeLessThanOrEqual(28);
          expect(seen.has(name), `${loc}: two pieces named ${name}`).toBe(false);
          seen.add(name);
        }
      }
      expect(tIn(loc, 'piece.candy').length).toBeGreaterThan(0);
    }
  });
});

describe('colour orders name the colour', () => {
  it('says the colour in words on every colour ticket, in both languages', () => {
    let n = 0;
    for (const [k, def] of TICKETS.entries()) {
      if (def.kind !== 'colour') continue;
      const top = ZONES[def.zone! - 1].topping;
      const v = TOPPINGS[top].variants.findIndex((x) => x.key === def.variant);
      expect(v, def.id).toBeGreaterThanOrEqual(0);
      for (const loc of LOCALES) expect(lower(loc, tIn(loc, ticketOrderKey(k))), `${loc} ${def.id}`).toContain(lower(loc, tIn(loc, variantNameKey(top, v))));
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(10);
  });

  it('says it on a colour ticket reprinted for any zone and colour, in both languages', () => {
    const k = TICKETS.findIndex((d) => d.kind === 'colour');
    try {
      for (const loc of LOCALES) {
        setLocale(loc);
        for (const z of ZONES) {
          for (let v = 0; v < TOPPINGS[z.topping].variants.length; v++) {
            const text = ticketOrderText({ k, count: 120, zone: z.id, variant: v });
            expect(lower(loc, text), `${loc} zone ${z.id} variant ${v}`).toContain(lower(loc, tIn(loc, variantNameKey(z.topping, v))));
          }
        }
      }
    } finally {
      setLocale('en');
    }
  });
});
