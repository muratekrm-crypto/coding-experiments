/** The printed part of the opera glasses: a ticket beside the slot one points at, and the shopping list of whoever lends their eyes. */
import { render } from 'preact';
import type { Ctx, Module } from '../../app';
import { groups } from '../../data/index';
import { WHO } from '../../game/glasses/glasses';
import { slipOn } from '../../game/glasses/report';
import { headingOfTurn } from '../../shared/heading';
import type { Pin } from '../world/pins';
import './glasses.css';
import { FreeSlip, ListSlip, SeenSlip, type Wanted } from './slip';

/** Metres beside the slot, so that nothing of it is covered. */
const BESIDE = 0.05;
/** Seconds one has to point at a slot before it speaks: a view that only passes by does not leave a trail of paper. */
const RESTS = 0.12;

function listOf({ sim: { state } }: Ctx, id: number): Wanted[] {
  const seen = new Map<string, Wanted>();
  for (const { group, end } of state.shoppers[id]?.needs ?? []) {
    const { name } = groups.get(group);
    const now: Wanted = { name, state: end === null ? 'open' : end === 'got' ? 'got' : 'missed' };
    if (!seen.has(name) || end === null) seen.set(name, now);
  }
  // What is still wanted stands first.
  return [...seen.values()].toSorted((a, b) => Number(b.state === 'open') - Number(a.state === 'open'));
}

export function createGlassesSlips(): Module {
  let pin: Pin | null = null;
  let shown = '';
  let pointed: string | null = null;
  let rested = 0;
  /** Nothing stands in it: the slip lies in the middle of the bare board, and not beside it, over the goods of a neighbour. */
  let isBare = false;
  /** For which slot and tick the slip was last worked out: in between nothing can have changed. */
  let written = '';
  const element = typeof document === 'undefined' ? null : document.createElement('div');
  const list = typeof document === 'undefined' ? null : document.createElement('div');
  let listed = '';
  let house: Element | null = null;

  function clear(): void {
    if (pin) pin.hidden = true;
    shown = '';
    pointed = null;
  }

  function showSlot(ctx: Ctx, slot: string): void {
    const place = ctx.sim.derived.slots.get(slot);
    if (!pin || !element || !place) return;
    const now = `${slot} ${ctx.sim.state.tick}`;
    if (now === written && shown !== '') return;
    written = now;
    const slip = slipOn(ctx.sim, slot);
    isBare = slip === null;
    const next = slip ? JSON.stringify(slip) : `free ${slot}`;
    if (next !== shown) {
      shown = next;
      // Another key is another piece of paper: it slides in, and does not only change its words.
      render(<div key={slot} class="seen">{slip ? <SeenSlip slip={slip} /> : <FreeSlip />}</div>, element);
    }
    const heading = headingOfTurn(place.front.rot);
    const aside = isBare ? 0 : place.w / 2 + BESIDE;
    [pin.at.x, pin.at.y, pin.at.z] = [place.front.x + Math.cos(heading) * aside, place.front.y + 0.14, place.front.z - Math.sin(heading) * aside];
    pin.hidden = false;
  }

  function showList(ctx: Ctx, id: number | null): void {
    if (!list) return;
    const shopper = id === null ? undefined : ctx.sim.state.shoppers[id];
    const wants = shopper && id !== null ? listOf(ctx, id) : null;
    const next = wants ? JSON.stringify([id, wants]) : '';
    if (next === listed) return;
    listed = next;
    render(wants && shopper ? <div class="borrowed"><ListSlip who={WHO[shopper.kind]} list={wants} /></div> : null, list);
  }

  return {
    id: 'glasses_slips',
    needsView: true,

    init(ctx) {
      if (!element || !list) return;
      pin = ctx.ui.pins.add(element, { x: 0, y: 0, z: 0 }, { hold: { x: 0, y: 0.5 }, inside: 20, near: 0.1 });
      list.className = 'layer layer-hud';
      house = ctx.root.querySelector('.ui');
      house?.append(list);
      clear();
    },

    reset(ctx) {
      clear();
      showList(ctx, null);
    },

    frame(ctx, dt) {
      const { raised, slot, borrowed, inside, isUp } = ctx.glasses;
      if (house?.hasAttribute('data-glasses') !== isUp) house?.toggleAttribute('data-glasses', isUp);
      // Behind somebody else's eyes one points at nothing.
      const isAway = borrowed !== null && inside > 0.3;
      if (house?.hasAttribute('data-borrowed') !== isAway) house?.toggleAttribute('data-borrowed', isAway);
      if (raised === 0 && shown === '' && listed === '') return;
      showList(ctx, borrowed !== null && inside > 0.6 ? borrowed : null);
      if (slot === null || !isUp || raised < 0.8) {
        clear();
        return;
      }
      rested = slot === pointed ? rested + dt : 0;
      pointed = slot;
      // Once one is there, the next slot answers at once.
      if (shown !== '' || rested >= RESTS) showSlot(ctx, slot);
      if (pin) pin.shift.x = isBare ? -pin.box.w / 2 : 0;
    },
  };
}
