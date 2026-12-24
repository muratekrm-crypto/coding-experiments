/** A game as text: onto the clipboard, or if the browser refuses that, marked on a sheet for Ctrl+C. */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { DRAWER } from '../../content/ui.ts';
import { stock } from '../look/colours.ts';
import type { SavesLike } from '../saving.ts';
import type { Slot } from '../../app/save.ts';
import { choosable } from './marks.ts';

/** Call it only from a click or a key, or no browser allows it. True if it is on the clipboard. */
export async function copyOut(desk: Desk, saves: SavesLike, what: Slot | 'now'): Promise<boolean> {
  const text = await saves.export(what);
  // Why it didn't work is already on a slip.
  if (!text.ok) return false;
  try {
    await navigator.clipboard.writeText(text.text);
    return true;
  } catch {
    await marked(desk, text.text);
    return false;
  }
}

function marked(desk: Desk, text: string): Promise<void> {
  const veil = h('div.veil');
  desk.screens.append(veil);
  const paper = new Paper(desk, { name: 'note copied', layer: desk.screens, turn: -0.8, sound: 'paper.lay', sheet: { colour: stock('till'), seed: 64, edges: { top: 'teeth', bottom: 'teeth' }, lift: 1.5 } });
  const field = document.createElement('textarea');
  field.className = 'typed';
  field.spellcheck = false;
  field.readOnly = true;
  field.value = text;
  field.setAttribute('aria-label', DRAWER.copyRefused);
  const shut = h('p.pencil.answer', null, h('span', null, DRAWER.copyShut));
  paper.text.append(h('p.typed.text', null, DRAWER.copyRefused), field, shut);
  return new Promise((resolve) => {
    const end = () => {
      if (paper.gone) return;
      veil.remove();
      paper.away('below');
      resolve();
    };
    choosable(desk, shut, DRAWER.copyShut, end, { on: shut.firstChild as HTMLElement, tool: 'pen', seed: 5 });
    paper.lay('below');
    paper.take({ keys: 'screen', takesMouse: true, back: end });
    field.focus();
    field.select();
  });
}
